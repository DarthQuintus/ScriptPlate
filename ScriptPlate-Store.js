// ScriptPlate – shared data store for the app, the widget and the shortcuts
// https://github.com/DarthQuintus/ScriptPlate
//
// Files in iCloud Drive/Scriptable/ScriptPlate:
//   meals/2026-12/2026-12-18.iPhone.jsonl   meal log, one file per day and device
//   health.json      daily values from Apple Health (written by the sync shortcut)
//   sync.json        {"ids": [...]}: meals the sync has copied to Apple Health
//   favorites.json   [{id, name, kcal, p, f, c, parts}]
//   settings.json    goals, see DEFAULT_SETTINGS
//
// The log is append-only: a change is a new line with the same id and a higher
// version "v", a deletion is a line with "deleted": true. Every device writes
// only its own files, so iCloud never has to merge two versions of one file.
//
// Use from a script:
//   const store = importModule("ScriptPlate-Store").createStore();
//   const meal = await store.add({ name: "Muesli", kcal: 420, p: 32, f: 9, c: 54 });
//
// Use from a shortcut: "Run Script" with a dictionary as parameter, e.g.
//   {"op": "add", "meal": {...}, "health": true}
// The reply is a dictionary with "ok", "runSync" and the result (see handle()).
//
// MIT License – Copyright (c) 2026 Anton Angierski

const FOLDER = "ScriptPlate";
const HISTORY_DAYS = 35;          // how far back edits and unsynced meals are searched

const DEFAULT_SETTINGS = {
  targetDeficit: 500,             // kcal per day
  proteinPerKg: 2.0,              // g per kg body weight
  fatPerKg: 0.8,                  // g per kg body weight
  targetWeight: null,             // kg
};

// ---------- Dates ----------
// Days are local calendar days, "2026-12-18". A meal belongs to the day in its
// own timestamp, so it stays there when you travel to another time zone.
const pad = (n) => String(n).padStart(2, "0");

function dayOf(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function isoLocal(date) {
  const offset = -date.getTimezoneOffset();
  const abs = Math.abs(offset);
  return `${dayOf(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${offset < 0 ? "-" : "+"}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}
function shiftDay(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  return dayOf(new Date(y, m - 1, d + n, 12));  // noon: safe on daylight saving days
}
function timestamp(value, now) {
  if (value == null || value === "") return isoLocal(now);
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?[+-]\d\d:\d\d$/.test(value) && !isNaN(new Date(value))) return value;
  const date = new Date(value);
  if (isNaN(date)) throw new Error(`Invalid time: ${value}`);
  return isoLocal(date);
}

// ---------- Values ----------
// Shortcuts may pass numbers as text, with a decimal comma on German devices
function number(value, label) {
  const n = typeof value === "number" ? value : parseFloat(String(value).trim().replace(",", "."));
  if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid value for ${label}: ${value}`);
  return Math.round(n * 10) / 10;
}
const ALIASES = { kcal: "calories", p: "protein", f: "fat", c: "carbs" };

// Checks the fields that are present and returns them in log format
function cleanFields(input) {
  const out = {};
  for (const [key, alias] of Object.entries(ALIASES)) {
    const value = input[key] ?? input[alias];
    if (value != null && value !== "") out[key] = number(value, alias);
  }
  if (input.name != null) out.name = String(input.name).trim();
  if (input.parts != null) {
    const parts = Array.isArray(input.parts) ? input.parts : String(input.parts).split("\n");
    out.parts = parts.map((x) => String(x).trim()).filter(Boolean);
  }
  if (Array.isArray(input.range) && input.range.length === 2) {
    out.range = input.range.map((x) => number(x, "range")).sort((a, b) => a - b);
  }
  if (input.portion != null && input.portion !== "") out.portion = number(input.portion, "portion");  // already included in the values
  if (input.src) out.src = String(input.src);
  return out;
}
function newId(prefix) {
  let id = prefix;
  for (let i = 0; i < 8; i++) id += Math.floor(Math.random() * 36).toString(36);
  return id;
}
function sum(meals) {
  const total = { kcal: 0, p: 0, f: 0, c: 0, count: meals.length };
  for (const m of meals) for (const k of ["kcal", "p", "f", "c"]) total[k] += m[k] || 0;
  for (const k of ["kcal", "p", "f", "c"]) total[k] = Math.round(total[k] * 10) / 10;
  return total;
}
function average(days, key) {
  const values = days.map((d) => d[key]).filter((v) => typeof v === "number");
  return values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null;
}

