// App: Today, History and Favorites.
// build.py puts it into ScriptPlate.js as the function showApp().
//
// It has two parts: ui() is the page and runs inside a WebView, everything after
// it runs in Scriptable and reads and writes the files. The page puts its
// requests into a list, which the script collects a few times per second.

// ---------- Texts ----------
const TEXTS = {
  en: {
    locale: "en-US", today: "Today", yesterday: "Yesterday", history: "History", favorites: "Favorites",
    title: "Kcal · 7-day avg", updated: "Updated", deficit: "deficit / day", surplus: "surplus / day",
    expenditure: "Expenditure", intake: "Intake", eaten: "eaten", of: "of", left: "left", over: "over",
    proteinLeft: "protein left", proteinDone: "protein goal reached", carbs: "C",
    noSync: "No Health data yet. Log a meal on your iPhone or iPad, or choose “Sync with Apple Health” in the shortcut.",
    noWeight: "No weight in Apple Health, so there is no protein goal.",
    oldSync: "The balance is not from today. It updates with the first meal you log on the iPhone or iPad.",
    addMeal: "Meal", noMeals: "No meals yet", noMealsHint: "Tap “+ Meal” to log one.", meal: "Meal",
    inHealth: "Health", waiting: "waiting", previousDay: "Previous day", nextDay: "Next day",
    waitingInfo: (n) => `${n} ${n === 1 ? "entry is" : "entries are"} not in Apple Health yet.`,
    waitingPhone: "The iPhone or iPad copies them with the next sync.", sync: "Copy now",
    ideas: "What should I eat?", ideasFit: (kcal, p) => `Fits into ${kcal} kcal${p ? `, ${p} g protein missing` : ""}`,
    ideasNone: "None of your favorites or recent meals fits.", ideasOver: "You have reached your calories for today.",
    ideasUnknown: "What is left for today is not known yet, because there is no Health data.",
    askAI: (ai) => `Ask ${ai}`, asking: "Asking …",
    edit: "Edit meal", name: "Name", time: "Time", parts: "Ingredients, one per line", portion: "Portion",
    save: "Save", cancel: "Cancel", close: "Close", remove: "Delete", removeSure: "Delete this meal?",
    star: "Save as favorite", starred: "Saved as favorite", range: "Estimated range", source: "Source",
    sources: { "ai": "AI estimate", "barcode": "Barcode", "favorite": "Favorite", "again": "Logged again" },
    healthTitle: "Apple Health still has the old values",
    healthText: "Scriptable cannot change them. Open Health, search for Nutrition, and delete or correct energy, protein, fat and carbohydrates of this meal there. The 7-day balance uses the values from Health.",
    openHealth: "Open Health", later: "Later",
    log: "Log", logAgain: "Log again", recent: "Last 7 days", noFavorites: "No favorites yet",
    noFavoritesHint: "Open a meal and tap “Save as favorite”.", removeFavorite: "Remove from favorites",
    logged: "Logged", saved: "Saved", removed: "Deleted",
    days30: "Last 30 days", balance: "Balance per day", tapDay: "Tap a bar for the day", goal: "Goal",
    avgDeficit: "average deficit", avgSurplus: "average surplus", dayDeficit: "deficit", daySurplus: "surplus", noLog: "nothing logged",
    logWeight: "Log weight", weightHint: "Weight in kg, for example 81.6", weightBad: "Please enter a weight between 20 and 400 kg.",
    weight: "Weight", perWeek: "kg / week", fewWeights: "Weigh yourself more often to see a trend. Apple Health has fewer than two weights in the last 30 days.",
    protein: "Protein", proteinAvg: (n) => `average of ${n} logged days`,
    own: "Your expenditure", ownFromWeight: "from your weight trend", ownWatch: "Apple Watch",
    ownHigh: (p) => `The watch estimates about ${p} % too much.`, ownLow: (p) => `The watch estimates about ${p} % too little.`,
    ownSame: "The watch matches your weight trend.",
    ownUnsure: "The difference is within the uncertainty of the calculation.",
    ownWait: (o) => `Compares what you eat with how your weight changes. Needs 8 weights over at least 3 weeks and meals on most days. So far: ${o.weights} ${o.weights === 1 ? "weight" : "weights"} over ${o.span} days, meals on ${o.logged} of them.`,
    csv: "Export CSV", csvHint: "All meals and daily values in one file.",
    syncing: "Copying to Apple Health …", syncBusy: "The last sync may still be running. Try again in a minute.",
    shortcutError: (e) => `Shortcut ScriptPlate: ${e}`, early: "You came back before the shortcut was done.",
    noAnswer: (ai) => `${ai} gave no answer.`, retry: "Try again",
    newMeal: "Log a meal", food: "What did you eat?", foodHint: "Description or barcode number", choosePhoto: "Choose photo",
    photoHint: "You can also drag photos here or paste them with ⌘V.", removePhoto: "Remove photo", photoBad: "This photo cannot be read.",
    estimate: "Estimate with Claude", estimating: "Claude is estimating …", byHand: "Enter values yourself", foodMissing: "Describe the meal or add a photo.",
    check: "Is this right?", fix: "Correction", fixHint: "The hummus was more like 100 g", fixDo: "Estimate again", amount: "Amount in g",
    kcalBad: "Please enter the calories.",
    settings: "Goals", planDeficit: "Deficit", planSurplus: "Surplus", perDay: "kcal per day (0 = keep your weight)",
    proteinGoal: "Protein goal in g per kg body weight", targetWeight: "Target weight in kg (optional)",
    targetHint: "With a target weight, the protein goal and the ratings use it instead of your current weight.",
    current: (kg) => `Currently ${kg} kg`, result: "Per day", noResult: "Shown as soon as there is Health data.",
    planBad: "Please enter 0 to 2000 kcal per day.", proteinBad: "Please enter 0.5 to 4 g protein per kg.",
  },
  de: {
    locale: "de-DE", today: "Heute", yesterday: "Gestern", history: "Verlauf", favorites: "Favoriten",
    title: "Kcal · Ø 7 Tage", updated: "Stand", deficit: "Defizit / Tag", surplus: "Überschuss / Tag",
    expenditure: "Verbrauch", intake: "Aufnahme", eaten: "gegessen", of: "von", left: "übrig", over: "zu viel",
    proteinLeft: "Protein fehlen", proteinDone: "Proteinziel erreicht", carbs: "KH",
    noSync: "Noch keine Health-Daten. Trage am iPhone oder iPad eine Mahlzeit ein oder wähle im Kurzbefehl „Sync with Apple Health“.",
    noWeight: "In Apple Health steht kein Gewicht, deshalb gibt es kein Proteinziel.",
    oldSync: "Die Bilanz ist nicht von heute. Sie wird mit der ersten Mahlzeit am iPhone oder iPad aktualisiert.",
    addMeal: "Mahlzeit", noMeals: "Noch keine Mahlzeiten", noMealsHint: "Tippe auf „+ Mahlzeit“, um eine einzutragen.", meal: "Mahlzeit",
    inHealth: "Health", waiting: "wartet", previousDay: "Vorheriger Tag", nextDay: "Nächster Tag",
    waitingInfo: (n) => (n === 1 ? "1 Eintrag steht noch nicht in Apple Health." : `${n} Einträge stehen noch nicht in Apple Health.`),
    waitingPhone: "Das iPhone oder iPad überträgt sie beim nächsten Abgleich.", sync: "Jetzt übertragen",
    ideas: "Was soll ich noch essen?", ideasFit: (kcal, p) => `Passt in ${kcal} kcal${p ? `, ${p} g Protein fehlen` : ""}`,
    ideasNone: "Keiner deiner Favoriten und keine der letzten Mahlzeiten passt.", ideasOver: "Du hast deine Kalorien für heute erreicht.",
    ideasUnknown: "Ohne Health-Daten ist noch nicht bekannt, was heute übrig ist.",
    askAI: (ai) => `${ai} fragen`, asking: "Frage läuft …",
    edit: "Mahlzeit bearbeiten", name: "Name", time: "Zeit", parts: "Bestandteile, einer pro Zeile", portion: "Portion",
    save: "Speichern", cancel: "Abbrechen", close: "Schließen", remove: "Löschen", removeSure: "Diese Mahlzeit löschen?",
    star: "Als Favorit merken", starred: "Als Favorit gemerkt", range: "Geschätzte Spanne", source: "Quelle",
    sources: { "ai": "KI-Schätzung", "barcode": "Barcode", "favorite": "Favorit", "again": "Nochmal eingetragen" },
    healthTitle: "In Apple Health stehen noch die alten Werte",
    healthText: "Scriptable kann sie nicht ändern. Öffne Health, suche nach Ernährung und lösche oder korrigiere dort Energie, Protein, Fett und Kohlenhydrate dieser Mahlzeit. Die 7-Tage-Bilanz rechnet mit den Werten aus Health.",
    openHealth: "Health öffnen", later: "Später",
    log: "Eintragen", logAgain: "Nochmal eintragen", recent: "Letzte 7 Tage", noFavorites: "Noch keine Favoriten",
    noFavoritesHint: "Öffne eine Mahlzeit und tippe auf „Als Favorit merken“.", removeFavorite: "Aus Favoriten entfernen",
    logged: "Eingetragen", saved: "Gespeichert", removed: "Gelöscht",
    days30: "Letzte 30 Tage", balance: "Bilanz pro Tag", tapDay: "Balken antippen für den Tag", goal: "Ziel",
    avgDeficit: "Defizit im Schnitt", avgSurplus: "Überschuss im Schnitt", dayDeficit: "Defizit", daySurplus: "Überschuss", noLog: "nichts eingetragen",
    logWeight: "Gewicht eintragen", weightHint: "Gewicht in kg, zum Beispiel 81,6", weightBad: "Bitte gib ein Gewicht zwischen 20 und 400 kg ein.",
    weight: "Gewicht", perWeek: "kg / Woche", fewWeights: "Wiege dich öfter, um einen Trend zu sehen. In Apple Health stehen für die letzten 30 Tage weniger als zwei Werte.",
    protein: "Protein", proteinAvg: (n) => `Schnitt aus ${n} eingetragenen Tagen`,
    own: "Dein Verbrauch", ownFromWeight: "aus deinem Gewichtstrend", ownWatch: "Apple Watch",
    ownHigh: (p) => `Die Watch schätzt etwa ${p} % zu hoch.`, ownLow: (p) => `Die Watch schätzt etwa ${p} % zu niedrig.`,
    ownSame: "Die Watch passt zu deinem Gewichtstrend.",
    ownUnsure: "Der Unterschied liegt im Rahmen der Rechenungenauigkeit.",
    ownWait: (o) => `Vergleicht, was du isst, mit der Entwicklung deines Gewichts. Nötig sind 8 Gewichtswerte über mindestens 3 Wochen und Mahlzeiten an den meisten Tagen. Bisher: ${o.weights} ${o.weights === 1 ? "Wert" : "Werte"} über ${o.span} Tage, Mahlzeiten an ${o.logged} davon.`,
    csv: "CSV exportieren", csvHint: "Alle Mahlzeiten und Tageswerte in einer Datei.",
    syncing: "Wird nach Apple Health übertragen …", syncBusy: "Der letzte Abgleich läuft vielleicht noch. Versuch es in einer Minute noch einmal.",
    shortcutError: (e) => `Kurzbefehl ScriptPlate: ${e}`, early: "Du bist zurückgekehrt, bevor der Kurzbefehl fertig war.",
    noAnswer: (ai) => `${ai} hat nichts geantwortet.`, retry: "Nochmal versuchen",
    newMeal: "Mahlzeit eintragen", food: "Was hast du gegessen?", foodHint: "Beschreibung oder Barcode-Nummer", choosePhoto: "Foto auswählen",
    photoHint: "Du kannst Fotos auch hierher ziehen oder mit ⌘V einfügen.", removePhoto: "Foto entfernen", photoBad: "Dieses Foto lässt sich nicht lesen.",
    estimate: "Mit Claude schätzen", estimating: "Claude schätzt …", byHand: "Werte selbst eingeben", foodMissing: "Beschreibe die Mahlzeit oder füge ein Foto hinzu.",
    check: "Stimmt das so?", fix: "Korrektur", fixHint: "Der Hummus war eher 100 g", fixDo: "Neu schätzen", amount: "Menge in g",
    kcalBad: "Bitte gib die Kalorien ein.",
    settings: "Ziele", planDeficit: "Defizit", planSurplus: "Überschuss", perDay: "kcal pro Tag (0 = Gewicht halten)",
    proteinGoal: "Proteinziel in g pro kg Körpergewicht", targetWeight: "Zielgewicht in kg (optional)",
    targetHint: "Mit einem Zielgewicht rechnen Proteinziel und Bewertungen damit statt mit deinem aktuellen Gewicht.",
    current: (kg) => `Aktuell ${kg} kg`, result: "Pro Tag", noResult: "Erscheint, sobald es Health-Daten gibt.",
    planBad: "Bitte gib 0 bis 2000 kcal pro Tag ein.", proteinBad: "Bitte gib 0,5 bis 4 g Protein pro kg ein.",
  },
};
const T = TEXTS[language];

