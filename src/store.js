// Data store for the app, the widget and the shortcuts.
// build.py puts it into ScriptPlate.js, the tests load this file directly.
//
// Files in iCloud Drive/Scriptable/ScriptPlate:
//   meals/2026-12/2026-12-18.iPhone.jsonl   meal log, one file per day and device
//   weights/2026-12.iPhone.jsonl            weights entered in the app, one file per month and device
//   health.json      daily values from Apple Health (written by the sync)
//   sync.iPhone.json {"ids": [...]}: meals and weights this device has copied to Apple Health
//   favorites.json   [{id, name, kcal, p, f, c, parts}]
//   settings.json    goals and language, see DEFAULT_SETTINGS
//
// The log is append-only: a change is a new line with the same id and a higher
// version "v", a deletion is a line with "deleted": true. Every device writes
// only its own files, so iCloud never has to merge two versions of one file.
//
// Use in the code:
//   const store = createStore();
//   const meal = await store.add({ name: "Muesli", kcal: 420, p: 32, f: 9, c: 54 });
//
// Use from a shortcut: "Run Script" with a dictionary as input, e.g.
//   {"op": "add", "meal": {...}, "health": true}
// The reply is a dictionary with "ok", "runSync" and the result (see handle()).

const FOLDER = "ScriptPlate";
const HISTORY_DAYS = 35;          // how far back edits and unsynced meals are searched
const RECENT_DAYS = 7;            // meals offered again next to the favorites
const APP_DAYS = 30;              // days shown in the app
const REPEAT_SEC = 10;            // the same favorite from the widget or menu bar counts only once within this time
const OUTLIER_KCAL = 500;         // a day this far from the average is mentioned in the weekly review
const TAKEOVER_MIN = 10;          // minutes until one device copies what the other one has logged
const KCAL_PER_KG = 7700;         // energy of 1 kg of body fat
const FOOD_URL = "https://world.openfoodfacts.org/api/v2/product/";

