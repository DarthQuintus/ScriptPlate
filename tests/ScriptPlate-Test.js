// ScriptPlate – tests for src/store.js and src/mac.js
//
// Works in a temporary folder, your real data is not touched.
// Runs on a Mac with the ScriptX command line, from the repository folder:
//   scriptx run tests/ScriptPlate-Test --root . --no-ui

const { createStore, shiftDay } = importModule("src/store");
const { createMac } = importModule("src/mac");

const fm = FileManager.local();
const base = fm.joinPath(fm.temporaryDirectory(), "ScriptPlate-Test");
let folder, time;          // changed by the tests
let passed = 0, failed = 0;

let web = {};              // answer of Open Food Facts
const storeOn = (device) => createStore({
  fm, documents: folder, device, now: () => new Date(time), language: "de", fetchJSON: async () => web,
});
const file = (...names) => ["ScriptPlate", ...names].reduce((p, n) => fm.joinPath(p, n), folder);
const lines = (text) => text.trim().split("\n");

function equal(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${what}: expected ${e}, got ${a}`);
}
async function fails(promise, what) {
  let error = null;
  try { await promise; } catch (e) { error = e; }
  if (!error) throw new Error(`${what}: expected an error`);
}
async function test(name, run) {
  folder = fm.joinPath(base, String(passed + failed));
  fm.createDirectory(folder, true);
  time = "2026-12-18T12:30:00";
  try {
    await run();
    passed++;
    console.log(`✓ ${name}`);
  } catch (e) {
    failed++;
    console.error(`✗ ${name}\n  ${e.message}`);
  }
}
function writeHealth(updated, days = []) {
  fm.createDirectory(file(), true);
  fm.writeString(file("health.json"), JSON.stringify({ updated, days }));
}
const curry = { name: "Linsencurry mit Reis", kcal: 640, p: 28, f: 18, c: 86, range: [760, 520], parts: ["Linsencurry 350 g", "Reis 150 g"] };
const bar = { name: "Proteinriegel", kcal: 180, p: 20, f: 6, c: 12 };

if (fm.fileExists(base)) fm.remove(base);

await test("merges the entries of two devices", async () => {
  const phone = storeOn("iPhone"), mac = storeOn("Mac");
  await phone.add({ ...curry, t: "2026-12-18T12:30:00" }, { health: true });
  await mac.add({ ...bar, t: "2026-12-18T07:45:00" });
  equal(fm.listContents(file("meals", "2026-12")).sort(), ["2026-12-18.Mac.jsonl", "2026-12-18.iPhone.jsonl"], "files");
  for (const store of [phone, mac]) {
    equal((await store.meals()).map((m) => [m.name, m.dev, m.health]),
      [["Proteinriegel", "Mac", false], ["Linsencurry mit Reis", "iPhone", true]], "order");
    equal(await store.totals(), { kcal: 820, p: 48, f: 24, c: 98, count: 2 }, "totals");
  }
  equal((await phone.meals())[1].range, [520, 760], "range");
});

await test("changes and deletes meals of another device", async () => {
  const phone = storeOn("iPhone"), mac = storeOn("Mac");
  const a = await phone.add(curry, { health: true });
  const b = await phone.add(bar);
  await mac.update(a.id, { kcal: 700 });
  await phone.update(a.id, { name: "Curry" });
  await mac.remove(b.id);
  const meals = await phone.meals();
  equal(meals.map((m) => [m.id, m.v, m.name, m.kcal, m.p, m.health]), [[a.id, 3, "Curry", 700, 28, true]], "meals");
  equal(lines(fm.readString(file("meals", "2026-12", "2026-12-18.iPhone.jsonl"))).length, 3, "log is append-only");
  await fails(phone.update(b.id, { kcal: 1 }), "deleted meal");
  await fails(phone.remove("m_unknown"), "unknown meal");
});

await test("undoes a deletion", async () => {
  const phone = storeOn("iPhone"), mac = storeOn("Mac");
  const a = await phone.add(curry, { health: true });
  await phone.update(a.id, { kcal: 700 });
  const { meal } = await mac.handle({ op: "delete", id: a.id });
  equal((await phone.meals()).length, 0, "deleted");
  await mac.restore(meal);
  equal((await phone.meals()).map((m) => [m.id, m.name, m.kcal, m.health]), [[a.id, curry.name, 700, true]], "as before");
  equal((await mac.restore(meal)).v, 4, "a second time changes nothing");
});

await test("logs a meal for an earlier day", async () => {
  const phone = storeOn("iPhone");
  const reply = await phone.handle({ op: "add", meal: bar, health: "no", day: "ScriptPlate day 2026-12-16" });
  equal([reply.meal.t.slice(0, 16), reply.next], ["2026-12-16T12:00", "sync"], "noon, the sync copies it");
  equal((await phone.handle({ op: "pending" })).meals.map((m) => m.local), ["2026-12-16 12:00"], "waiting");
  for (const day of ["", undefined, "sync", "2026-12-16"]) {
    equal((await phone.handle({ op: "add", meal: bar, day })).meal.t.slice(0, 10), "2026-12-18", `today: ${day}`);
  }
});

await test("resolves simultaneous changes the same way on every device", async () => {
  const phone = storeOn("iPhone"), mac = storeOn("Mac");
  const meal = await phone.add(curry);
  const path = (device) => file("meals", "2026-12", `2026-12-18.${device}.jsonl`);
  const version = (kcal, dev, changed) => JSON.stringify({ ...meal, v: 2, kcal, dev, changed }) + "\n";
  fm.writeString(path("Mac"), version(500, "Mac", "2026-12-18T14:00:00+01:00"));
  fm.writeString(path("iPad"), version(600, "iPad", "2026-12-18T13:00:00+01:00"));
  equal((await phone.meals())[0].kcal, 500, "later change wins");
  equal((await mac.meals())[0].kcal, 500, "same result");
});

await test("moves a meal to another day and back", async () => {
  const phone = storeOn("iPhone");
  const meal = await phone.add(bar);
  await phone.update(meal.id, { t: "2026-11-30T23:50:00" });
  equal((await phone.meals("2026-12-18")).length, 0, "old day");
  equal((await phone.meals("2026-11-30")).length, 1, "new day");
  equal((await phone.meals("2026-11-01", "2026-12-31")).length, 1, "both months");
  await phone.update(meal.id, { t: "2026-12-18T10:00:00" });
  equal((await phone.meals("2026-12-18")).length, 1, "moved back");
  equal((await phone.meals("2026-11-30")).length, 0, "gone from the other day");
});

await test("copies a meal again after it was moved to another day", async () => {
  const phone = storeOn("iPhone"), mac = storeOn("Mac");
  const waiting = async () => (await phone.handle({ op: "pending" })).meals;
  const direct = await phone.add(curry, { health: true });   // written by the shortcut
  const synced = await phone.add(bar);                       // copied by the sync
  await phone.handle({ op: "synced", id: synced.id });
  await phone.update(direct.id, { t: "2026-12-18T09:00:00", kcal: 700 });
  equal((await waiting()).length, 0, "same day: stays as it is");

  await phone.update(direct.id, { t: "2026-12-17T12:00:00" });
  await mac.update(synced.id, { t: "2026-12-16T12:00:00" });
  equal((await waiting()).map((m) => [m.name, m.local]), [[bar.name, "2026-12-16 12:00"], [curry.name, "2026-12-17 12:00"]], "both wait");
  equal((await phone.overview()).meals.map((m) => [m.id, m.inHealth]), [[synced.id, false], [direct.id, false]], "same id in the log");
  for (const m of await waiting()) await phone.handle({ op: "synced", id: m.id });
  equal([(await waiting()).length, (await phone.overview()).meals.every((m) => m.inHealth)], [0, true], "copied once");

  await phone.update(synced.id, { name: "Riegel" });
  equal((await waiting()).length, 0, "later change on the same day");
  await phone.restore(await phone.remove(synced.id));
  equal((await waiting()).length, 0, "undone deletion");
  await phone.update(synced.id, { t: "2026-12-18T12:00:00" });
  equal((await waiting()).length, 1, "moved back");
});

await test("copies a meal again that is missing in Health", async () => {
  const phone = storeOn("iPhone");
  const pending = async () => (await phone.handle({ op: "pending" })).meals;
  const meal = await phone.add({ ...bar, t: "2026-12-16T12:00:00" }, { health: true });
  const reply = await phone.handle({ op: "resync", id: meal.id });
  equal([reply.ok, reply.next, reply.meal.id], [true, "sync", meal.id], "waits");
  await phone.handle({ op: "resync", id: meal.id });   // second tap
  const waiting = await pending();
  equal(waiting.map((m) => [m.name, m.kcal, m.local]), [[bar.name, 180, "2026-12-16 12:00"]], "once, same day");
  await phone.handle({ op: "synced", id: waiting[0].id });
  equal((await pending()).length, 0, "copied");
  await phone.handle({ op: "resync", id: meal.id });
  equal((await pending()).length, 1, "works again after the sync");
  equal((await phone.meals("2026-12-16")).length, 1, "one meal in the log");
});

await test("keeps the rest of a day with a damaged line", async () => {
  const phone = storeOn("iPhone");
  await phone.add(bar);
  const path = file("meals", "2026-12", "2026-12-18.iPhone.jsonl");
  fm.writeString(path, fm.readString(path) + '{"id":"m_half","kc');
  await phone.add(curry);
  equal((await phone.meals()).map((m) => m.kcal), [180, 640], "meals");
});

await test("checks values", async () => {
  const phone = storeOn("iPhone");
  const meal = await phone.add({ name: " Skyr ", calories: "120,5", protein: "22", fat: "", carbs: 8 });
  equal([meal.name, meal.kcal, meal.p, meal.f, meal.c], ["Skyr", 120.5, 22, 0, 8], "text numbers");
  await fails(phone.add({ name: "x" }), "no calories");
  await fails(phone.add({ kcal: "many" }), "not a number");
  await fails(phone.add({ kcal: -5 }), "negative");
  await fails(phone.add({ kcal: 5, t: "lunchtime" }), "time");
  equal((await phone.meals()).length, 1, "nothing written for invalid input");
});

await test("reports runSync", async () => {
  const phone = storeOn("iPhone"), mac = storeOn("Mac");
  equal(await phone.runSync(), true, "no file yet");
  writeHealth("2026-12-17T23:59:00+01:00");
  equal(await phone.runSync(), true, "yesterday");
  writeHealth("2026-12-18T07:45:00+01:00");
  equal(await phone.runSync(), false, "today");
  await phone.add(curry, { health: true });
  equal(await phone.runSync(), false, "meal is in Health");
  time = "2026-12-18T16:10:00";
  const fromMac = await mac.add({ ...bar, t: "2026-12-16T20:00:00" });
  equal((await phone.pending()).map((m) => m.id), [fromMac.id], "pending");
  equal(await phone.runSync(), true, "meal from the Mac is waiting");
  fm.writeString(file("sync.json"), JSON.stringify({ ids: [fromMac.id] }));
  equal(await phone.runSync(), false, "meal from the Mac is synced");
  const deleted = await mac.add(bar);
  await mac.remove(deleted.id);
  equal(await phone.runSync(), false, "deleted before the sync");
  time = "2026-12-19T00:10:00";
  equal(await phone.runSync(), true, "after midnight");
  time = "2026-12-18T16:10:00";
  fm.writeString(file("health.json"), '{"updated":');
  equal(await phone.runSync(), true, "damaged file");
});

await test("saves Health data and writes nothing twice", async () => {
  const phone = storeOn("iPhone"), mac = storeOn("Mac");
  const meal = await mac.add({ ...bar, t: "2026-12-17T16:10:00" });
  await mac.add({ ...curry, t: "2026-12-18T08:00:00" });
  // First sync
  let reply = await phone.handle({ op: "pending" });
  equal([reply.count, reply.meals[0].id, reply.meals[0].local], [2, meal.id, "2026-12-17 16:10"], "pending");
  for (const m of reply.meals) equal((await phone.handle({ op: "synced", id: m.id })).ok, true, "synced");
  const data = { op: "health", rest: "2026-12-16\n2026-12-17\n2026-12-18=1.980,5\n2000\n400", active: "2026-12-17=410", kcal: "2026-12-17=2050",
    p: "=", f: "", weight: "2026-12-10=82,4", latestWeight: "82,1" };
  reply = await phone.handle(data);
  equal([reply.ok, reply.next], [true, "done"], "health saved");
  equal((await phone.healthDays()).days, [{ d: "2026-12-10", weight: 82.4 }, { d: "2026-12-16", rest: 1980.5 },
    { d: "2026-12-17", rest: 2000, active: 410, kcal: 2050 }], "only completed days");
  equal((await phone.week()).weight, 82.1, "latest weight");
  // Second sync
  equal((await phone.handle({ op: "pending" })).count, 0, "nothing left");
  // Useless answers keep the old file
  for (const bad of [{ rest: "", active: "" }, { rest: "17. Dez. 2026=2000" }, { rest: "2026-12-16\n2026-12-17=2000" }]) {
    equal((await phone.handle({ op: "health", ...bad })).next, "error", "bad data");
  }
  equal((await phone.healthDays()).days.length, 3, "old data kept");
});

await test("calculates the 7-day balance", async () => {
  const phone = storeOn("iPhone");
  equal(await phone.week(), null, "no data");
  const days = [];
  for (let i = 0; i <= 8; i++) days.push({ d: shiftDay("2026-12-18", -i), rest: 2000, active: 400, kcal: 2100, p: 140, f: 70, c: 200, weight: 82 + i / 10 });
  days[0] = { d: "2026-12-18", rest: 500, active: 10, kcal: 300 };      // today does not count
  days[8].kcal = 9000;                                                  // neither does day 8
  days[3] = { d: "2026-12-15", rest: 2000, active: 400 };               // nothing logged: left out
  writeHealth("2026-12-18T07:45:00+01:00", days);
  const week = await phone.week();
  equal([week.from, week.to, week.expenditure, week.kcal, week.deficit, week.p, week.weight],
    ["2026-12-11", "2026-12-17", 2400, 2100, 300, 140, 82.1], "week");
});

await test("calculates what is left for today", async () => {
  const phone = storeOn("iPhone");
  const values = { expenditure: 2400.4, weight: 82, kcal: 1240, p: 110 };
  equal(await phone.budget(values), { goal: 1900, left: 660, proteinGoal: 164, proteinLeft: 54 }, "default goals");
  await phone.saveSettings({ targetDeficit: -200, proteinPerKg: 1.5 });
  equal(await phone.budget({ ...values, kcal: 2700, p: 130 }), { goal: 2600, left: -100, proteinGoal: 123, proteinLeft: -7 }, "surplus goal, ate more");
  equal(await phone.budget({ expenditure: null, weight: null, kcal: 0, p: 0 }),
    { goal: null, left: null, proteinGoal: null, proteinLeft: null }, "no data");
  equal((await phone.budget({ ...values, kcal: null, p: null })).left, null, "log not readable");
});

await test("picks the language", async () => {
  const on = (language) => createStore({ fm, documents: folder, device: "iPhone", now: () => new Date(time), language });
  equal([await on("de").language(), await on("en").language(), await on("fr").language()], ["de", "en", "en"], "of the device");
  await on("de").saveSettings({ language: "en" });
  equal([await on("de").language(), await on("de").settings().then((s) => s.targetDeficit)], ["en", 500], "chosen in the app");
  await on("en").saveSettings({ language: "de" });
  equal(await on("en").language(), "de", "the other way round");
  await on("en").saveSettings({ language: null });
  equal(await on("en").language(), "en", "automatic again");
  fm.writeString(file("settings.json"), "{");
  equal(await on("de").language(), "de", "damaged settings");
});

await test("stores settings and favorites", async () => {
  const phone = storeOn("iPhone");
  await phone.setup();
  await phone.saveSettings({ targetDeficit: 300 });
  await phone.setup();
  equal((await phone.settings()).targetDeficit, 300, "setup keeps settings");
  await phone.saveSettings({ targetWeight: 75 });
  const { settings, weight } = await phone.overview();
  equal([settings, weight], [{ targetDeficit: 300, proteinPerKg: 2, targetWeight: 75, language: null, cloudPro: null }, 75], "goals for the app");
  const favorite = await phone.saveFavorite(await phone.add(bar));
  await phone.saveFavorite({ ...bar, kcal: 190 });
  equal((await phone.favorites()).map((f) => [f.id, f.kcal]), [[favorite.id, 190]], "same name replaces");
  await phone.removeFavorite(favorite.id);
  equal(await phone.favorites(), [], "removed");
});

await test("exports CSV", async () => {
  const phone = storeOn("iPhone");
  writeHealth("2026-12-18T07:45:00+01:00", [{ d: "2026-12-17", rest: 1980.5, active: 410, kcal: 2050, weight: 82.4 }]);
  await phone.add({ ...curry, name: 'Curry "rot", scharf' });
  await phone.add({ ...bar, name: "=1+1" });
  const rows = lines(await phone.exportCSV({ separator: ";" })).map((r) => r.trim());
  equal(rows.length, 5, "rows");
  equal(rows[1], "day;2026-12-17;;;2050;;;;;;;;1980,5;410;82,4;;;", "day from Health");
  equal(rows[2].startsWith("day;2026-12-18;;;820;48;24;98;"), true, "day from the log");
  equal(rows[3].includes(';"Curry ""rot"", scharf";640;'), true, "quotes");
  equal(rows[4].includes(";'=1+1;"), true, "formula");
});

await test("answers shortcuts", async () => {
  const phone = storeOn("iPhone");
  writeHealth("2026-12-18T07:45:00+01:00");
  const added = await phone.handle(JSON.stringify({ op: "add", meal: curry, health: 1 }));
  equal([added.ok, added.meal.health, added.runSync], [true, true, false], "add");
  equal((await phone.handle({ op: "day" })).totals.kcal, 640, "day");
  equal((await phone.handle({ op: "add", meal: {} })).ok, false, "invalid meal");
  equal((await phone.handle({ op: "dance" })).ok, false, "unknown op");
  equal((await phone.handle("{")).ok, false, "invalid JSON");
  fm.writeString(file("sync.json"), "{");
  const warned = await phone.handle({ op: "add", meal: bar });
  equal([warned.ok, !!warned.warning], [true, true], "logged despite a sync problem");
});

await test("scales values and reads the answer of the model", async () => {
  const phone = storeOn("iPhone");
  const meal = await phone.add({
    name: "Curry", calories: 600, protein: 20, fat: 10, carbs: 80, calories_min: 500, calories_max: "700",
    parts: "Reis 150 g; Curry 350 g", factor: "0,5", portion: "0,5",
  });
  equal([meal.kcal, meal.p, meal.f, meal.c, meal.range, meal.parts, meal.portion],
    [300, 10, 5, 40, [250, 350], ["Reis 150 g", "Curry 350 g"], 0.5], "half portion");
  const odd = await phone.add({ calories: 100, calories_min: "", calories_max: "unknown", factor: 1.234 });
  equal([odd.kcal, odd.range], [123.4, undefined], "useless range is skipped");
});

await test("accepts the request of the shortcut, which is all text", async () => {
  const phone = storeOn("iPhone");
  const request = (favorite) => ({ op: "add", health: "yes", favorite, meal: { name: "Skyr", kcal: "63", p: "11", f: "0,2", c: "4",
    calories_min: "", calories_max: "", parts: "Skyr 180 g", factor: "1,8", portion: "1", src: "barcode:4001234567890" } });
  const reply = await phone.handle(request("no"));
  equal([reply.next, reply.meal.kcal, reply.meal.f, reply.meal.health, reply.meal.range], ["sync", 113.4, 0.4, true, undefined], "meal");
  equal((await phone.favorites()).length, 0, "no favorite");
  await phone.handle(request("yes"));
  equal((await phone.favorites()).map((x) => x.kcal), [113.4], "favorite");
});

await test("remembers the model for the shortcut", async () => {
  const phone = storeOn("iPhone");
  await phone.saveSettings({ targetDeficit: 300 });
  equal((await phone.handle({ op: "model" })).pro, "ask", "not answered yet");
  equal((await phone.handle({ op: "model", pro: "no" })).pro, "no", "answer no");
  equal((await storeOn("iPad").handle('{"op": "model"}')).pro, "no", "also on the iPad");
  equal((await phone.handle({ op: "model", pro: "yes" })).pro, "yes", "answer yes");
  equal([(await phone.settings()).cloudPro, (await phone.settings()).targetDeficit], [true, 300], "keeps the goals");
});

await test("reads products by barcode", async () => {
  const phone = storeOn("iPhone");
  web = { status: 1, product: { product_name: "Skyr", product_name_de: "Skyr Natur", brands: "Arla, X", serving_quantity: "150",
    nutriments: { "energy-kcal_100g": 63, proteins_100g: 11, fat_100g: 0.2, carbohydrates_100g: 4 } } };
  equal(await phone.product("4001234567890"),
    { name: "Skyr Natur (Arla)", kcal: 63, p: 11, f: 0.2, c: 4, grams: 150, src: "barcode:4001234567890" }, "product");
  web = { product: { product_name: "Saft", nutriments: { energy_100g: 418.4 } } };
  equal([(await phone.product("4001234567890")).kcal, (await phone.product("4001234567890")).grams], [100, 100], "kJ only");
  web = { product: { product_name: "Wasser", nutriments: {} } };
  equal((await phone.handle({ op: "barcode", code: "4001234567890" })).found, "no", "no calories");
  web = { status: 0 };
  equal((await phone.handle({ op: "barcode", code: "4001234567890" })).found, "no", "unknown product");
  equal((await phone.handle({ op: "barcode", code: "https://example.com" })).found, "no", "QR code");
});

await test("offers favorites and recent meals", async () => {
  const phone = storeOn("iPhone");
  equal((await phone.handle({ op: "choices" })).found, "no", "empty");
  await phone.handle({ op: "add", meal: { ...bar, name: "Riegel Nr. 1" }, favorite: true });
  await phone.add(curry);
  await phone.add({ ...curry, kcal: 700 });
  const reply = await phone.handle({ op: "choices" });
  equal(reply.labels.length, 2, "no duplicates");
  equal(reply.labels[0], "★ Riegel Nr  1 · 180 kcal", "favorite without a dot");
  equal(reply.choices[reply.labels[0]].p, 20, "values");
  equal(reply.labels.every((l) => reply.choices[l]), true, "every label has a meal");
});

await test("compares the expenditure with the weight trend", async () => {
  const phone = storeOn("iPhone");
  equal(await phone.ownExpenditure(), { ready: false, weights: 0, span: 0, logged: 0 }, "no data");
  // 0.5 kg less per week with 2000 kcal a day: 2000 + 0.5 / 7 * 7700 = 2550
  const days = [];
  for (let i = 28; i >= 1; i--) days.push({ d: shiftDay("2026-12-18", -i), rest: 2300, active: 500, kcal: 2000, weight: 80 + i / 14 });
  writeHealth("2026-12-18T07:45:00+01:00", days);
  equal(await phone.ownExpenditure(), { ready: true, weights: 28, span: 27, logged: 27, perWeek: -0.5, kcal: 2550, error: 0, watch: 2800 }, "trend");
  writeHealth("2026-12-18T07:45:00+01:00", days.map((d, i) => (i % 2 ? d : { ...d, kcal: undefined })));
  equal((await phone.ownExpenditure()).ready, false, "too many days without meals");
  writeHealth("2026-12-18T07:45:00+01:00", days.slice(-15));
  equal((await phone.ownExpenditure()).ready, false, "only two weeks");
});

await test("logs weights and copies them once", async () => {
  const phone = storeOn("iPhone"), mac = storeOn("Mac");
  writeHealth("2026-12-18T07:45:00+01:00", [{ d: "2026-12-17", rest: 2000, active: 400, kcal: 2100, weight: 82 }]);
  const reply = await phone.handle({ op: "weight", kg: "81,6" });
  equal([reply.ok, reply.next, reply.weight.kg], [true, "sync", 81.6], "logged");
  for (const kg of ["", "abc", 5, 816]) equal((await phone.handle({ op: "weight", kg })).ok, false, `invalid: ${kg}`);
  equal([(await mac.week()).weight, (await mac.overview()).waiting], [81.6, 1], "counts at once on every device");
  equal((await phone.overview()).days.map((d) => [d.d, d.weight]), [["2026-12-17", 82], ["2026-12-18", 81.6]], "chart");
  const pending = await phone.handle({ op: "pending" });
  equal([pending.weights.map((w) => [w.kg, w.local]), pending.count, pending.quick], [[[81.6, "2026-12-18 12:30"]], 0, "yes"], "pending");
  equal((await phone.handle({ op: "synced", id: reply.weight.id })).next, "done", "synced");
  equal((await phone.handle({ op: "pending" })).weights, [], "only once");
  equal((await phone.week()).weight, 81.6, "still the latest until Health is read again");
  // The next sync reads Health, where the weight was deleted meanwhile
  time = "2026-12-19T08:00:00";
  await phone.handle({ op: "health", rest: "2026-12-18=2000", weight: "2026-12-17=82", latestWeight: "82" });
  equal([(await phone.week()).weight, (await phone.overview()).days.map((d) => d.weight)], [82, [82, undefined]], "Health decides");
});

await test("suggests meals that fit", async () => {
  const phone = storeOn("iPhone");
  const known = [{ name: "Pizza", kcal: 900, p: 35 }, { name: "Skyr", kcal: 150, p: 25 }, { name: "Apfel", kcal: 80, p: 0 }, { name: "Torte", kcal: 2000, p: 20 }];
  const names = (budget) => phone.suggest(known, budget).map((x) => [x.name, x.portion]);
  equal(names({ left: 500, proteinLeft: 60 }), [["Skyr", 1], ["Pizza", 0.5], ["Apfel", 1]], "protein first");
  equal(names({ left: 1000, proteinLeft: -5 }), [["Torte", 0.5], ["Pizza", 1], ["Skyr", 1]], "protein goal reached");
  equal([names({ left: -10, proteinLeft: 60 }), names({ left: null, proteinLeft: null })], [[], []], "nothing left or unknown");
});

await test("collects everything for the app", async () => {
  const phone = storeOn("iPhone"), mac = storeOn("Mac");
  const empty = await phone.overview();
  equal([empty.week, empty.meals, empty.budget.left, empty.ideas], [null, [], null, []], "first start");
  writeHealth("2026-12-18T07:45:00+01:00", [{ d: "2026-12-17", rest: 2000, active: 400, kcal: 2100, weight: 80 }, { d: "2026-11-14", rest: 1 }]);
  await phone.add(curry, { health: true });
  const a = await mac.add(bar), b = await mac.add({ ...bar, name: "Skyr", t: "2026-12-17T20:00:00" });
  await phone.markSynced(a.id);
  const state = await phone.overview();
  equal(state.meals.map((m) => [m.name, m.inHealth]), [["Skyr", false], ["Proteinriegel", true], ["Linsencurry mit Reis", true]], "meals");
  equal([state.budget.left, state.budget.proteinLeft, state.weight, state.days.length], [1080, 112, 80, 1], "budget");
  equal(state.ideas.map((x) => x.name), ["Linsencurry mit Reis", "Proteinriegel", "Skyr"], "ideas");
  // A change of the calories removes the range of the estimate
  await phone.update(state.meals[2].id, { kcal: 700, range: null });
  equal((await phone.meals()).map((m) => m.range), [undefined, undefined], "range");
  // The sync can only skip the daily values if every waiting meal is from today
  equal((await phone.handle({ op: "pending" })).quick, "no", "yesterday's meal changes the average");
  await phone.markSynced(b.id);
  equal((await phone.handle({ op: "pending" })).quick, "no", "nothing waiting: started by hand");
  await mac.add(bar);
  equal((await phone.handle({ op: "pending" })).quick, "yes", "today's meal");
  writeHealth("2026-12-17T07:45:00+01:00");
  equal((await phone.handle({ op: "pending" })).quick, "no", "daily values are old");
});

await test("copies entries from iPhone and iPad without duplicates", async () => {
  const phone = storeOn("iPhone"), pad = storeOn("iPad"), mac = storeOn("Mac");
  fm.createDirectory(file(), true);
  fm.writeString(file("sync.json"), JSON.stringify({ ids: ["m_old"] }));
  const names = async (store) => (await store.pending()).map((m) => m.name).sort();
  const own = await pad.add({ ...bar, name: "iPad" });
  const other = await mac.add({ ...bar, name: "Mac" });
  await pad.addWeight(82);
  equal([await names(pad), await names(phone), await names(mac)], [["Mac", "iPad"], ["Mac"], ["Mac", "iPad"]], "fresh entries");
  equal([(await pad.pendingWeights()).length, (await phone.pendingWeights()).length], [1, 0], "fresh weight");
  await pad.markSynced(own.id);
  await phone.markSynced(other.id);
  equal([await names(pad), await names(phone)], [[], []], "marks of both devices count");
  equal(JSON.parse(fm.readString(file("sync.iPad.json"))).ids, [own.id], "own file");
  await pad.add({ ...bar, name: "left behind" });
  time = "2026-12-18T12:45:00";
  equal([await names(phone), (await phone.pendingWeights()).length], [["left behind"], 1], "the iPhone takes over later");
});

await test("the iPhone has the last word on daily values", async () => {
  const phone = storeOn("iPhone"), pad = storeOn("iPad");
  writeHealth("2026-12-17T08:00:00+01:00", [{ d: "2026-12-16", rest: 2000, active: 500 }]);
  equal(await pad.runSync(), true, "new day");
  await pad.handle({ op: "health", rest: "2026-12-16\n2026-12-17=1500\n1900", active: "2026-12-16=600" });
  equal((await pad.healthDays()).days, [{ d: "2026-12-16", rest: 2000, active: 600 }, { d: "2026-12-17", rest: 1900 }], "no lower values");
  equal([await pad.runSync(), await phone.runSync()], [false, true], "the iPhone reads them again");
  await phone.handle({ op: "health", rest: "2026-12-17=1950" });
  equal([await pad.runSync(), await phone.runSync(), (await pad.healthDays()).days.length], [false, false, 1], "done");
});

await test("a favorite button counts a double click only once", async () => {
  const mac = storeOn("Mac");
  const { id } = await mac.saveFavorite(bar);
  equal((await mac.logFavorite(id)).src, `favorite:${id}`, "logged");
  time = "2026-12-18T12:30:04";
  equal(await mac.logFavorite(id), null, "double click");
  time = "2026-12-18T12:30:30";
  equal((await mac.logFavorite(id)).kcal, 180, "again later");
  equal((await mac.meals()).length, 2, "two meals");
  await fails(mac.logFavorite("f_gone"), "unknown favorite");
});

// Answers one request after the other and remembers what it was asked
function fakeAI(...answers) {
  const asked = [];
  return { asked, create: () => ({ isBusy: false, async ask(prompt) {
    asked.push(prompt);
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return answer;
  } }) };
}
const macWith = (store, ai) => createMac({ store, language: "de", createAI: ai.create });

await test("reads the estimate of the AI", async () => {
  const ai = fakeAI('Gern!\n```json\n{"name":"Hummus","calories":420,"calories_min":500,"calories_max":350,"protein":"12,5","fat":30,"carbs":20,"parts":["Hummus 150 g"],"src":"x","factor":9}\n```',
    '{"name":"Hummus","calories":300,"protein":null}', "Das weiß ich nicht.", '{"error":"Kein Essen zu sehen."}', Object.assign(new Error("x"), { code: "limit_reached" }));
  const mac = macWith(storeOn("Mac"), ai);
  equal(await mac.estimate({ text: "Hummus" }), { name: "Hummus", kcal: 420, p: 12.5, f: 30, c: 20, parts: ["Hummus 150 g"], range: [350, 500], src: "ai:claude" }, "code block");
  equal((await mac.correct({ text: "eher 100 g", values: { kcal: 420 } })).kcal, 300, "correction");
  equal(ai.asked[1].includes("eher 100 g") && ai.asked[1].includes("420"), true, "correction and values are sent");
  const texts = [];
  for (let i = 0; i < 3; i++) try { await mac.estimate({ text: "?" }); } catch (e) { texts.push(mac.errorText(e).slice(0, 20)); }
  equal(texts, ["Claude hat keine bra", "Kein Essen zu sehen.", "Dein Claude-Kontinge"], "errors");
});

await test("a number is looked up as a barcode, without AI", async () => {
  const ai = fakeAI(), mac = macWith(storeOn("Mac"), ai);
  web = { product: { product_name: "Skyr", nutriments: { "energy-kcal_100g": 62, proteins_100g: 11 }, serving_quantity: 150 } };
  const found = await mac.estimate({ text: " 4001234567890 " });
  equal([found.name, found.kcal, found.grams, found.src], ["Skyr", 62, 150, "barcode:4001234567890"], "product");
  web = {};
  await fails(mac.estimate({ text: "4001234567890" }), "unknown product");
  equal(ai.asked.length, 0, "AI not used");
});

const reviewDays = Array.from({ length: 7 }, (_, i) => ({ d: `2026-12-${11 + i}`, rest: 1800, active: 500, kcal: i === 4 ? 3300 : 1700, p: i < 5 ? 170 : 90, weight: 80 }));
await test("weekly review with and without AI", async () => {
  writeHealth("2026-12-18T07:00:00+01:00", reviewDays);
  const store = storeOn("Mac");
  const r = await store.review();
  equal([r.deficit, r.proteinGoal, r.proteinDays, r.logged, r.outliers], [371.4, 160, 5, 7, [{ d: "2026-12-15", balance: -1000 }]], "numbers");
  const ai = fakeAI("Drei Sätze.", new Error("offline"));
  const mac = macWith(store, ai);
  equal((await mac.review()).body, "Drei Sätze.", "AI text");
  equal((await mac.review()).body, "Im Schnitt 371 kcal Defizit pro Tag. Proteinziel (160 g) an 5 von 7 Tagen erreicht. Dienstag: 1.000 kcal Überschuss.", "numbers as text");
});
await test("no review without Health data", async () => {
  equal(await macWith(storeOn("Mac"), fakeAI()).review(), null, "nothing");
});

await test("menu bar shows what is left and logs favorites", async () => {
  writeHealth("2026-12-18T07:00:00+01:00", reviewDays);
  const store = storeOn("Mac"), mac = macWith(store, fakeAI());
  const { id } = await store.saveFavorite(bar);
  const menu = await mac.menuBar(`log:${id}`);
  equal(menu.title, "−371 · noch 1.620", "title");
  equal(menu.items[0], "Heute: 180 von 1.800 kcal", "today");
  equal(menu.items.some((x) => x.items?.[0].action === `log:${id}`), true, "favorites");
  equal(String((await mac.menuBar("log:f_gone")).items[0]).startsWith("⚠️"), true, "problem");
});

await test("tools for AI apps", async () => {
  const store = storeOn("Mac");
  await store.add(curry);
  const list = Object.fromEntries(macWith(store, fakeAI()).tools({ inQueue: (job) => job(), changed: async () => {} }).map((x) => [x.name, x.run]));
  const day = await list.list_meals({});
  equal([day.from, day.meals[0].name, day.totals.kcal], ["2026-12-18", "Linsencurry mit Reis", 640], "today");
  await fails(list.list_meals({ from: "gestern" }), "date");
  await fails(list.list_meals({ from: "2026-01-01", to: "2026-12-01" }), "too long");
  await fails(list.add_meal({ name: "x" }), "no calories");
  equal((await list.stats()).today, "2026-12-18", "stats");
  const RealAlert = Alert;
  let answer = -1, shown = "";
  globalThis.Alert = class {
    addAction() {}
    addCancelAction() {}
    async present() { shown = this.message; return answer; }
  };
  try {
    const meal = { name: "Skyr", kcal: 160, protein: 28, time: "2026-12-18T08:00" };
    await list.add_meal(meal);
    equal([shown.includes("160 kcal"), (await store.meals()).length], [true, 1], "declined");
    answer = 0;
    await list.add_meal(meal);
    const saved = (await store.meals()).find((m) => m.name === "Skyr");
    equal([saved.p, saved.c, saved.src, saved.t.slice(0, 16)], [28, 0, "ai:app", "2026-12-18T08:00"], "confirmed");
  } finally {
    globalThis.Alert = RealAlert;
  }
});

fm.remove(base);
console.log(`${passed} passed, ${failed} failed`);
if (failed) throw new Error(`${failed} tests failed`);
Script.complete();