// ---------- Page ----------
const CSS = `
:root{color-scheme:light dark;--bg:#f2f2f7;--card:#fff;--card2:#e5e5ea;--ink:#1c1c1e;--sub:#636368;--line:#d1d1d6;
--green:#1e9e46;--greenText:#16803a;--orange:#d97700;--orangeText:#a85a00;--red:#d70015;--onGreen:#fff;--fill:#16803a;
--round:ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif}
@media(prefers-color-scheme:dark){:root{--bg:#000;--card:#1c1c1e;--card2:#3a3a3c;--ink:#fff;--sub:#a1a1a6;--line:#38383a;
--green:#30d158;--greenText:#30d158;--orange:#ff9f0a;--orangeText:#ff9f0a;--red:#ff6961;--onGreen:#000;--fill:#30d158}}
*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.4 system-ui,-apple-system,sans-serif;-webkit-text-size-adjust:100%;overflow-x:hidden}
button,input,textarea{font:inherit;color:inherit}
button{border:0;background:none;padding:0;cursor:pointer;text-align:inherit;touch-action:manipulation}
button:disabled{opacity:.45}
:focus-visible{outline:2px solid var(--green);outline-offset:2px}
main{max-width:640px;margin:0 auto;padding:calc(env(safe-area-inset-top) + 12px) max(16px,env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 96px) max(16px,env(safe-area-inset-left))}
h2{font:700 18px/1.2 var(--round);margin:0}
p{margin:0}
.sub{color:var(--sub);font-size:13px}
.card{background:var(--card);border-radius:22px;padding:16px;margin-bottom:12px}
.row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.num{font-family:var(--round);font-weight:700}
.tabs{display:flex;background:var(--card);border-radius:14px;padding:3px;margin-bottom:12px}
.top{display:flex;gap:8px;margin-bottom:12px}
.top .tabs{flex:1;margin:0}
.gear{width:46px;border-radius:14px;background:var(--card);color:var(--sub);flex:none;display:grid;place-items:center}
.gear svg{width:22px;height:22px}
.tabs button{flex:1;text-align:center;min-height:40px;border-radius:11px;color:var(--sub);font-size:15px}
.tabs [aria-selected=true]{background:var(--card2);color:var(--ink);font-weight:600}
.hero{display:flex;gap:20px;align-items:flex-end;justify-content:space-between;margin:10px 0 14px}
.hero .big{display:block;white-space:nowrap;font:800 48px/1 var(--round)}
.hero .sub{white-space:nowrap}
.facts{display:grid;grid-template-columns:auto auto;gap:2px 14px;font-size:14px;color:var(--sub)}
.facts b{color:var(--ink);text-align:right;font-family:var(--round);font-variant-numeric:tabular-nums}
.good{color:var(--greenText)}.bad{color:var(--orangeText)}
.bar{height:10px;border-radius:9px;background:var(--card2);overflow:hidden;margin:6px 0}
.bar i{display:block;height:100%;border-radius:9px;background:var(--green)}
.bar i.over{background:var(--orange)}
.macros{display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;gap:12px;margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}
.macros b{font:700 19px/1.2 var(--round)}
.scale{position:relative;height:5px;width:72px;border-radius:5px;margin-top:8px}
.scale i{position:absolute;top:-3px;width:4px;height:11px;margin-left:-2px;border-radius:2px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.6)}
.wide{width:100%}
.note{font-size:14px;color:var(--sub);background:var(--card);border-radius:16px;padding:12px 16px;margin-bottom:12px}
.day{margin:20px 0 10px}
.day button{width:44px;height:44px;text-align:center;border-radius:50%;background:var(--card);font-size:20px;flex:none}
.day div{text-align:center}
.swipe{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;border-radius:18px;margin-bottom:8px;scrollbar-width:none;overscroll-behavior-x:contain}
.swipe::-webkit-scrollbar{display:none}
.swipe>*{scroll-snap-align:start;flex:none}
.swipe .del{width:96px;margin-left:8px;border-radius:18px;background:#d70015;color:#fff;text-align:center;font-weight:600;font-size:15px}
.meal{width:100%;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:3px 12px;align-items:center;background:var(--card);border-radius:18px;padding:12px 14px}
.meal .n{font-weight:600;line-height:1.25;overflow-wrap:anywhere}
.meal .k{text-align:right;font-size:18px}
.meal .k small{font:400 12px system-ui;color:var(--sub);margin-left:4px}
.meal .k .wideRange{color:var(--orangeText)}
.meal .m{grid-column:2/4;display:flex;gap:12px;font-size:13px;color:var(--sub)}
.meal .dot{margin-left:auto}
.dot::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--orange);margin-right:5px}
.dot.ok::before{background:var(--green)}
.fav{display:flex;gap:8px;margin-bottom:8px}
.fav .meal{flex:1;grid-template-columns:minmax(0,1fr) auto}
.fav .meal .m{grid-column:1/3}
.plus{width:56px;border-radius:18px;background:var(--card);color:var(--greenText);font-size:28px;text-align:center;flex:none}
.btn{display:block;width:100%;min-height:48px;border-radius:16px;text-align:center;font:600 16px var(--round);background:var(--card2);padding:10px 14px}
.btn.row{display:flex}
.btn.main{background:var(--fill);color:var(--onGreen)}
.btn.red{color:var(--red)}
.btn+.btn,.btns{margin-top:10px}
.small{width:auto;color:var(--ink);min-height:40px;font-size:15px;flex:none}
.empty{text-align:center;padding:28px 16px}
.add{position:fixed;left:0;right:0;bottom:0;padding:24px 16px calc(env(safe-area-inset-bottom) + 14px);background:linear-gradient(transparent,var(--bg) 45%);pointer-events:none;z-index:2}
.add button{max-width:608px;margin:0 auto;pointer-events:auto;min-height:54px;font-size:18px}
h3{font:600 15px var(--round);color:var(--sub);margin:20px 4px 8px}
dialog{border:0;padding:0;background:var(--card);color:var(--ink);width:100%;max-width:560px;max-height:90vh;margin:auto auto 0;border-radius:26px 26px 0 0;overflow-y:auto;overscroll-behavior:contain}
dialog::backdrop{background:rgba(0,0,0,.5)}
@media(min-width:620px){dialog{margin:auto;border-radius:26px}}
.sheet{padding:20px 18px calc(env(safe-area-inset-bottom) + 20px)}
.sheet h2{font-size:21px;margin-bottom:14px;overflow-wrap:anywhere}
label{display:block;font-size:13px;color:var(--sub);margin-bottom:12px}
input,textarea{display:block;width:100%;margin-top:4px;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:10px 12px;font-size:16px;color:var(--ink);min-height:44px;-webkit-appearance:none;appearance:none}
textarea{resize:vertical}
.four{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.four input{padding:10px 6px;text-align:center;font-family:var(--round);font-weight:600}
.seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px;margin:4px 0 14px}
.seg button{min-height:44px;border-radius:12px;background:var(--bg);border:1px solid var(--line);text-align:center;font:600 16px var(--round)}
.seg [aria-pressed=true]{background:var(--fill);color:var(--onGreen);border-color:transparent}
.photos{display:flex;gap:8px;flex-wrap:wrap}
.photos button{width:76px;height:76px;border-radius:12px;background:center/cover var(--card2);color:#fff;text-align:right;padding:4px 8px;font-size:18px;line-height:1;align-self:flex-start;text-shadow:0 0 4px #000,0 0 2px #000}
.answer{white-space:pre-line;background:var(--bg);border-radius:14px;padding:12px 14px;margin-top:12px;overflow-wrap:anywhere}
#toast{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 92px);transform:translateX(-50%);background:var(--ink);color:var(--bg);border-radius:14px;padding:10px 16px;font-size:15px;max-width:calc(100vw - 32px);width:max-content;z-index:5}
svg{display:block;width:100%;height:auto;overflow:visible}
svg text{font:11px system-ui;fill:var(--sub)}
.read{min-height:48px;margin:8px 0}
.read b{font:700 22px/1.2 var(--round)}
.key{display:flex;gap:16px;margin-top:8px;font-size:13px;color:var(--sub)}
.key i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
`;