const DEFAULT_SETTINGS = {
  targetDeficit: 500,             // kcal per day
  proteinPerKg: 2.0,              // g per kg body weight
  fatPerKg: 0.8,                  // g per kg body weight
  targetWeight: null,             // kg
  language: null,                 // "en", "de" or null for the language of the device
  cloudPro: null,                 // true: the shortcut uses Cloud Pro (iCloud+ with 200 GB or more), null: it asks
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
  if (input.range === null) out.range = undefined;  // remove it, e.g. after typing in other calories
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

// Straight line through the points [x, y]: slope and its standard error
function trend(points) {
  const n = points.length;
  const mx = points.reduce((a, [x]) => a + x, 0) / n, my = points.reduce((a, [, y]) => a + y, 0) / n;
  const sxx = points.reduce((a, [x]) => a + (x - mx) ** 2, 0);
  const slope = points.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) / sxx;
  const rest = points.reduce((a, [x, y]) => a + (y - my - slope * (x - mx)) ** 2, 0);
  return { slope, error: n > 2 ? Math.sqrt(rest / (n - 2) / sxx) : null };
}
function daysBetween(a, b) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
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
  const deviceLanguage = () => options.language || String(Device.language()).slice(0, 2);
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
  // For the buttons in the widget and the menu bar of a Mac, which show the
  // result only after a moment. Returns null for a double click.
  async function logFavorite(id) {
    const favorite = (await favorites()).find((x) => x.id === id);
    if (!favorite) throw new Error(`Favorite not found: ${id}`);
    const src = "favorite:" + id;
    const again = (await meals()).some((m) => m.src === src && m.dev === device && Math.abs(clock() - Date.parse(m.t)) < REPEAT_SEC * 1000);
    if (again) return null;
    const { name, kcal, p, f, c, parts } = favorite;
    return add({ name, kcal, p, f, c, parts, src });
  }
  // Values that are already in Apple Health stay unchanged there. Only a meal
  // that moves to another day is copied again, with its new date.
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
      meal.health = false;
      meal.syncId = newId("m_");  // the lists of copied meals still contain the old one
      await append(day, meal);
      await append(oldDay, { id, v: meal.v - 1, deleted: true, changed: meal.changed, dev: device });
    } else {
      await append(day, meal);
    }
    return meal;
  }
  // Copies a meal again that is missing in Apple Health, e.g. because it was
  // deleted there. Does nothing if it is already waiting.
  async function resync(id) {
    const old = await find(id);
    if (!old.health && !(await syncedIds()).has(syncIdOf(old))) return old;
    const meal = { ...old, v: (old.v || 1) + 1, changed: isoLocal(clock()), dev: device, health: false, syncId: newId("m_") };
    await append(old.t.slice(0, 10), meal);
    return meal;
  }
  async function remove(id) {
    const old = await find(id);
    await append(old.t.slice(0, 10), { id, v: (old.v || 1) + 1, deleted: true, changed: isoLocal(clock()), dev: device });
    return old;
  }
  // Undoes remove(), "meal" is what it returned
  async function restore(meal) {
    const day = meal.t.slice(0, 10), latest = (await load(day, day)).get(meal.id);
    if (latest && !latest.deleted) return latest;
    const restored = { ...meal, v: (latest?.v || meal.v || 1) + 1, changed: isoLocal(clock()), dev: device };
    await append(day, restored);
    return restored;
  }

  // ----- Weights -----
  // Entered in the app and copied to Apple Health by the sync, like meals from the Mac
  async function addWeight(kg, t) {
    const weight = { id: newId("w_"), t: timestamp(t, clock()), kg: tenth(rawNumber(kg, "weight")), dev: device };
    if (weight.kg < 20 || weight.kg > 400) throw new Error(`Invalid value for weight: ${kg}`);
    const folder = at("weights"), name = `${weight.t.slice(0, 7)}.${device}.jsonl`;
    const text = (await read(folder, name)) || "";
    fm.createDirectory(folder, true);
    fm.writeString(fm.joinPath(folder, name), text + JSON.stringify(weight) + "\n");
    return weight;
  }
  async function loggedWeights() {
    const from = shiftDay(today(), -HISTORY_DAYS), folder = at("weights"), all = [];
    for (const name of list(folder)) {
      if (name.endsWith(".jsonl") && name.slice(0, 7) >= from.slice(0, 7)) all.push(...parseLines(await read(folder, name)));
    }
    return all.filter((w) => w.t.slice(0, 10) >= from).sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  }
  async function pendingWeights() {
    const done = await syncedIds();
    return (await loggedWeights()).filter((w) => !done.has(w.id) && isMine(w));
  }

  // ----- Totals -----
  async function totals(from = today(), to = from) {
    return sum(await meals(from, to));
  }
  async function healthDays() {
    const health = await readJSON("health.json");
    const updated = health?.updated || null, days = [...(health?.days || [])];
    let weight = health?.weight ?? null;
    // Weights the last sync has not read from Health yet. Later only Health
    // counts, so a wrong weight can be deleted there.
    const done = await syncedIds();
    for (const w of await loggedWeights()) {
      if (done.has(w.id) && updated && Date.parse(w.t) <= Date.parse(updated)) continue;
      const d = w.t.slice(0, 10), index = days.findIndex((x) => x.d === d);
      if (index < 0) days.push({ d, weight: w.kg });
      else days[index] = { ...days[index], weight: w.kg };
      weight = w.kg;
    }
    return { updated, weight, days: days.sort((a, b) => (a.d < b.d ? -1 : 1)) };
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

  // Numbers for the weekly review: the 7 days of week()
  async function review() {
    const w = await week();
    if (!w) return null;
    const { targetDeficit, targetWeight } = await settings();
    const { days, weight } = await healthDays();
    const all = days.filter((d) => d.d >= w.from && d.d <= w.to && typeof d.kcal === "number");
    const { proteinGoal } = await budget({ weight: targetWeight ?? weight ?? w.weight });
    const balances = all.filter((d) => typeof d.rest === "number")
      .map((d) => ({ d: d.d, balance: Math.round(d.rest + (d.active || 0) - d.kcal) }));
    const middle = average(balances, "balance");
    const distance = (x) => Math.abs(x.balance - middle);
    return {
      from: w.from, to: w.to, deficit: w.deficit, targetDeficit, proteinGoal, logged: all.length,
      proteinDays: proteinGoal == null ? 0 : all.filter((d) => d.p >= proteinGoal).length,
      outliers: balances.filter((x) => distance(x) >= OUTLIER_KCAL).sort((a, b) => distance(b) - distance(a)).slice(0, 2),
    };
  }

  // Expenditure calculated from what you ate and how your weight changed, to
  // compare with the estimate of the watch. Needs weights over three weeks and
  // a log without big gaps; "ready" is false until then.
  async function ownExpenditure() {
    const days = (await healthDays()).days.filter((d) => d.d < today());
    const weights = days.filter((d) => typeof d.weight === "number").sort((a, b) => (a.d < b.d ? -1 : 1));
    const first = weights[0]?.d, last = weights[weights.length - 1]?.d;
    const span = weights.length ? daysBetween(first, last) : 0;
    const between = days.filter((d) => d.d >= first && d.d < last);
    const logged = between.filter((d) => typeof d.kcal === "number").length;
    const result = { ready: span >= 21 && weights.length >= 8 && logged >= span * 0.8, weights: weights.length, span, logged };
    if (weights.length < 2) return result;
    const { slope, error } = trend(weights.map((d) => [daysBetween(first, d.d), d.weight]));
    result.perWeek = Math.round(slope * 700) / 100;  // kg
    if (!result.ready) return result;
    const rest = average(between, "rest");
    result.kcal = Math.round(average(between, "kcal") - slope * KCAL_PER_KG);
    result.error = Math.round(2 * error * KCAL_PER_KG);  // about 95 %
    result.watch = rest == null ? null : Math.round(rest + (average(between, "active") || 0));
    return result;
  }

  // ----- Sync -----
  // Meals that still have to be copied to Apple Health (e.g. from the Mac)
  // Each device writes its own list. Version 1 had only one file, "sync.json".
  async function syncedIds() {
    const ids = new Set();
    for (const name of list(root)) {
      if (/^sync(\.\w+)?\.json$/.test(name)) for (const id of (await readJSON(name))?.ids || []) ids.add(id);
    }
    return ids;
  }
  // iPhone and iPad copy their own entries and those of a Mac at once. Entries
  // of each other have to wait: the other device is probably copying them now.
  function isMine(x) {
    return device === "Mac" || x.dev === device || x.dev === "Mac" ||
      clock() - Date.parse(x.changed || x.t) > TAKEOVER_MIN * 60000;
  }
  // The id of a meal in these lists. It differs from the id in the log after the
  // meal was moved to another day or copied again.
  const syncIdOf = (m) => m.syncId || m.id;
  async function pending() {
    const done = await syncedIds();
    const recent = await meals(shiftDay(today(), -HISTORY_DAYS), "9999-12-31");
    return recent.filter((m) => !m.health && !done.has(syncIdOf(m)) && isMine(m));
  }
  async function markSynced(id) {
    if (!id) throw new Error("The id of the synced meal is missing");
    const name = `sync.${device}.json`;
    const ids = new Set((await readJSON(name))?.ids || []);
    ids.add(id);
    writeJSON(name, { ids: [...ids].slice(-1000) });
  }
  async function syncedToday() {
    // A damaged file counts as "not synced", the next sync replaces it
    const health = await readJSON("health.json").catch(() => null);
    // The iPad can lag behind, so the iPhone reads the values again after it
    if (device === "iPhone" && health?.dev === "iPad") return false;
    return String(health?.updated).slice(0, 10) === today();
  }
  // true if the daily sync has not run today or meals or weights are waiting for it.
  async function runSync() {
    return !(await syncedToday()) || (await pending()).length > 0 || (await pendingWeights()).length > 0;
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
    // Health on the iPad can be incomplete, so keep higher values of the iPhone
    if (device === "iPad") {
      for (const old of (await readJSON("health.json").catch(() => null))?.days || []) {
        const day = days.get(old.d);
        if (!day) continue;
        for (const field of ["rest", "active"]) if (old[field] > (day[field] || 0)) day[field] = old[field];
      }
    }
    const weight = input.latestWeight == null || input.latestWeight === "" ? null : tenth(rawNumber(input.latestWeight, "weight"));
    writeJSON("health.json", {
      updated: isoLocal(clock()), dev: device, weight, days: [...days.values()].sort((a, b) => (a.d < b.d ? -1 : 1)),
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
  // "en" or "de", for all texts. Works without the settings as well.
  async function language() {
    const chosen = (await settings().catch(() => ({}))).language;
    if (chosen === "en" || chosen === "de") return chosen;
    return deviceLanguage() === "de" ? "de" : "en";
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
  // Favorites first, then the meals of the last days, without duplicates
  async function repeatable() {
    const recent = (await meals(shiftDay(today(), -RECENT_DAYS), today())).reverse().filter((m) => m.name);
    const all = [
      ...(await favorites()).map((x) => ({ ...x, src: "favorite:" + x.id, favorite: x.id })),
      ...recent.map((m) => ({ ...m, src: "again:" + m.id, favorite: null })),
    ];
    const names = new Set();
    return all.filter(({ name }) => !names.has(name) && names.add(name))
      .map(({ name, kcal, p, f, c, parts, src, favorite }) => ({ name, kcal, p, f, c, parts: parts || [], src, favorite }));
  }
  // The same for the list in the shortcut.
  // Labels have no dots: Shortcuts would read "a.b" as key "b" inside of "a".
  async function choices() {
    const labels = [], byLabel = {};
    for (const { favorite, parts, ...meal } of await repeatable()) {
      const label = `${favorite ? "★ " : ""}${meal.name} · ${Math.round(meal.kcal)} kcal`.replace(/\./g, " ");
      if (byLabel[label]) continue;
      labels.push(label);
      byLabel[label] = { ...meal, parts: parts.join("; ") };
    }
    return { labels, choices: byLabel };
  }
  // Up to three known meals that fit into what is left for today, whole or as a
  // half portion. The ones that add most to the missing protein come first.
  function suggest(list, { left, proteinLeft }) {
    if (left == null || left <= 0) return [];
    const protein = (x) => (proteinLeft == null ? x.p * x.portion : Math.min(x.p * x.portion, Math.max(proteinLeft, 0)));
    return list
      .map((x) => ({ ...x, portion: x.kcal <= left ? 1 : 0.5 }))
      .filter((x) => x.kcal > 0 && x.kcal * x.portion <= left)
      .sort((a, b) => protein(b) - protein(a) || b.kcal * b.portion - a.kcal * a.portion)
      .slice(0, 3);
  }
  // Everything the app shows
  async function overview() {
    const from = shiftDay(today(), -APP_DAYS);
    const [w, { targetDeficit, proteinPerKg, targetWeight, language, cloudPro }, done, eaten, known, health, waiting] = [
      await week(), await settings(), await syncedIds(), await meals(from, "9999-12-31"), await repeatable(), await healthDays(),
      [...(await pending()), ...(await pendingWeights())],
    ];
    const weight = targetWeight ?? health.weight ?? w?.weight ?? null;
    const now = sum(eaten.filter((m) => m.t.slice(0, 10) === today()));
    const left = await budget({ expenditure: w?.expenditure, weight, kcal: now.kcal, p: now.p });
    return {
      device, today: today(), from, week: w, weight, latestWeight: health.weight, waiting: waiting.length, targetDeficit, budget: left,
      settings: { targetDeficit, proteinPerKg, targetWeight, language, cloudPro },
      meals: eaten.map((m) => ({ ...m, inHealth: m.health || done.has(syncIdOf(m)) })),
      days: health.days.filter((d) => d.d >= from && d.d <= today()),
      own: await ownExpenditure(), known, ideas: suggest(known, left),
    };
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
    const local = (await settings().catch(() => ({}))).language || deviceLanguage();
    const fields = `product_name,product_name_${local},brands,serving_quantity,nutriments`;
    const item = (await fetchJSON(`${FOOD_URL}${code}.json?fields=${fields}`))?.product;
    const n = item?.nutriments || {};
    const value = (x) => (x == null || x === "" || !Number.isFinite(Number(x)) ? null : Number(x));
    const kj = value(n.energy_100g);
    const kcal = value(n["energy-kcal_100g"]) ?? (kj == null ? null : kj / 4.184);
    if (kcal == null) return null;
    const brand = String(item.brands || "").split(",")[0].trim();
    const title = String(item[`product_name_${local}`] || item.product_name || "").trim();
    const name = title && brand && !title.toLowerCase().includes(brand.toLowerCase()) ? `${title} (${brand})` : title || brand || code;
    const grams = value(item.serving_quantity);
    return {
      name, kcal: tenth(kcal), p: value(n.proteins_100g) ?? 0, f: value(n.fat_100g) ?? 0, c: value(n.carbohydrates_100g) ?? 0,
      grams: grams > 0 ? grams : 100, src: "barcode:" + code,
    };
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
        case "add": {
          // "day" is the input of the shortcut: "ScriptPlate day 2026-12-17" logs at
          // noon of that day. The shortcut leaves Apple Health to the sync then.
          const day = /^ScriptPlate day (\d{4}-\d\d-\d\d)$/.exec(String(r.day ?? "").trim())?.[1];
          reply.meal = await add(day ? { ...r.meal, t: `${day}T12:00:00` } : r.meal, { health: isTrue(r.health) });
          break;
        }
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
        case "model": {
          // Which Apple Intelligence model the shortcut uses. It sends "pro" once,
          // after asking for the iCloud+ plan.
          const { cloudPro } = r.pro == null ? await settings() : await saveSettings({ cloudPro: isTrue(r.pro) });
          reply.pro = cloudPro == null ? "ask" : cloudPro ? "yes" : "no";
          return reply;
        }
        case "update": reply.meal = await update(r.id, r.changes || {}); break;
        case "resync": reply.meal = await resync(r.id); break;
        case "delete": reply.meal = await remove(r.id); break;
        case "day": reply.meals = await meals(r.day || today()); reply.totals = sum(reply.meals); break;
        case "week": reply.week = await week(); break;
        case "weight": reply.weight = await addWeight(r.kg, r.t); break;
        case "pending": {
          // "local" lets the shortcut check that it understood the time correctly
          const withLocal = (m) => ({ ...m, local: isoLocal(new Date(m.t)).slice(0, 16).replace("T", " ") });
          // The shortcut sends this id back with "synced"
          reply.meals = (await pending()).map((m) => withLocal({ ...m, id: syncIdOf(m) }));
          reply.weights = (await pendingWeights()).map(withLocal);
          reply.count = reply.meals.length;
          // "yes": only entries of today are waiting and the daily values are from
          // today, so the shortcut can stop after copying them
          const waiting = [...reply.meals, ...reply.weights];
          reply.quick = waiting.length && (await syncedToday()) && waiting.every((m) => m.local.slice(0, 10) >= today()) ? "yes" : "no";
          break;
        }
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
    device, root, today, clean: cleanFields, setup, add, logFavorite, update, resync, remove, restore, addWeight, pendingWeights, meals, totals, week, budget, healthDays, pending, markSynced, saveHealth, runSync,
    review, ownExpenditure, overview, settings, saveSettings, language, favorites, saveFavorite, removeFavorite, repeatable, suggest, choices, product, exportCSV, handle,
  };
}
// Shortcuts passes booleans as true, 1 or text, depending on how they were set
function isTrue(value) {
  return value === true || value === 1 || ["true", "yes", "1"].includes(String(value).toLowerCase());
}

module.exports = { createStore, shiftDay };
