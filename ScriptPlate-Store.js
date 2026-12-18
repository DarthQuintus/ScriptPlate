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
// Use from a shortcut: "Run Script" with a dictionary as input, e.g.
//   {"op": "add", "meal": {...}, "health": true}
// The reply is a dictionary with "ok", "runSync" and the result (see handle()).
//
// MIT License – Copyright (c) 2026 Anton Angierski

const FOLDER = "ScriptPlate";
const HISTORY_DAYS = 35;          // how far back edits and unsynced meals are searched
const RECENT_DAYS = 7;            // meals offered again next to the favorites
const FOOD_URL = "https://world.openfoodfacts.org/api/v2/product/";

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
function rawNumber(value, label) {
  let text = String(value).trim();
  if (text.includes(".") && text.includes(",")) {
    // 1.980,5 or 1,980.5: the last one is the decimal separator
    text = text.replace(text.lastIndexOf(",") > text.lastIndexOf(".") ? /\./g : /,/g, "");
  }
  const n = typeof value === "number" ? value : parseFloat(text.replace(",", "."));
  if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid value for ${label}: ${value}`);
  return n;
}
function tenth(n) {
  return Math.round(n * 10) / 10;
}
const ALIASES = { kcal: "calories", p: "protein", f: "fat", c: "carbs" };

// Checks the fields that are present and returns them in log format.
// "factor" multiplies all values, e.g. 1.8 for 180 g with values per 100 g.
function cleanFields(input) {
  const out = {};
  const factor = input.factor == null || input.factor === "" ? 1 : rawNumber(input.factor, "factor");
  for (const [key, alias] of Object.entries(ALIASES)) {
    const value = input[key] ?? input[alias];
    if (value != null && value !== "") out[key] = tenth(rawNumber(value, alias) * factor);
  }
  if (input.name != null) out.name = String(input.name).trim();
  if (input.parts != null) {
    const parts = Array.isArray(input.parts) ? input.parts : String(input.parts).split(/[\n;]/);
    out.parts = parts.map((x) => String(x).trim()).filter(Boolean);
  }
  // The range is only extra information: skip it if the model returned nonsense
  const range = Array.isArray(input.range) ? input.range : [input.calories_min, input.calories_max];
  try {
    if (range.length === 2) out.range = range.map((x) => tenth(rawNumber(x, "range") * factor)).sort((a, b) => a - b);
  } catch (e) { /* no range */ }
  if (input.portion != null && input.portion !== "") out.portion = rawNumber(input.portion, "portion");  // already included in the values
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
  for (const k of ["kcal", "p", "f", "c"]) total[k] = tenth(total[k]);
  return total;
}
function average(days, key) {
  const values = days.map((d) => d[key]).filter((v) => typeof v === "number");
  return values.length ? tenth(values.reduce((a, b) => a + b, 0) / values.length) : null;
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
  const fetchJSON = options.fetchJSON || ((url) => {
    const request = new Request(url);
    request.headers = { "User-Agent": "ScriptPlate/2.0" };
    request.timeoutInterval = 10;
    return request.loadJSON();
  });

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
    return { updated: health?.updated || null, weight: health?.weight ?? null, days: health?.days || [] };
  }
  // Averages of the last 7 completed days in health.json. Days without a value
  // are left out instead of counting as 0. If the sync has not run today, this
  // is the balance as of the last sync.
  async function week() {
    const { updated, weight, days } = await healthDays();
    if (!updated) return null;
    const end = updated.slice(0, 10) < today() ? updated.slice(0, 10) : today();
    const last = days.filter((d) => d.d >= shiftDay(end, -7) && d.d < end);
    const rest = average(last, "rest"), active = average(last, "active"), kcal = average(last, "kcal");
    const expenditure = rest == null ? null : tenth(rest + (active || 0));
    const weights = days.filter((d) => typeof d.weight === "number").sort((a, b) => (a.d < b.d ? -1 : 1));
    return {
      updated, from: shiftDay(end, -7), to: shiftDay(end, -1),
      expenditure, active, kcal,
      p: average(last, "p"), f: average(last, "f"), c: average(last, "c"),
      deficit: expenditure == null || kcal == null ? null : tenth(expenditure - kcal),
      weight: weight ?? (weights.length ? weights[weights.length - 1].weight : null),
    };
  }

  // What is left to eat today. Both goals are null if the values they need are
  // missing. A negative rest means that you ate more than planned.
  //   expenditure, weight   from week(); a target weight can be used instead
  //   kcal, p               eaten today, from totals()
  async function budget({ expenditure, weight, kcal, p }) {
    const { targetDeficit, proteinPerKg } = await settings();
    const known = (...values) => values.every((x) => typeof x === "number" && Number.isFinite(x));
    const goal = known(expenditure, targetDeficit) ? Math.round(expenditure - targetDeficit) : null;
    const proteinGoal = known(weight, proteinPerKg) ? Math.round(weight * proteinPerKg) : null;
    return {
      goal, left: goal != null && known(kcal) ? Math.round(goal - kcal) : null,
      proteinGoal, proteinLeft: proteinGoal != null && known(p) ? Math.round(proteinGoal - p) : null,
    };
  }

  // ----- Sync -----
  // Meals that still have to be copied to Apple Health (e.g. from the Mac)
  async function pending() {
    const done = new Set((await readJSON("sync.json"))?.ids || []);
    const recent = await meals(shiftDay(today(), -HISTORY_DAYS), "9999-12-31");
    return recent.filter((m) => !m.health && !done.has(m.id));
  }
  async function markSynced(id) {
    if (!id) throw new Error("The id of the synced meal is missing");
    const ids = new Set((await readJSON("sync.json"))?.ids || []);
    ids.add(id);
    writeJSON("sync.json", { ids: [...ids].slice(-1000) });
  }
  async function syncedToday() {
    // A damaged file counts as "not synced", the next sync replaces it
    const updated = await readJSON("health.json").then((h) => String(h?.updated), () => "");
    return updated.slice(0, 10) === today();
  }
  // true if the daily sync has not run today or meals are waiting for it.
  // The answer does not depend on the device; the shortcut checks for an iPhone.
  async function runSync() {
    return !(await syncedToday()) || (await pending()).length > 0;
  }
  // Saves the daily values the sync has read from Health. Each input is a text
  // with one day per line, "=", and one value per line in the same order:
  // "2026-12-16\n2026-12-17=1980,5\n2001"
  async function saveHealth(input) {
    const days = new Map();
    for (const field of ["rest", "active", "kcal", "p", "f", "c", "weight"]) {
      const [dates = "", values = ""] = String(input[field] ?? "").split("=").map((x) => x.trim());
      const dayList = dates ? dates.split("\n") : [], valueList = values ? values.split("\n") : [];
      if (dayList.length !== valueList.length) throw new Error(`Health data for "${field}": ${dayList.length} days, ${valueList.length} values`);
      dayList.forEach((line, i) => {
        const day = line.trim();
        if (!/^\d{4}-\d\d-\d\d$/.test(day)) throw new Error(`Health data for "${field}": unknown date "${day}"`);
        if (day >= today()) return;  // only completed days
        if (!days.has(day)) days.set(day, { d: day });
        days.get(day)[field] = tenth(rawNumber(valueList[i], field));
      });
    }
    // Keep the old values if Health could not be read
    if (![...days.values()].some((d) => d.rest || d.active)) throw new Error("Apple Health returned no energy data");
    const weight = input.latestWeight == null || input.latestWeight === "" ? null : tenth(rawNumber(input.latestWeight, "weight"));
    writeJSON("health.json", {
      updated: isoLocal(clock()), weight, days: [...days.values()].sort((a, b) => (a.d < b.d ? -1 : 1)),
    });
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
  // Favorites first, then the meals of the last days, without duplicates.
  // Labels have no dots: Shortcuts would read "a.b" as key "b" inside of "a".
  async function choices() {
    const recent = (await meals(shiftDay(today(), -RECENT_DAYS), today())).reverse().filter((m) => m.name);
    const all = [
      ...(await favorites()).map((x) => ({ ...x, src: "favorite:" + x.id, star: "★ " })),
      ...recent.map((m) => ({ ...m, src: "again:" + m.id, star: "" })),
    ];
    const names = new Set(), labels = [], byLabel = {};
    for (const { name, kcal, p, f, c, parts, src, star } of all) {
      if (names.has(name)) continue;
      names.add(name);
      const label = `${star}${name} · ${Math.round(kcal)} kcal`.replace(/\./g, " ");
      if (byLabel[label]) continue;
      labels.push(label);
      byLabel[label] = { name, kcal, p, f, c, parts: (parts || []).join("; "), src };
    }
    return { labels, choices: byLabel };
  }
  // Creates the folder and the two files if they are missing
  async function setup() {
    fm.createDirectory(at("meals"), true);
    const names = list(root);
    if (!names.includes("settings.json")) writeJSON("settings.json", DEFAULT_SETTINGS);
    if (!names.includes("favorites.json")) writeJSON("favorites.json", []);
    return root;
  }

  // ----- Barcode -----
  // Values per 100 g from Open Food Facts, or null if the product is unknown
  // or has no calories. "grams" is the serving size, as a suggestion.
  async function product(barcode) {
    const code = String(barcode ?? "").trim();
    if (!/^\d{8,14}$/.test(code)) return null;
    const language = options.language || String(Device.language()).slice(0, 2);
    const fields = `product_name,product_name_${language},brands,serving_quantity,nutriments`;
    const item = (await fetchJSON(`${FOOD_URL}${code}.json?fields=${fields}`))?.product;
    const n = item?.nutriments || {};
    const value = (x) => (x == null || x === "" || !Number.isFinite(Number(x)) ? null : Number(x));
    const kj = value(n.energy_100g);
    const kcal = value(n["energy-kcal_100g"]) ?? (kj == null ? null : kj / 4.184);
    if (kcal == null) return null;
    const brand = String(item.brands || "").split(",")[0].trim();
    const title = String(item[`product_name_${language}`] || item.product_name || "").trim();
    const name = title && brand && !title.toLowerCase().includes(brand.toLowerCase()) ? `${title} (${brand})` : title || brand || code;
    const grams = value(item.serving_quantity);
    return {
      name, kcal: tenth(kcal), p: value(n.proteins_100g) ?? 0, f: value(n.fat_100g) ?? 0, c: value(n.carbohydrates_100g) ?? 0,
      grams: grams > 0 ? grams : 100, src: "barcode:" + code,
    };
  }

  // ----- Old widget -----
  // Widgets before version 2 get their numbers from kcal.json, and the current
  // one falls back to it: the averages from the last sync and today's totals from the log. Before the
  // first sync of the day nothing is written, so the file keeps its old date.
  async function writeOldWidget() {
    if (!(await syncedToday())) return;
    const w = await week(), t = await totals();
    const data = {
      Expenditure: w.expenditure, Active: w.active, Intake: w.kcal, Protein: w.p, Fat: w.f, Carbs: w.c,
      TodayIntake: t.kcal, TodayProtein: t.p, TodayFat: t.f, TodayCarbs: t.c,
    };
    for (const key of Object.keys(data)) data[key] = data[key] == null ? undefined : Math.round(data[key]);
    if (w.weight != null) data.Weight = w.weight;
    fm.writeString(fm.joinPath(documents, "kcal.json"), JSON.stringify(data));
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
  // should be able to show the error. Shortcuts turns true/false into words of
  // the device language, so "next" ("sync", "done" or "error") and "found"
  // ("yes" or "no") are there for its conditions.
  async function handle(request) {
    try {
      const r = typeof request === "string" ? JSON.parse(request) : request || {};
      const reply = { ok: true };
      switch (r.op) {
        case "add": reply.meal = await add(r.meal, { health: isTrue(r.health) }); break;
        case "barcode": {
          reply.product = await product(r.code);
          reply.found = reply.product ? "yes" : "no";
          return reply;
        }
        case "choices": {
          Object.assign(reply, await choices());
          reply.found = reply.labels.length ? "yes" : "no";
          return reply;
        }
        case "update": reply.meal = await update(r.id, r.changes || {}); break;
        case "delete": reply.meal = await remove(r.id); break;
        case "day": reply.meals = await meals(r.day || today()); reply.totals = sum(reply.meals); break;
        case "week": reply.week = await week(); break;
        case "pending":
          // "local" lets the shortcut check that it understood the time correctly
          reply.meals = (await pending()).map((m) => ({ ...m, local: isoLocal(new Date(m.t)).slice(0, 16).replace("T", " ") }));
          reply.count = reply.meals.length;
          break;
        case "synced": await markSynced(r.id); break;
        case "health": await saveHealth(r); break;
        case "favorites": reply.favorites = await favorites(); break;
        case "csv": reply.csv = await exportCSV(r); break;
        case "status": break;
        default: throw new Error(`Unknown op: ${r.op}`);
      }
      // The request itself is done, so a problem here must not look like a failure
      // (the meal would be logged twice on the next try)
      try {
        if (r.op === "add" && isTrue(r.favorite)) await saveFavorite(reply.meal);
        if (["add", "update", "delete", "health"].includes(r.op)) await writeOldWidget();
        reply.runSync = await runSync();
      } catch (e) {
        reply.runSync = reply.runSync || false;
        reply.warning = e.message;
      }
      reply.next = reply.runSync ? "sync" : "done";
      return reply;
    } catch (e) {
      return { ok: false, error: e.message, runSync: false, next: "error", found: "no" };
    }
  }

  return {
    device, root, setup, add, update, remove, meals, totals, week, budget, healthDays, pending, markSynced, saveHealth, runSync,
    settings, saveSettings, favorites, saveFavorite, removeFavorite, choices, product, exportCSV, handle,
  };
}
// Shortcuts passes booleans as true, 1 or text, depending on how they were set
function isTrue(value) {
  return value === true || value === 1 || ["true", "yes", "1"].includes(String(value).toLowerCase());
}

module.exports = { createStore, DEFAULT_SETTINGS, dayOf, shiftDay };

// ---------- Run directly ----------
// From a shortcut: answer the request. In the app: create the folder and show
// the status.

// The Scriptable actions pass the dictionary in different ways (as an object or
// as text), so look for the first input with an "op".
function findRequest() {
  const inputs = [args.shortcutParameter, ...(args.plainTexts || []), ...(args.all || [])];
  for (const input of inputs) {
    let value = input;
    if (typeof value === "string") {
      try { value = JSON.parse(value); } catch (e) { continue; }
    }
    if (value && value.op) return value;
  }
  return null;
}
async function main(request) {
  const store = createStore();
  if (request || !config.runsInApp) {
    const reply = await store.handle(request);
    Script.setShortcutOutput(reply);
    return reply;
  }
  console.log(`Folder: ${await store.setup()}`);
  console.log(JSON.stringify({ device: store.device, today: await store.totals(), runSync: await store.runSync() }, null, 2));
}
// Another script that loads this file with importModule has its own name and no
// request. "return" makes Scriptable wait for the result; a top-level await is
// not possible in a file that is also loaded as a module.
const startRequest = findRequest();
if (startRequest || !Script.name() || Script.name() === "ScriptPlate-Store") {
  return main(startRequest).finally(() => Script.complete());
}