// Runs inside the WebView, not in Scriptable. Only the four parameters are passed in.
/* global document, createImageBitmap */
function ui(START, T, SCALES, MAC) {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const num = (n) => (n == null ? "–" : Math.round(n).toLocaleString(T.locale));
  const dec = (n, digits = 1) => n.toLocaleString(T.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const plain = (n) => String(Math.round((n || 0) * 10) / 10).replace(".", T.locale === "de-DE" ? "," : ".");  // for input fields
  const parse = (text) => { const n = parseFloat(String(text).replace(",", ".")); return Number.isFinite(n) && n >= 0 ? n : null; };
  const noon = (day) => new Date(`${day}T12:00:00`);
  const shift = (day, n) => { const d = noon(day); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const dateText = (day, options = { weekday: "short", day: "numeric", month: "short" }) => noon(day).toLocaleDateString(T.locale, options);
  const total = (list, key) => list.reduce((sum, x) => sum + (x[key] || 0), 0);
  const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  const PORTIONS = [[0.5, "× ½"], [1, "× 1"], [1.5, "× 1½"], [2, "× 2"]];

  let S = START, tab = "today", day = null, selected = null, busy = false, error = null;
  const outbox = [];
  const send = (type, data = {}) => outbox.push({ type, ...data });
  // Logs a meal or starts a shortcut: a second tap must not do it again
  function once(type, data) {
    if (busy) return;
    busy = true;
    send(type, data);
    render();
  }

  // ----- Rating of protein and fat in g per kg, -----
  function scale(perKg, { min, max, levels }, wide) {
    const at = (v) => Math.min(Math.max((v - min) / (max - min), 0), 1) * 100;
    let low = min;
    const stops = levels.map(([limit, color]) => {
      const middle = (low + Math.min(limit, max)) / 2;
      low = limit;
      return `${SCALES.colors[color]} ${at(middle).toFixed(1)}%`;
    });
    return `<div class="scale ${wide ? "wide" : ""}" style="background:linear-gradient(90deg,${stops})"><i style="left:${at(perKg).toFixed(1)}%"></i></div>`;
  }

  // ----- Today -----
  function balanceCard() {
    const w = S.week, b = S.budget, now = S.meals.filter((m) => m.t.slice(0, 10) === S.today);
    const kcal = total(now, "kcal");
    if (!w) return `<div class="card"><h2>${num(kcal)} kcal ${T.eaten}</h2><p class="sub" style="margin-top:8px">${T.noSync}</p></div>`;
    const stamp = new Date(w.updated), old = w.updated.slice(0, 10) !== S.today;
    const macro = (label, key) => {
      const perKg = w[key] != null && S.weight && SCALES[key] ? w[key] / S.weight : null;
      return `<div><span class="sub">${label}</span> <b>${num(w[key])} g</b>${perKg == null ? "" : `<div class="sub">${dec(perKg)} g/kg</div>${scale(perKg, SCALES[key])}`}</div>`;
    };
    const used = b.goal > 0 ? Math.min(kcal / b.goal, 1) * 100 : 100;
    return `<div class="card">
      <div class="row"><h2>${T.title}</h2><span class="sub ${old ? "bad" : ""}">${T.updated} ${stamp.toLocaleString(T.locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</span></div>
      <div class="hero"><div><b class="big ${w.deficit >= 0 ? "good" : "bad"}">${w.deficit == null ? "–" : num(Math.abs(w.deficit))}</b><span class="sub">kcal · ${w.deficit == null || w.deficit >= 0 ? T.deficit : T.surplus}</span></div>
        <div class="facts"><span>${T.expenditure}</span><b>${num(w.expenditure)}</b><span>${T.intake}</span><b>${num(w.kcal)}</b></div></div>
      ${b.goal == null ? `<p>${num(kcal)} kcal ${T.eaten}</p>` : `
      <div class="row"><span>${T.today} <b class="num">${num(kcal)}</b> <span class="sub">${T.of} ${num(b.goal)}</span></span>
        <span class="${b.left < 0 ? "bad" : ""}"><b class="num">${num(Math.abs(b.left))}</b> kcal ${b.left < 0 ? T.over : T.left}</span></div>
      <div class="bar"><i class="${b.left < 0 ? "over" : ""}" style="width:${used}%"></i></div>`}
      <p class="sub">${b.proteinLeft == null ? T.noWeight : b.proteinLeft > 0 ? `${num(b.proteinLeft)} g ${T.proteinLeft}` : `✓ ${T.proteinDone}`}</p>
      <div class="macros">${macro("P", "p")}${macro("F", "f")}${macro(T.carbs, "c")}</div>
      <button class="btn" data-do="ideas" style="margin-top:16px">${T.ideas}</button>
    </div>${old ? `<p class="note">${T.oldSync}</p>` : ""}`;
  }
  function kcalCell(m) {
    const spread = m.range ? (m.range[1] - m.range[0]) / 2 : 0;
    const wide = spread > m.kcal * 0.2;
    return `<span class="k num">${num(m.kcal)}${spread >= 1 ? `<small class="${wide ? "wideRange" : ""}">±${num(spread)}</small>` : ""}</span>`;
  }
  const macroCells = (m) => `<span>P ${num(m.p)}</span><span>F ${num(m.f)}</span><span>${T.carbs} ${num(m.c)}</span>`;
  const nameOf = (m) => esc(m.name || T.meal);
  function todayView() {
    const shown = day || S.today, list = S.meals.filter((m) => m.t.slice(0, 10) === shown);
    const label = shown === S.today ? T.today : shown === shift(S.today, -1) ? T.yesterday : dateText(shown);
    const waiting = S.waiting, canCopy = !MAC;
    return `${balanceCard()}
      ${waiting ? `<div class="note row"><span>${T.waitingInfo(waiting)}${canCopy ? "" : ` ${T.waitingPhone}`}</span>${canCopy ? `<button class="btn small" data-do="sync">${T.sync}</button>` : ""}</div>` : ""}
      <div class="row day"><button data-do="day" data-n="-1" aria-label="${T.previousDay}" ${shown <= S.from ? "disabled" : ""}>‹</button>
        <div><h2>${label}</h2><span class="sub">${num(total(list, "kcal"))} kcal · P ${num(total(list, "p"))} · F ${num(total(list, "f"))} · ${T.carbs} ${num(total(list, "c"))}</span></div>
        <button data-do="day" data-n="1" aria-label="${T.nextDay}" ${shown >= S.today ? "disabled" : ""}>›</button></div>
      ${list.length ? list.map((m) => `<div class="swipe"><button class="meal" data-do="edit" data-id="${esc(m.id)}">
          <span class="sub num">${esc(m.t.slice(11, 16))}</span><span class="n">${nameOf(m)}</span>${kcalCell(m)}
          <span class="m">${macroCells(m)}<span class="dot ${m.inHealth ? "ok" : ""}">${m.inHealth ? T.inHealth : T.waiting}</span></span></button>
          <button class="del" data-do="remove" data-id="${esc(m.id)}">${T.remove}</button></div>`).join("")
        : `<div class="card empty"><b>${T.noMeals}</b><p class="sub">${shown === S.today ? T.noMealsHint : ""}</p></div>`}`;
  }

  // ----- Favorites -----
  function favoritesView() {
    const item = (x, i) => `<div class="fav"><button class="meal" data-do="portion" data-i="${i}"><span class="n">${nameOf(x)}</span>${kcalCell(x)}<span class="m">${macroCells(x)}</span></button>
      <button class="plus" data-do="log" data-i="${i}" aria-label="${T.log}: ${nameOf(x)}" ${busy ? "disabled" : ""}>+</button></div>`;
    const all = S.known.map((x, i) => [x, i]);
    const stars = all.filter(([x]) => x.favorite), recent = all.filter(([x]) => !x.favorite);
    return (stars.length ? stars.map((x) => item(...x)).join("") : `<div class="card empty"><b>${T.noFavorites}</b><p class="sub">${T.noFavoritesHint}</p></div>`) +
      (recent.length ? `<h3>${T.recent}</h3>${recent.map((x) => item(...x)).join("")}` : "");
  }

  // ----- History -----
  const W = 340, SLOT = W / 30;
  const deficitOf = (d) => (d && d.rest != null && d.kcal != null ? d.rest + (d.active || 0) - d.kcal : null);
  // Round numbers for the axis, about four lines
  function ticks(low, high) {
    const rough = (high - low) / 4.5 || 1, power = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map((x) => x * power).find((x) => x >= rough), list = [];
    for (let v = Math.ceil(low / step - 1e-9) * step; v <= high + step * 1e-6; v += step) list.push(Math.round(v * 100) / 100 + 0);
    return list;
  }
  const xLabels = (y, lastDay) => [0, 10, 20, 29].map((i) =>
    `<text x="${(i + 0.5) * SLOT}" y="${y}" text-anchor="${i ? (i === 29 ? "end" : "middle") : "start"}">${esc(dateText(shift(lastDay, i - 29), { day: "numeric", month: "numeric" }))}</text>`).join("");

  function balanceChart() {
    const byDay = Object.fromEntries(S.days.map((d) => [d.d, d]));
    const slots = Array.from({ length: 30 }, (_, i) => { const d = shift(S.today, i - 30); return { d, data: byDay[d], value: deficitOf(byDay[d]) }; });
    const values = slots.map((s) => s.value).filter((v) => v != null);
    const average = mean(values);
    const picked = slots.find((s) => s.d === selected);
    const line = picked
      ? picked.value == null ? `<b>–</b><div class="sub">${dateText(picked.d)} · ${T.noLog}</div>`
        : `<b>${num(Math.abs(picked.value))} kcal ${picked.value >= 0 ? T.dayDeficit : T.daySurplus}</b><div class="sub">${dateText(picked.d)} · ${T.intake} ${num(picked.data.kcal)} · ${T.expenditure} ${num(picked.data.rest + (picked.data.active || 0))}</div>`
      : average == null ? `<b>–</b>` : `<b>${num(Math.abs(average))} kcal ${average >= 0 ? T.avgDeficit : T.avgSurplus}</b><div class="sub">${T.tapDay}</div>`;
    const high = Math.max(...values, S.targetDeficit || 0, 100), low = Math.min(...values, S.targetDeficit || 0, 0);
    const H = 150, y = (v) => 6 + ((high - v) / (high - low)) * (H - 12);
    const bars = slots.map(({ d, value }, i) => {
      const x = i * SLOT + 2, w = SLOT - 4, hit = `<rect x="${i * SLOT}" y="0" width="${SLOT}" height="${H}" fill="transparent" data-do="pick" data-d="${d}"/>`;
      if (value == null) return hit;
      const h = Math.max(Math.abs(y(value) - y(0)), 1), r = Math.min(3, h), s = value >= 0 ? -1 : 1;
      return `<path d="M${x} ${y(0)}v${s * (h - r)}q0 ${s * r} ${r} ${s * r}h${w - 2 * r}q${r} 0 ${r} ${-s * r}v${-s * (h - r)}z"
        fill="var(--${value >= 0 ? "green" : "orange"})" opacity="${selected && selected !== d ? 0.4 : 1}"/>${hit}`;
    }).join("");
    const grid = ticks(low, high).map((v) => `<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${W + 34}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join("");
    const goal = S.targetDeficit ? `<line x1="0" x2="${W}" y1="${y(S.targetDeficit)}" y2="${y(S.targetDeficit)}" stroke="var(--sub)" stroke-width="1.5" stroke-dasharray="6 4" pointer-events="none"/>` : "";
    return `<div class="card"><div class="row"><h2>${T.balance}</h2><span class="sub">${T.days30}</span></div><div class="read" aria-live="polite">${line}</div>
      <svg viewBox="0 0 ${W + 36} ${H + 18}" role="img" aria-label="${T.balance}">${grid}${bars}${goal}${xLabels(H + 14, shift(S.today, -1))}</svg>
      <div class="key"><span><i style="background:var(--green)"></i>${T.dayDeficit} ↑</span><span><i style="background:var(--orange)"></i>${T.daySurplus} ↓</span>${S.targetDeficit ? `<span>┄ ${T.goal} ${num(S.targetDeficit)}</span>` : ""}</div></div>`;
  }
  function weightCard() {
    const points = S.days.filter((d) => d.weight != null).map((d) => ({ i: 29 - Math.round((noon(S.today) - noon(d.d)) / 864e5), v: d.weight })).filter((p) => p.i >= 0);
    const button = `<button class="btn" data-do="weigh" style="margin-top:14px">${T.logWeight}</button>`;
    if (points.length < 2) {
      return `<div class="card"><h2>${T.weight}</h2>${S.latestWeight == null ? "" : `<div class="read" style="min-height:0"><b>${dec(S.latestWeight)} kg</b></div>`}<p class="sub" style="margin-top:8px">${T.fewWeights}</p>${button}</div>`;
    }
    const H = 110, values = points.map((p) => p.v), middle = (Math.max(...values) + Math.min(...values)) / 2;
    const half = Math.max((Math.max(...values) - Math.min(...values)) * 0.6, 0.5), low = middle - half, high = middle + half;
    const x = (p) => (p.i + 0.5) * SLOT, y = (v) => ((high - v) / (high - low)) * H, last = points[points.length - 1];
    const rate = S.own.perWeek;
    return `<div class="card"><div class="row"><h2>${T.weight}</h2><span class="sub">${T.days30}</span></div>
      <div class="read"><b>${dec(last.v)} kg</b><div class="sub">${rate == null || S.own.span < 7 ? "" : `${rate > 0 ? "+" : rate < 0 ? "−" : ""}${dec(Math.abs(rate), 2)} ${T.perWeek}`}</div></div>
      <svg viewBox="0 0 ${W + 36} ${H + 18}" role="img" aria-label="${T.weight}">
      ${ticks(low, high).map((v) => `<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${W + 34}" y="${y(v) + 4}" text-anchor="end">${dec(v)}</text>`).join("")}
      <polyline points="${points.map((p) => `${x(p).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")}" fill="none" stroke="var(--green)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${x(last)}" cy="${y(last.v)}" r="4.5" fill="var(--green)" stroke="var(--card)" stroke-width="2"/>${xLabels(H + 14, S.today)}</svg>${button}</div>`;
  }
  function proteinCard() {
    const values = S.days.map((d) => d.p).filter((v) => v != null), average = mean(values);
    if (average == null || !S.weight) return "";
    return `<div class="card"><h2>${T.protein}</h2><div class="read"><b>${dec(average / S.weight)} g/kg</b><div class="sub">${num(average)} g · ${T.proteinAvg(values.length)}</div></div>${scale(average / S.weight, SCALES.p, true)}</div>`;
  }
  function ownCard() {
    const o = S.own;
    if (!o.ready) return `<div class="card"><h2>${T.own}</h2><p class="sub" style="margin-top:8px">${T.ownWait(o)}</p></div>`;
    const round = (n) => num(Math.round(n / 10) * 10);
    const off = o.watch == null ? null : Math.round((o.watch / o.kcal - 1) * 100);
    const verdict = off == null ? "" : Math.abs(off) < 2 ? T.ownSame : Math.abs(o.watch - o.kcal) <= o.error ? T.ownUnsure : off > 0 ? T.ownHigh(off) : T.ownLow(-off);
    return `<div class="card"><h2>${T.own}</h2><div class="read"><b>${round(o.kcal)} kcal</b> <span class="sub">± ${round(o.error)}</span><div class="sub">${T.ownFromWeight}</div></div>
      ${o.watch == null ? "" : `<div class="row"><span>${T.ownWatch}</span><b class="num">${round(o.watch)} kcal</b></div><p class="sub" style="margin-top:6px">${verdict}</p>`}</div>`;
  }
  function historyView() {
    return `${balanceChart()}${weightCard()}${proteinCard()}${ownCard()}
      <div class="card"><button class="btn" data-do="csv">${T.csv}</button><p class="sub" style="margin-top:8px;text-align:center">${T.csvHint}</p></div>`;
  }

  // ----- Sheets -----
  const sheet = $("sheet");
  let draft = null;              // meal in the open sheet
  function open(html) {
    sheet.innerHTML = `<div class="sheet">${html}</div>`;
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
  }
  const close = () => { draft = null; if (sheet.open) sheet.close(); };
  const portionButtons = () => `<div class="sub">${T.portion}</div><div class="seg">${PORTIONS.map(([f, label]) => `<button data-do="factor" data-f="${f}" aria-pressed="${draft.factor === f}">${label}</button>`).join("")}</div>`;
  const FIELDS = ["kcal", "p", "f", "c"];
  const round1 = (n) => Math.round(n * 10) / 10;
  const fieldInputs = (m, factor = 1) => `<div class="four">${FIELDS.map((k) => `<label>${{ kcal: "kcal", p: "P (g)", f: "F (g)", c: `${T.carbs} (g)` }[k]}<input id="${k}" inputmode="decimal" autocomplete="off" value="${plain((m[k] || 0) * factor)}"></label>`).join("")}</div>
      <p class="sub" id="range" style="margin-bottom:12px"></p>`;
  const timeAndParts = (time, parts) => `<label>${T.time}<input id="time" type="datetime-local" value="${esc(time)}" max="${S.today}T23:59"></label>
      <label>${T.parts}<textarea id="parts" rows="${Math.min(Math.max(parts.length, 2), 8)}">${esc(parts.join("\n"))}</textarea></label>`;
  const readParts = () => $("parts").value.split("\n").map((x) => x.trim()).filter(Boolean);
  const isFavorite = (name) => S.known.some((x) => x.favorite && x.name === name);

  function editSheet(id) {
    const m = S.meals.find((x) => x.id === id);
    if (!m) return;
    draft = { meal: m, factor: 1, base: Object.fromEntries(FIELDS.map((k) => [k, m[k] || 0])), range: m.range || null, touched: false };
    const source = T.sources[String(m.src || "").split(":")[0]];
    open(`<h2>${T.edit}</h2>
      <label>${T.name}<input id="name" value="${esc(m.name)}" autocomplete="off"></label>
      ${portionButtons()}
      ${fieldInputs(m)}
      ${timeAndParts(m.t.slice(0, 16), m.parts || [])}
      ${source ? `<p class="sub" style="margin-bottom:12px">${T.source}: ${source}</p>` : ""}
      <button class="btn main" data-do="save">${T.save}</button>
      <button class="btn" data-do="star" ${isFavorite(m.name) ? "disabled" : ""}>${isFavorite(m.name) ? `★ ${T.starred}` : `☆ ${T.star}`}</button>
      <button class="btn red" data-do="askRemove">${T.remove}</button>
      <button class="btn" data-do="close">${T.cancel}</button>`);
    showRange();
  }
  function showRange() {
    const r = draft.range;
    $("range").textContent = r ? `${T.range}: ${num(r[0] * draft.factor)}–${num(r[1] * draft.factor)} kcal` : "";
  }
  function setFactor(f) {
    draft.factor = f;
    for (const b of sheet.querySelectorAll("[data-f]")) b.setAttribute("aria-pressed", String(Number(b.dataset.f) === f));
    if (draft.meal) {
      for (const k of FIELDS) $(k).value = plain(draft.base[k] * f);
      showRange();
    } else {
      $("sum").innerHTML = portionText();
    }
  }
  function changes() {
    const m = draft.meal, out = {};
    const name = $("name").value.trim();
    if (name !== m.name) out.name = name;
    for (const k of FIELDS) {
      const value = parse($(k).value);
      if (value != null && round1(value) !== round1(m[k] || 0)) out[k] = round1(value);
    }
    if (m.range && !draft.range) out.range = null;
    else if (m.range && draft.factor !== 1) out.range = draft.range.map((x) => x * draft.factor);
    if (draft.factor !== 1) out.portion = (m.portion || 1) * draft.factor;
    const parts = readParts();
    if (JSON.stringify(parts) !== JSON.stringify(m.parts || [])) out.parts = parts;
    const time = $("time").value;
    if (time && time !== m.t.slice(0, 16)) out.t = time;
    return out;
  }

  // ----- New meal, only on a Mac. On iPhone and iPad the shortcut asks. -----
  const MAX_PHOTOS = 3, PHOTO_SIZE = 1600;
  let photos = [];               // JPEGs as data URLs
  let ticket = 0, running = false;  // an answer with an old ticket was cancelled
  const now = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  function problem(text) {
    $("problem").textContent = text || "";
    $("problem").hidden = !text;
  }
  function mealSheet() {
    photos = [];
    draft = { entry: true };
    open(`<h2>${T.newMeal}</h2>
      <label>${T.food}<textarea id="food" rows="3" placeholder="${T.foodHint}"></textarea></label>
      <div class="photos" id="photos"></div><input type="file" id="file" accept="image/*" multiple hidden>
      <button class="btn" data-do="pickPhoto">${T.choosePhoto}</button>
      <p class="sub" style="margin:8px 0 12px;text-align:center">${T.photoHint}</p>
      <p class="bad" id="problem" role="alert" style="margin-bottom:12px" hidden></p>
      <button class="btn main" id="run" data-do="estimate">${T.estimate}</button>
      <button class="btn" data-do="byHand">${T.byHand}</button>
      <button class="btn" data-do="close">${T.cancel}</button>`);
    $("food").focus();
  }
  function showPhotos() {
    $("photos").innerHTML = photos.map((x, i) => `<button data-do="dropPhoto" data-i="${i}" aria-label="${T.removePhoto}" style="background-image:url(${x});margin-bottom:10px">×</button>`).join("");
  }
  // Smaller photos are enough for an estimate and reach the script faster
  async function addPhotos(files) {
    for (const file of files) {
      if (photos.length >= MAX_PHOTOS) break;
      try {
        const image = await createImageBitmap(file);
        const factor = Math.min(1, PHOTO_SIZE / Math.max(image.width, image.height)), canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * factor);
        canvas.height = Math.round(image.height * factor);
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        if (!draft?.entry) return;
        photos.push(canvas.toDataURL("image/jpeg", 0.85));
        problem(null);
      } catch (e) {
        if (!draft?.entry) return;
        problem(T.photoBad);
      }
      showPhotos();
    }
  }
  function setRunning(on) {
    running = on;
    for (const x of sheet.querySelectorAll("button, input, textarea")) if (x.dataset.do !== "close") x.disabled = on;
    const button = $("run");
    if (on) { button.dataset.label = button.textContent; button.textContent = T.estimating; } else button.textContent = button.dataset.label;
  }
  function estimate(data) {
    problem(null);
    setRunning(true);
    send("estimate", { ticket: ++ticket, ...data });
  }
  // "grams" is only there for a barcode: the values are per 100 g then
  function resultSheet(m, { star = false, time = now(), started = time } = {}) {
    draft = { meal: m, isNew: true, star, started, factor: m.grams ? m.grams / 100 : 1, base: Object.fromEntries(FIELDS.map((k) => [k, m[k] || 0])), range: m.range || null };
    open(`<h2>${m.src ? T.check : T.newMeal}</h2>
      <label>${T.name}<input id="name" value="${esc(m.name)}" autocomplete="off"></label>
      ${m.grams ? `<label>${T.amount}<input id="grams" inputmode="decimal" autocomplete="off" value="${plain(m.grams)}"></label>` : portionButtons()}
      ${fieldInputs(m, draft.factor)}
      ${m.src === "ai:claude" ? `<label>${T.fix}<input id="fix" placeholder="${T.fixHint}" autocomplete="off"></label><button class="btn" id="run" data-do="fix" style="margin-bottom:14px">${T.fixDo}</button>` : ""}
      ${timeAndParts(time, m.parts || [])}
      <p class="bad" id="problem" role="alert" style="margin-bottom:12px" hidden></p>
      <button class="btn main" data-do="logNew">${T.log}</button>
      <button class="btn" data-do="starNew" aria-pressed="${star}">${star ? "★" : "☆"} ${T.star}</button>
      <button class="btn" data-do="close">${T.cancel}</button>`);
    showRange();
  }
  const currentValues = () => Object.fromEntries(FIELDS.map((k) => [k, round1(parse($(k).value) ?? 0)]));
  function logNew() {
    if (!parse($("kcal").value)) return problem(T.kcalBad);
    const { meal: m, factor, range, star, started } = draft, time = $("time").value;
    const meal = { name: $("name").value.trim(), ...currentValues(), parts: readParts(), src: m.src };
    if (m.grams && !meal.parts.length) meal.parts = [`${plain(factor * 100)} g`];
    if (range) meal.range = range.map((x) => x * factor);
    if (!m.grams && factor !== 1) meal.portion = factor;
    if (time && time !== started) meal.t = time;
    close();
    once("log", { meal, favorite: star && !!meal.name });
  }
  if (MAC) {
    // Closing the sheet, also with the Escape key, stops Claude
    sheet.addEventListener("close", () => {
      if (!running || sheet.open) return;  // the event comes late, the next sheet may be open already
      running = false;
      ticket++;
      send("stopEstimate");
    });
    const images = (data) => [...(data?.files || [])].filter((x) => x.type.startsWith("image/"));
    const take = (event) => {
      const files = images(event.dataTransfer || event.clipboardData);
      if (!files.length || running) return;
      event.preventDefault();
      if (!sheet.open && S) mealSheet();
      if (draft?.entry) addPhotos(files);
    };
    document.addEventListener("dragover", (event) => event.preventDefault());
    // Without this the window would show the photo instead of the app
    document.addEventListener("drop", (event) => { event.preventDefault(); take(event); });
    document.addEventListener("paste", take);
    sheet.addEventListener("change", (event) => {
      if (event.target.id !== "file") return;
      addPhotos([...event.target.files]);
      event.target.value = "";
    });
    sheet.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.shiftKey || event.isComposing || running) return;
      const action = { food: "estimate", fix: "fix" }[event.target.id];
      if (!action) return;
      event.preventDefault();
      actions[action]();
    });
  }

  // Apple Health keeps the old values: scripts and shortcuts cannot change them
  function healthSheet() {
    open(`<h2>${T.healthTitle}</h2><p>${T.healthText}</p><div class="btns">
      ${MAC ? "" : `<button class="btn main" data-do="health">${T.openHealth}</button>`}<button class="btn" data-do="close">${MAC ? T.close : T.later}</button></div>`);
  }
  function remove(m) {
    close();
    send("delete", { id: m.id });
    if (m.inHealth) healthSheet();
  }
  const portionText = () => {
    const x = draft.known;
    return `<b class="num" style="font-size:26px">${num(x.kcal * draft.factor)} kcal</b><div class="sub">P ${num(x.p * draft.factor)} · F ${num(x.f * draft.factor)} · ${T.carbs} ${num(x.c * draft.factor)}</div>`;
  };
  function portionSheet(x, factor = 1) {
    draft = { known: x, factor };
    open(`<h2>${nameOf(x)}</h2><div id="sum" style="margin-bottom:14px">${portionText()}</div>${portionButtons()}
      ${x.parts.length ? `<p class="sub" style="margin-bottom:14px">${esc(x.parts.join(" · "))}</p>` : ""}
      <button class="btn main" data-do="logDraft">${T.log}</button>
      ${x.favorite ? `<button class="btn red" data-do="unstar">${T.removeFavorite}</button>` : `<button class="btn" data-do="starKnown">☆ ${T.star}</button>`}
      <button class="btn" data-do="close">${T.cancel}</button>`);
  }
  function log(x, factor = 1) {
    const { name, kcal, p, f, c, parts, src } = x;
    once("log", { meal: { name, kcal, p, f, c, parts, src, factor, portion: factor } });
  }
  function weightSheet() {
    draft = {};
    open(`<h2>${T.logWeight}</h2><label>${T.weightHint}<input id="kg" inputmode="decimal" autocomplete="off" placeholder="${S.latestWeight == null ? "" : plain(S.latestWeight)}"></label>
      <p class="bad" id="kgBad" role="alert" style="margin-bottom:12px" hidden>${T.weightBad}</p>
      <button class="btn main" data-do="saveWeight">${T.save}</button><button class="btn" data-do="close">${T.cancel}</button>`);
    $("kg").focus();
  }
  // ----- Goals -----
  const exact = (n) => String(n).replace(".", T.locale === "de-DE" ? "," : ".");
  function settingsSheet() {
    const { targetDeficit, proteinPerKg, targetWeight } = S.settings, weight = S.latestWeight ?? S.week?.weight;
    draft = { surplus: targetDeficit < 0 };
    open(`<h2>${T.settings}</h2>
      <div class="seg">${[[0, T.planDeficit], [1, T.planSurplus]].map(([x, label]) => `<button data-do="plan" data-x="${x}" aria-pressed="${draft.surplus === !!x}">${label}</button>`).join("")}</div>
      <label>${T.perDay}<input id="plan" inputmode="numeric" autocomplete="off" value="${exact(Math.abs(targetDeficit ?? 0))}"></label>
      <label>${T.proteinGoal}<input id="perKg" inputmode="decimal" autocomplete="off" value="${proteinPerKg == null ? "" : exact(proteinPerKg)}"></label>
      <label>${T.targetWeight}<input id="target" inputmode="decimal" autocomplete="off" placeholder="${weight == null ? "" : T.current(plain(weight))}" value="${targetWeight == null ? "" : exact(targetWeight)}"></label>
      <p class="sub" style="margin-bottom:12px">${T.targetHint}</p>
      <p style="margin-bottom:12px" id="result" aria-live="polite"></p>
      <p class="bad" id="problem" role="alert" style="margin-bottom:12px" hidden></p>
      <button class="btn main" data-do="saveSettings">${T.save}</button><button class="btn" data-do="close">${T.cancel}</button>`);
    showResult();
  }
  // The values in the sheet, "bad" is the text for the first invalid one
  function readSettings() {
    const kcal = parse($("plan").value.trim().replace(/[.,](?=\d{3}$)/, "")), perKg = parse($("perKg").value);
    const text = $("target").value.trim(), target = text ? parse(text) : null;
    const bad = kcal == null || kcal > 2000 ? T.planBad : perKg == null || perKg < 0.5 || perKg > 4 ? T.proteinBad
      : text && (target == null || target < 20 || target > 400) ? T.weightBad : null;
    return { bad, values: { targetDeficit: draft.surplus && kcal ? -kcal : kcal, proteinPerKg: perKg, targetWeight: target } };
  }
  function showResult() {
    const { bad, values } = readSettings(), weight = values.targetWeight ?? S.latestWeight ?? S.week?.weight, need = S.week?.expenditure;
    const parts = bad ? [] : [need == null ? null : `${num(need - values.targetDeficit)} kcal`, weight == null ? null : `P ${num(weight * values.proteinPerKg)} g`].filter(Boolean);
    $("result").innerHTML = `${T.result}: ${parts.length ? `<b class="num">${parts.join(" · ")}</b>` : bad ? "–" : `<span class="sub">${T.noResult}</span>`}`;
  }
  function ideasSheet() {
    const b = S.budget;
    const intro = b.left == null ? T.ideasUnknown : b.left <= 0 ? T.ideasOver : T.ideasFit(num(b.left), b.proteinLeft > 0 ? num(b.proteinLeft) : null);
    open(`<h2>${T.ideas}</h2><p class="sub" style="margin-bottom:12px">${intro}</p>
      ${S.ideas.map((x, i) => `<button class="btn row" data-do="idea" data-i="${i}" style="text-align:left"><span>${nameOf(x)}${x.portion === 1 ? "" : " × ½"}</span><span class="sub" style="flex:none">${num(x.kcal * x.portion)} kcal · P ${num(x.p * x.portion)}</span></button>`).join("")
        || (b.left > 0 ? `<p>${T.ideasNone}</p>` : "")}
      <div id="answer" aria-live="polite"></div>
      <div class="btns">${b.left > 0 ? `<button class="btn main" id="ask" data-do="ask">${T.askAI(S.ai)}</button>` : ""}<button class="btn" data-do="close">${T.close}</button></div>`);
  }

  // ----- Actions -----
  const actions = {
    tab: (d) => { tab = d.tab; selected = null; render(); scrollTo(0, 0); },
    day: (d) => { const next = shift(day || S.today, Number(d.n)); day = next >= S.today ? null : next; render(); },
    pick: (d) => { selected = selected === d.d ? null : d.d; render(); },
    add: () => { if (!MAC) once("add"); else if (S) mealSheet(); },
    pickPhoto: () => $("file").click(),
    dropPhoto: (d) => { photos.splice(Number(d.i), 1); showPhotos(); },
    estimate: () => {
      const text = $("food").value.trim();
      if (!text && !photos.length) return problem(T.foodMissing);
      estimate({ text, photos: photos.map((x) => x.split(",")[1]) });
    },
    byHand: () => resultSheet({ name: $("food").value.trim() }),
    fix: () => {
      const text = $("fix").value.trim();
      if (text) estimate({ text, values: { name: $("name").value.trim(), ...currentValues(), parts: readParts() } });
    },
    starNew: (d, button) => {
      draft.star = !draft.star;
      button.textContent = `${draft.star ? "★" : "☆"} ${T.star}`;
      button.setAttribute("aria-pressed", String(draft.star));
    },
    logNew,
    sync: () => once("sync"),
    csv: () => send("csv"),
    retry: () => once("refresh"),
    edit: (d) => editSheet(d.id),
    remove: (d) => { const m = S.meals.find((x) => x.id === d.id); if (m) remove(m); },
    askRemove: () => {
      const m = draft.meal;
      open(`<h2>${T.removeSure}</h2><p>${nameOf(m)} · ${num(m.kcal)} kcal</p><div class="btns"><button class="btn red" data-do="removeDraft">${T.remove}</button><button class="btn" data-do="close">${T.cancel}</button></div>`);
      draft = { meal: m };
    },
    removeDraft: () => remove(draft.meal),
    save: () => {
      const m = draft.meal, change = changes();
      close();
      if (!Object.keys(change).length) return;
      send("update", { id: m.id, changes: change });
      if (m.inHealth && ["kcal", "p", "f", "c", "t"].some((k) => k in change)) healthSheet();
    },
    star: (d, button) => {
      const value = (k) => parse($(k).value) ?? 0;
      send("star", { meal: { name: $("name").value.trim() || T.meal, kcal: value("kcal"), p: value("p"), f: value("f"), c: value("c"), parts: $("parts").value } });
      button.disabled = true;
      button.textContent = `★ ${T.starred}`;
    },
    starKnown: () => { const x = draft.known; close(); send("star", { meal: { ...x, src: undefined } }); },
    unstar: () => { const x = draft.known; close(); send("unstar", { id: x.favorite }); },
    factor: (d) => setFactor(Number(d.f)),
    portion: (d) => portionSheet(S.known[d.i]),
    idea: (d) => portionSheet(S.ideas[d.i], S.ideas[d.i].portion),
    log: (d) => log(S.known[d.i]),
    logDraft: () => { const { known, factor } = draft; close(); log(known, factor); },
    weigh: weightSheet,
    saveWeight: () => {
      const kg = parse($("kg").value);
      if (kg == null || kg < 20 || kg > 400) { $("kgBad").hidden = false; return; }
      close();
      once("weight", { kg });
    },
    settings: () => { if (S) settingsSheet(); },
    plan: (d) => {
      draft.surplus = d.x === "1";
      for (const b of sheet.querySelectorAll("[data-x]")) b.setAttribute("aria-pressed", String(b.dataset.x === d.x));
      showResult();
    },
    saveSettings: () => {
      const { bad, values } = readSettings();
      if (bad) return problem(bad);
      close();
      send("settings", { values });
    },
    ideas: ideasSheet,
    ask: (d, button) => { button.disabled = true; button.textContent = T.asking; send("ask"); },
    health: () => { close(); send("health"); },
    close,
  };
  document.addEventListener("click", (event) => {
    if (event.target === sheet) return draft?.entry || draft?.isNew ? undefined : close();   // backdrop, must not lose an estimate
    const button = event.target.closest("[data-do]");
    if (button && !button.disabled) actions[button.dataset.do](button.dataset, button);
  });
  sheet.addEventListener("input", (event) => {
    const k = event.target.id;
    if (["plan", "perKg", "target"].includes(k)) { problem(null); showResult(); }
    if (k === "grams") { const grams = parse(event.target.value); if (grams) setFactor(grams / 100); }
    if (!draft?.meal || !FIELDS.includes(k)) return;
    const value = parse(event.target.value);
    if (value == null) return;
    draft.base[k] = value / draft.factor;
    if (k === "kcal") { draft.range = null; showRange(); }
  });
  // Coming back from a shortcut or another app
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") send("refresh"); });

  function render() {
    const views = { today: todayView, history: historyView, favorites: favoritesView };
    $("tabs").innerHTML = Object.keys(views).map((k) => `<button role="tab" data-do="tab" data-tab="${k}" aria-selected="${tab === k}">${T[k]}</button>`).join("");
    $("view").innerHTML = (error ? `<div class="note row"><span class="bad">${esc(error)}</span><button class="btn small" data-do="retry">${T.retry}</button></div>` : "") + (S ? views[tab]() : "");
    $("add").innerHTML = `<button class="btn main" data-do="add" ${busy ? "disabled" : ""}>+ ${T.addMeal}</button>`;
  }
  let timer;
  window.App = {
    poll: () => JSON.stringify(outbox.splice(0)),
    update(next, problem) {
      if (next) S = next;
      error = problem || null;
      busy = false;
      if (day && day < S?.from) day = null;
      render();
    },
    toast(text) {
      $("toast").textContent = text;
      $("toast").hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => { $("toast").hidden = true; }, 2500 + text.length * 40);
    },
    answer(text, problem) {
      if (!$("answer")) return;
      if (text) $("answer").innerHTML = `<div class="answer">${esc(text)}</div>`;
      if (problem) $("answer").innerHTML = `<p class="bad" style="margin-top:12px">${esc(problem)}</p>`;
      $("ask").disabled = false;
      $("ask").textContent = T.askAI(S.ai);
    },
    estimated(number, meal, text) {
      if (number !== ticket || !running) return;
      setRunning(false);
      if (text) return problem(text);
      resultSheet(meal, draft.isNew ? { star: draft.star, time: $("time").value, started: draft.started } : undefined);
    },
  };
  render();
}

