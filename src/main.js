// icon-color: deep-green; icon-glyph: fire;

// ScriptPlate – calorie tracking for Scriptable: app, widget and shortcuts
// https://github.com/DarthQuintus/ScriptPlate
//
// One script for everything, it looks at how it was started:
//   in Scriptable        the app: balance, meals, history, favorites
//   as a widget          7-day balance and what is left for today
//   from a shortcut      reads and writes the data
//   on a Mac (ScriptX)   also in the menu bar and, on a schedule, the weekly review
//
// The data is in the folder iCloud Drive/Scriptable/ScriptPlate. The script must
// be named "ScriptPlate", and so must the shortcut.
//
// This file is built from the folder "src" with build.py. You can change the
// settings below, everything else is easier to change in "src".
//
// MIT License – Copyright (c) 2026 Anton Angierski

// ---------- Settings ----------
const LANGUAGE = null;            // "en", "de" or null for the language of the device

// Rating of protein and fat in g per kg body weight (goal: lose fat, build
// muscle). Format: [upper limit (exclusive), color], ascending.
//
// Protein
//   < 0.8    red          below the general recommendation (RDA)
//   0.8–1.2  orange       enough for health, hardly for muscle growth
//   1.2–1.6  yellow       more protein still improves muscle growth
//   1.6–2.0  lightGreen   plateau for muscle gain (Morton et al. 2018: ~1.6 g/kg)
//   ≥ 2.0    darkGreen    helps preserve muscle in a deficit (ISSN: up to 2.3–3.1)
const LEVELS_PROTEIN = [
  [0.8, "red"], [1.2, "orange"], [1.6, "yellow"], [2.0, "lightGreen"], [Infinity, "darkGreen"],
];
// Fat
//   The lower limits are well founded (~0.5–0.6 g/kg minimum for hormones and
//   fat-soluble vitamins). There is no fixed upper limit – too much fat mainly
//   crowds out protein and carbs, so the upper levels are a rule of thumb.
const LEVELS_FAT = [
  [0.5, "red"], [0.6, "orange"], [0.8, "yellow"], [1.2, "darkGreen"],
  [1.4, "yellow"], [1.6, "orange"], [Infinity, "red"],
];
// Range of the color scales (values outside sit at the edge)
const SCALE_PROTEIN = { min: 0.4, max: 2.4, levels: LEVELS_PROTEIN };
const SCALE_FAT = { min: 0.2, max: 1.8, levels: LEVELS_FAT };
// (the same in light and dark mode, images cannot switch)
const SCALE_COLORS = {
  red: "#ff453a", orange: "#ff9f0a", yellow: "#ffd60a", lightGreen: "#a8dc3c", darkGreen: "#30c45a",
};

const language = LANGUAGE === "de" || (!LANGUAGE && String(Device.language()).startsWith("de")) ? "de" : "en";
const ON_MAC = typeof ScriptX !== "undefined";  // the app ScriptX runs Scriptable scripts on a Mac

// ---------- Store ----------
const { createStore } = (() => {
  const module = {};
/* src/store.js */
  return module.exports;
})();

// ---------- Mac ----------
const { createMac } = (() => {
  const module = {};
/* src/mac.js */
  return module.exports;
})();

// ---------- Widget ----------
async function showWidget() {
/* src/widget.js */
}

// ---------- App ----------
async function showApp() {
/* src/app.js */
}

// ---------- Start ----------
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
const request = findRequest();
if (config.runsInWidget) await showWidget();
else if (ON_MAC && config.runsInMenuBar) ScriptX.setMenuBar(await createMac({ store: createStore(), language }).menuBar(args.menuBarAction));
else if (ON_MAC && config.runsOnSchedule) await createMac({ store: createStore(), language }).notifyReview();
else if (request || !config.runsInApp) Script.setShortcutOutput(await createStore().handle(request));
else await showApp();
Script.complete();