// ---------- Merge ----------
function parseLines(text) {
  const records = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line);
      if (r && r.id) records.push(r);
    } catch (e) { /* skip a damaged line, keep the rest of the day */ }
  }
  return records;
}
// Two devices can write the same version while offline: the later change wins,
// and the device name decides a tie, so every device gets the same result.
function isNewer(a, b) {
  if ((a.v || 1) !== (b.v || 1)) return (a.v || 1) > (b.v || 1);
  const ta = Date.parse(a.changed || a.t) || 0, tb = Date.parse(b.changed || b.t) || 0;
  if (ta !== tb) return ta > tb;
  return String(a.dev) > String(b.dev);
}
function latestVersions(records) {
  const latest = new Map();
  for (const r of records) {
    const known = latest.get(r.id);
    if (!known || isNewer(r, known)) latest.set(r.id, r);
  }
  return latest;
}

function currentDevice() {
  if (typeof ScriptX !== "undefined") return "Mac";
  return Device.isPad() ? "iPad" : "iPhone";
}

// ---------- Store ----------
// The options are only needed for tests.
function createStore(options = {}) {
  const fm = options.fm || FileManager.iCloud();
  const documents = options.documents || fm.documentsDirectory();
  const device = options.device || currentDevice();
  const clock = options.now || (() => new Date());

  const root = fm.joinPath(documents, FOLDER);
  const at = (...names) => names.reduce((path, name) => fm.joinPath(path, name), root);
  const today = () => dayOf(clock());

  // ----- Files -----
  // Files that are not downloaded yet can be listed as ".name.icloud"
  function list(path) {
    if (!fm.fileExists(path)) return [];
    const names = fm.listContents(path).map((n) => n.replace(/^\.(.+)\.icloud$/, "$1"));
    return [...new Set(names)].sort();
  }
  // Returns null if the file does not exist and throws if it cannot be loaded.
  // Callers that write must not treat "not loaded" as "empty".
  async function read(folder, name) {
    if (!list(folder).includes(name)) return null;
    const path = fm.joinPath(folder, name);
    try {
      await fm.downloadFileFromiCloud(path);  // also fetches a newer version
    } catch (e) {
      if (!fm.fileExists(path) || !fm.isFileDownloaded(path)) throw new Error(`Not available from iCloud: ${name}`);
    }
    const text = fm.readString(path);
    if (text == null) throw new Error(`Cannot read ${name}`);
    return text;
  }
  async function readJSON(name) {
    const text = await read(root, name);
    if (text == null) return null;
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error(`${name} is damaged: ${e.message}`);
    }
  }
  function writeJSON(name, value) {
    fm.createDirectory(root, true);
    fm.writeString(at(name), JSON.stringify(value, null, 2) + "\n");
  }

  // ----- Log -----
  async function append(day, record) {
    const folder = at("meals", day.slice(0, 7));
    const name = `${day}.${device}.jsonl`;
    let text = (await read(folder, name)) || "";
    if (text && !text.endsWith("\n")) text += "\n";
    fm.createDirectory(folder, true);
    fm.writeString(fm.joinPath(folder, name), text + JSON.stringify(record) + "\n");
  }
  // Latest version of every meal in the range, including deleted ones
  async function load(from, to) {
    const records = [];
    for (const month of list(at("meals"))) {
      if (month < from.slice(0, 7) || month > to.slice(0, 7)) continue;
      const folder = at("meals", month);
      for (const name of list(folder)) {
        const day = name.slice(0, 10);
        if (!name.endsWith(".jsonl") || day < from || day > to) continue;
        records.push(...parseLines(await read(folder, name)));
      }
    }
    return latestVersions(records);
  }
  async function meals(from = today(), to = from) {
    const found = [...(await load(from, to)).values()].filter((m) => !m.deleted);
    return found.sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  }
  async function find(id) {
    const meal = (await load(shiftDay(today(), -HISTORY_DAYS), "9999-12-31")).get(id);
    if (!meal || meal.deleted) throw new Error(`Meal not found: ${id}`);
    return meal;
  }

  async function add(input, { health = false } = {}) {
    const now = clock();
    const fields = cleanFields(input || {});
    if (fields.kcal == null) throw new Error("Calories are missing");
    const meal = {
      id: newId("m_"), v: 1, t: timestamp(input.t, now),
      name: "", p: 0, f: 0, c: 0, ...fields,
      dev: device, health: health === true,
    };
    await append(meal.t.slice(0, 10), meal);
    return meal;
  }
  // Values that are already in Apple Health stay unchanged there
  async function update(id, changes) {
    const old = await find(id);
    const now = clock();
    const meal = { ...old, ...cleanFields(changes), v: (old.v || 1) + 1, changed: isoLocal(now), dev: device };
    if (changes.t) meal.t = timestamp(changes.t, now);
    const oldDay = old.t.slice(0, 10), day = meal.t.slice(0, 10);
    if (day !== oldDay) {
      // Moved to another day: write the new line first, so nothing gets lost
      // if the second step fails
      meal.v += 1;
      await append(day, meal);
      await append(oldDay, { id, v: meal.v - 1, deleted: true, changed: meal.changed, dev: device });
    } else {
      await append(day, meal);
    }
    return meal;
  }
  async function remove(id) {
    const old = await find(id);
    await append(old.t.slice(0, 10), { id, v: (old.v || 1) + 1, deleted: true, changed: isoLocal(clock()), dev: device });
    return old;
  }

  // ----- Totals -----
  async function totals(from = today(), to = from) {
    return sum(await meals(from, to));
  }
  async function healthDays() {
    const health = await readJSON("health.json");
    return { updated: health?.updated || null, days: health?.days || [] };
  }
  // Averages of the last 7 completed days in health.json. Days without a value
  // are left out instead of counting as 0. If the sync has not run today, this
  // is the balance as of the last sync.
  async function week() {
    const { updated, days } = await healthDays();
    if (!updated) return null;
    const end = updated.slice(0, 10) < today() ? updated.slice(0, 10) : today();
    const last = days.filter((d) => d.d >= shiftDay(end, -7) && d.d < end);
    const rest = average(last, "rest"), active = average(last, "active"), kcal = average(last, "kcal");
    const expenditure = rest == null ? null : Math.round((rest + (active || 0)) * 10) / 10;
    const weights = days.filter((d) => typeof d.weight === "number").sort((a, b) => (a.d < b.d ? -1 : 1));
    return {
      updated, from: shiftDay(end, -7), to: shiftDay(end, -1),
      expenditure, active, kcal,
      p: average(last, "p"), f: average(last, "f"), c: average(last, "c"),
      deficit: expenditure == null || kcal == null ? null : Math.round((expenditure - kcal) * 10) / 10,
      weight: weights.length ? weights[weights.length - 1].weight : null,
    };
  }

  // ----- Sync -----
  // Meals that still have to be copied to Apple Health (e.g. from the Mac)
  async function pending() {
    const done = new Set((await readJSON("sync.json"))?.ids || []);
    const recent = await meals(shiftDay(today(), -HISTORY_DAYS), "9999-12-31");
    return recent.filter((m) => !m.health && !done.has(m.id));
  }
  // true if the daily sync has not run today or meals are waiting for it.
  // The answer does not depend on the device; the shortcut checks for an iPhone.
  async function runSync() {
    let synced = null;
    if (list(root).includes("health.json")) {
      // A damaged file counts as "not synced", the next sync replaces it
      synced = await readJSON("health.json").then((h) => String(h.updated).slice(0, 10), () => null);
    } else if (fm.fileExists(fm.joinPath(documents, "kcal.json"))) {
      // Until the new sync shortcut writes health.json
      synced = dayOf(fm.modificationDate(fm.joinPath(documents, "kcal.json")));
    }
    return synced !== today() || (await pending()).length > 0;
  }

  // ----- Settings and favorites -----
  async function settings() {
    return { ...DEFAULT_SETTINGS, ...(await readJSON("settings.json")) };
  }
  async function saveSettings(changes) {
    const all = { ...(await settings()), ...changes };
    writeJSON("settings.json", all);
    return all;
  }
  async function favorites() {
    return (await readJSON("favorites.json")) || [];
  }
  async function saveFavorite(input) {
    const { name, kcal, p = 0, f = 0, c = 0, parts = [] } = cleanFields(input);
    if (!name || kcal == null) throw new Error("A favorite needs a name and calories");
    const all = await favorites();
    // A meal has an id as well, but it is not the id of a favorite
    const index = all.findIndex((x) => x.id === input.id || x.name === name);
    const favorite = { id: index < 0 ? newId("f_") : all[index].id, name, kcal, p, f, c, parts };
    if (index < 0) all.push(favorite);
    else all[index] = favorite;
    writeJSON("favorites.json", all);
    return favorite;
  }
  async function removeFavorite(id) {
    const all = await favorites();
    if (!all.some((x) => x.id === id)) throw new Error(`Favorite not found: ${id}`);
    writeJSON("favorites.json", all.filter((x) => x.id !== id));
  }
  // Creates the folder and the two files if they are missing
  async function setup() {
    fm.createDirectory(at("meals"), true);
    const names = list(root);
    if (!names.includes("settings.json")) writeJSON("settings.json", DEFAULT_SETTINGS);
    if (!names.includes("favorites.json")) writeJSON("favorites.json", []);
    return root;
  }

  // ----- CSV -----
  // One table with a "day" row per day and a "meal" row per meal.
  // separator ";" also switches to decimal commas, as German spreadsheets expect.
  async function exportCSV({ from = "0000-01-01", to = "9999-12-31", separator = "," } = {}) {
    const cell = (value) => {
      if (value == null) return "";
      if (typeof value === "number") return separator === ";" ? String(value).replace(".", ",") : String(value);
      let s = String(value);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;  // would be run as a formula
      return /["\n\r,;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const all = await meals(from, to);
    const byDay = new Map();
    const entry = (day) => {
      if (!byDay.has(day)) byDay.set(day, { meals: [], health: {} });
      return byDay.get(day);
    };
    for (const m of all) entry(m.t.slice(0, 10)).meals.push(m);
    for (const d of (await healthDays()).days) if (d.d >= from && d.d <= to) entry(d.d).health = d;

    const rows = [["type", "date", "time", "name", "kcal", "protein_g", "fat_g", "carbs_g", "kcal_min", "kcal_max",
      "parts", "portion", "resting_kcal", "active_kcal", "weight_kg", "source", "device", "id"]];
    for (const day of [...byDay.keys()].sort()) {
      const { meals: eaten, health: h } = byDay.get(day);
      const log = eaten.length ? sum(eaten) : {};
      rows.push(["day", day, null, null, h.kcal ?? log.kcal, h.p ?? log.p, h.f ?? log.f, h.c ?? log.c, null, null,
        null, null, h.rest, h.active, h.weight, null, null, null]);
      for (const m of eaten) {
        rows.push(["meal", day, m.t.slice(11, 16), m.name, m.kcal, m.p, m.f, m.c, m.range?.[0], m.range?.[1],
          (m.parts || []).join(" · "), m.portion, null, null, null, m.src, m.dev, m.id]);
      }
    }
    return "\ufeff" + rows.map((r) => r.map(cell).join(separator)).join("\r\n") + "\r\n";
  }

  // ----- Shortcuts -----
  // Never throws: the shortcut has usually written to Apple Health already and
  // should be able to show the error.
  async function handle(request) {
    try {
      const r = typeof request === "string" ? JSON.parse(request) : request || {};
      const reply = { ok: true };
      switch (r.op) {
        case "add": reply.meal = await add(r.meal, { health: isTrue(r.health) }); break;
        case "update": reply.meal = await update(r.id, r.changes || {}); break;
        case "delete": reply.meal = await remove(r.id); break;
        case "day": reply.meals = await meals(r.day || today()); reply.totals = sum(reply.meals); break;
        case "week": reply.week = await week(); break;
        case "pending": reply.meals = await pending(); break;
        case "favorites": reply.favorites = await favorites(); break;
        case "csv": reply.csv = await exportCSV(r); break;
        case "status": break;
        default: throw new Error(`Unknown op: ${r.op}`);
      }
      // The request itself is done, so a problem here must not look like a failure
      // (the meal would be logged twice on the next try)
      try {
        reply.runSync = await runSync();
      } catch (e) {
        reply.runSync = false;
        reply.warning = e.message;
      }
      return reply;
    } catch (e) {
      return { ok: false, error: e.message, runSync: false };
    }
  }

  return {
    device, root, setup, add, update, remove, meals, totals, week, healthDays, pending, runSync,
    settings, saveSettings, favorites, saveFavorite, removeFavorite, exportCSV, handle,
  };
}
// Shortcuts passes booleans as true, 1 or text, depending on how they were set
function isTrue(value) {
  return value === true || value === 1 || ["true", "yes", "1"].includes(String(value).toLowerCase());
}

module.exports = { createStore, DEFAULT_SETTINGS, dayOf, shiftDay };

// ---------- Run directly ----------
// From a shortcut: answer the request. In the app: create the folder and show
// the status. Skipped when another script loads this file with importModule.
async function main() {
  const store = createStore();
  if (args.shortcutParameter != null) {
    Script.setShortcutOutput(await store.handle(args.shortcutParameter));
  } else {
    console.log(`Folder: ${await store.setup()}`);
    console.log(JSON.stringify({ device: store.device, today: await store.totals(), runSync: await store.runSync() }, null, 2));
  }
}
const ownName = String(module.filename || "").split("/").pop().replace(/\.js$/, "");
if (ownName === Script.name()) {
  main().catch((e) => console.error(e)).finally(() => Script.complete());
}