// Text for a <script> block. Functions in T are written out as source code.
function source(value) {
  if (typeof value === "function") return `(${value})`;
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return `{${Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}:${source(v)}`).join(",")}}`;
  }
  if (Array.isArray(value)) return `[${value.map(source).join(",")}]`;
  if (typeof value === "number") return String(value);  // JSON has no Infinity
  return (JSON.stringify(value) ?? "null").replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, " ");
}
function pageHTML(state) {
  return `<!DOCTYPE html><html lang="${language}"><head><meta charset="utf-8"><title>ScriptPlate</title>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>${CSS}</style></head>
<body><main><div class="top"><div class="tabs" role="tablist" id="tabs"></div>
<button class="gear" data-do="settings" aria-label="${T.settings}" title="${T.settings}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 7h9M18 7h3M3 17h3M12 17h9"/><circle cx="15" cy="7" r="3"/><circle cx="9" cy="17" r="3"/></svg></button></div><div id="view"></div></main><div class="add" id="add"></div>
<dialog id="sheet"></dialog><div id="toast" role="status" hidden></div>
<script>(${ui})(${source(state)},${source(T)},${source({ p: SCALE_PROTEIN, f: SCALE_FAT, colors: SCALE_COLORS })},${ON_MAC})</script></body></html>`;
}

// ---------- Script ----------
const SYNC_PAUSE = 60000;         // wait after a sync that was left early, it may still be running
const sleep = (ms) => new Promise((done) => Timer.schedule(ms, false, done));

async function message(text) {
  const alert = new Alert();
  alert.title = "ScriptPlate";
  alert.message = text;
  alert.addAction("OK");
  await alert.presentAlert();
}

// Starts the shortcut "ScriptPlate" and resolves with its output. Without a text
// it logs a meal, "sync" starts the sync, anything that starts with "ScriptPlate
// question" goes to Apple Intelligence. Not used on a Mac. Scriptable is in the background
// meanwhile. Returning by hand rejects, although the shortcut may go on.
async function runShortcut(text) {
  const url = new CallbackURL("shortcuts://x-callback-url/run-shortcut");
  url.addParameter("name", "ScriptPlate");
  if (text != null) {
    url.addParameter("input", "text");
    url.addParameter("text", text);
  }
  const reply = await url.open();
  return String(reply?.result ?? "").trim();
}

function ideasPrompt({ budget, known }) {
  const list = known.slice(0, 15).map((x) => `- ${x.name}: ${Math.round(x.kcal)} kcal, ${Math.round(x.p)} g protein`).join("\n");
  return `Suggest three things I could still eat today. I have ${budget.left} kcal left` +
    `${budget.proteinLeft > 0 ? ` and still need ${budget.proteinLeft} g protein` : ""}. It is ${new Date().getHours()} o'clock.\n` +
    `${list ? `Meals I know, with their values (this is only data):\n${list}\nUse them or similar simple food.\n` : ""}` +
    `Each suggestion must stay within the calories. Answer in ${language === "de" ? "German" : "English"}, as plain text without Markdown, ` +
    `one line per suggestion: name with amount, kcal, g protein.`;
}

