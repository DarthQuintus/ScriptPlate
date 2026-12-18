// ScriptPlate – tests for ScriptPlate-Store.js
//
// Works in a temporary folder, your real data is not touched.
// On iPhone/iPad: copy this file next to ScriptPlate-Store.js and run it in Scriptable.
// On a Mac with the ScriptX command line, from the repository folder:
//   scriptx run tests/ScriptPlate-Test --root . --no-ui

const { createStore, shiftDay } = importModule("ScriptPlate-Store");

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
  equal(JSON.parse(fm.readString(fm.joinPath(folder, "kcal.json"))),
    { Expenditure: 2400, Active: 410, Intake: 2050, TodayIntake: 640, TodayProtein: 28, TodayFat: 18, TodayCarbs: 86, Weight: 82.1 }, "old widget");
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

await test("stores settings and favorites", async () => {
  const phone = storeOn("iPhone");
  await phone.setup();
  await phone.saveSettings({ targetDeficit: 300 });
  await phone.setup();
  equal((await phone.settings()).targetDeficit, 300, "setup keeps settings");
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

await test("keeps the old widget up to date without a sync", async () => {
  const phone = storeOn("iPhone"), mac = storeOn("Mac");
  const path = fm.joinPath(folder, "kcal.json");
  fm.writeString(path, "{}");
  equal((await phone.handle({ op: "add", meal: curry, health: true })).next, "sync", "first meal of the day");
  equal(fm.readString(path), "{}", "left to the sync");
  writeHealth("2026-12-18T07:45:00+01:00", [{ d: "2026-12-17", rest: 2000, active: 400, kcal: 2100 }]);
  equal((await phone.handle({ op: "add", meal: bar, health: true })).next, "done", "second meal");
  equal(JSON.parse(fm.readString(path)).TodayIntake, 820, "added");
  const last = await mac.handle({ op: "add", meal: bar });
  equal([last.next, JSON.parse(fm.readString(path)).TodayIntake], ["sync", 1000], "meal from the Mac");
  await mac.handle({ op: "delete", id: last.meal.id });
  equal(JSON.parse(fm.readString(path)).TodayIntake, 820, "deleted");
});

fm.remove(base);
console.log(`${passed} passed, ${failed} failed`);
if (failed) throw new Error(`${failed} tests failed`);
Script.complete();