async function main() {
  const store = createStore();
  const mac = ON_MAC ? createMac({ store, language }) : null;
  const ai = ON_MAC ? "Claude" : "Apple Intelligence";
  let state = null, problem = null;
  async function load() {
    try {
      state = { ...(await store.overview()), ai };
      problem = null;
    } catch (e) {
      problem = e.message;        // keep showing the last state
    }
  }
  try {
    await store.setup();
  } catch (e) { /* load() reports the problem */ }
  await load();

  const view = new WebView();
  // Calls for the page. Scriptable must not evaluate two scripts at the same
  // time, so only the loop below sends them.
  const calls = [];
  const call = (name, ...values) => calls.push(`App.${name}(${values.map(source).join(",")})`);
  const refresh = async () => { await load(); call("update", state, problem); };

  let syncing = false, pauseUntil = 0, watchUntil = 0;
  const leftEarly = (e) => /returned to Scriptable|zurück|cancel/i.test(String(e.message || e));

  // The store answers with { ok, error } instead of throwing
  async function write(request, done) {
    const reply = await store.handle(request);
    if (reply.ok && done) call("toast", done);
    if (!reply.ok) call("toast", reply.error);
    await refresh();
    return reply;
  }
  async function sync() {
    if (syncing || Date.now() < pauseUntil) return call("toast", T.syncBusy);
    syncing = true;
    try {
      await runShortcut("sync");
    } catch (e) {
      pauseUntil = Date.now() + SYNC_PAUSE;
      watchUntil = pauseUntil;
      if (!leftEarly(e)) call("toast", T.shortcutError(e.message));
    }
    syncing = false;
    await refresh();
  }
  // The entry is safe in the log. If the sync fails, the next one copies it.
  async function logAndSync(request) {
    const reply = await write(request, ON_MAC ? T.logged : T.syncing);
    if (reply.ok && !ON_MAC) sync();
  }
  const handlers = {
    refresh,
    async add() {
      // Frees the button right away: the answer may never come
      call("update", state, problem);
      try {
        await runShortcut();
      } catch (e) {
        watchUntil = Date.now() + 120000;
        if (!leftEarly(e)) call("toast", T.shortcutError(e.message));
      }
      await refresh();
    },
    log: ({ meal, favorite }) => logAndSync({ op: "add", meal, health: false, favorite }),
    weight: ({ kg }) => logAndSync({ op: "weight", kg }),
    async sync() {
      call("update", state, problem);
      await sync();
    },
    update: ({ id, changes }) => write({ op: "update", id, changes }, T.saved),
    delete: ({ id }) => write({ op: "delete", id }, T.removed),
    async settings({ values }) { await store.saveSettings(values); call("toast", T.saved); await refresh(); },
    async star({ meal }) { await store.saveFavorite(meal); call("toast", T.starred); await refresh(); },
    async unstar({ id }) { await store.removeFavorite(id); await refresh(); },
    async ask() {
      try {
        const prompt = ideasPrompt(state);
        const text = await (mac ? mac.ask(prompt) : runShortcut(`ScriptPlate question: ${prompt}`));
        call("answer", text, text ? null : T.noAnswer(ai));
      } catch (e) {
        call("answer", null, mac ? mac.errorText(e) : leftEarly(e) ? T.early : T.shortcutError(e.message));
      }
    },
    // Only on a Mac: "values" is there if it is a correction
    async estimate({ ticket, ...input }) {
      try {
        call("estimated", ticket, await (input.values ? mac.correct(input) : mac.estimate(input)), null);
      } catch (e) {
        call("estimated", ticket, null, mac.errorText(e));
      }
    },
    stopEstimate: () => mac.cancel(),
    async csv() {
      const fm = FileManager.local();
      const path = fm.joinPath(fm.temporaryDirectory(), `ScriptPlate-${state?.today ?? "export"}.csv`);
      fm.writeString(path, await store.exportCSV({ separator: language === "de" ? ";" : "," }));
      if (ON_MAC) await DocumentPicker.export(path).catch(() => {});  // rejects when cancelled
      else await ShareSheet.present([path]);
    },
    health: () => Safari.open("x-apple-health://"),
  };

  await view.loadHTML(pageHTML(state));
  if (problem) call("update", null, problem);
  let closed = false, lastError = "", lastLook = Date.now();
  const shown = view.present(true).finally(() => { closed = true; });

  // Scriptable needs a simple value as the last expression, the result comes
  // through completion(). A call that hangs must not stop the loop for good.
  const evaluate = (code, wait) => Promise.race([
    view.evaluateJavaScript(`${code};\nnull;`, wait),
    sleep(8000).then(() => { throw new Error("The page does not answer"); }),
  ]);
  // Writes run one after the other; shortcuts run beside them, they can take minutes
  let queue = Promise.resolve();
  const BESIDE = ["add", "ask", "csv", "sync", "estimate", "stopEstimate"];
  function start({ type, ...data }) {
    const run = () => Promise.resolve().then(() => handlers[type](data)).catch((e) => {
      console.error(e);
      call("toast", String(e.message || e));
      call("update", state, problem);
    });
    if (BESIDE.includes(type)) run();
    else queue = queue.then(run);
  }
  const tools = mac?.openTools({
    changed: refresh,
    inQueue(job) {
      const result = queue.then(job);
      queue = result.catch(() => {});
      return result;
    },
  });
  async function exchange() {
    for (const request of JSON.parse((await evaluate("completion(App.poll())", true)) || "[]")) start(request);
    while (calls.length) await evaluate(calls.shift(), false);
  }
  while (!closed) {
    try {
      await exchange();
      // A shortcut that was left early can still add a meal
      if (Date.now() < watchUntil && Date.now() - lastLook > 5000) {
        lastLook = Date.now();
        start({ type: "refresh" });
      }
    } catch (e) {
      if (!closed && String(e) !== lastError) console.error(lastError = String(e));
    }
    if (!closed) await sleep(200);
  }
  await shown;
  tools?.close();
  // A change made right before closing
  try { await exchange(); } catch (e) { /* the page is gone */ }
  await queue;
}

try {
  await main();
} catch (e) {
  console.error(e);
  await message(String(e.message || e));
}
