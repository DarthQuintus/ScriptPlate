# Technical details

This page explains how the ScriptPlate widget works internally. For installation, see the [README](../README.md).

## Architecture

Scriptable cannot access Apple Health. So an **Apple Shortcut** reads the data and passes it to the script `ScriptPlate-Store`, which saves it as `health.json`. Meals go straight to a log with one file per day and device. The **widget script** loads the store as a module and combines both.

```
Apple Health ◀─▶ Plate Sync ◀─▶ ScriptPlate-Store ──▶ health.json ───────┐
                                                                         ├──▶ Scriptable widget
Nutrition Tracking (iPhone, iPad, Mac) ─▶ ScriptPlate-Store ──▶ meal log ┘
```

## What the widget shows

- **Average deficit or surplus per day** (expenditure − intake): green for a deficit, orange for a surplus
- **Expenditure** (resting + active energy), thereof active, and **intake** (all in kcal)
- **Macros**: protein (P), fat (F) and carbs (C) in grams. Protein and fat are rated in g per kg body weight, each with a color scale and a marker for a quick read. Carbs are not rated.
- **Today**: the meals of all devices from the log. Today's intake is below the average intake, today's grams are below each macro, in gray and without a rating (a day in progress would almost always look "too low"). If a file of the log cannot be loaded, the widget shows "–" instead of a total that is too low.
- **Left for today**: calories (orange if you ate more than planned) and missing protein, see below
- **Updated**: time of the last sync with Apple Health (orange if older than 26 hours)

### Left for today

- Calories: average expenditure of the last 7 days − `targetDeficit` − eaten today
- Protein: `proteinPerKg` × weight − eaten today. The weight is `TARGET_WEIGHT_KG` in the widget script, else `targetWeight` in `settings.json`, else the latest weight from Apple Health. The ratings in g/kg use the same weight. `P ✓` means that the goal is reached.

The line is left out if the expenditure, today's meals or `settings.json` cannot be read. The calculation is in the store (`budget`).

### Sizes

The small widget shows only the deficit or surplus. The lock screen shows what is left for today and the 7-day balance. The large widget adds target ranges for protein (in grams) and fat (in g/kg).
Supported sizes: small, medium, large, plus lock screen (rectangular and inline).
The interface is available in English and German (`LANGUAGE` setting).

## Macro rating

Both in g per kg body weight:

| Color | Protein | Fat |
|---|---|---|
| dark green | ≥ 2.0 | 0.8–1.2 |
| light green | 1.6–2.0 | – |
| yellow | 1.2–1.6 | 0.6–0.8 or 1.2–1.4 |
| orange | 0.8–1.2 | 0.5–0.6 or 1.4–1.6 |
| red | < 0.8 | < 0.5 or ≥ 1.6 |

The color scales cover 0.4–2.4 g/kg (protein, red → green) and 0.2–1.8 g/kg (fat, red → green → red). Values outside the range put the marker at the edge.

Carbs are not rated. They fill the remaining calories and have no fixed target.

Background:
- Protein: above roughly 1.6 g/kg, more protein adds little extra muscle gain during resistance training ([Morton et al. 2018](https://pubmed.ncbi.nlm.nih.gov/28698222/)). In a calorie deficit, higher amounts can help preserve muscle ([ISSN Position Stand 2017](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5477153/)). So there is no penalty at the top end.
- Fat: a minimum of roughly 0.5–0.6 g/kg supports hormone production and the uptake of fat-soluble vitamins. There is no fixed upper limit per kg – too much fat mainly crowds out protein and carbs, so the upper levels are a rule of thumb (with typical intakes, 0.8–1.2 g/kg is in line with the reference range of 20–35 % of energy, [AMDR](https://pressbooks.umn.edu/sleepeatandexercise/?p=279)). Fat is rated per kg instead of as a share of calories, because the share shifts with total intake even when the amount of fat stays the same.

The widget only gives guidance and is not a substitute for professional nutrition advice.

## The "Plate Sync" shortcut

Source: [`shortcuts/Plate Sync.cherri`](../shortcuts/Plate%20Sync.cherri). It needs no AI and runs on the iPhone only: Health data on an iPad can lag behind, and a Mac has none. On other devices it stops right away.

### 1. Meals from the Mac

Meals logged on a Mac are only in the ScriptPlate log. The shortcut asks the store for them (`pending`) and for each meal

1. turns its time into a date and compares it with the local time from the store. If they differ, it stops instead of logging the meal at a wrong time,
2. writes four `Log Health Sample` actions with that date,
3. marks the meal as synced (`synced`, stored in `sync.json`).

Each meal is marked right after it was written, so a second run finds nothing left to do. If the shortcut is interrupted between steps 2 and 3, that one meal is written again at the next run. Changing or deleting a meal in the log later does not change Apple Health.

### 2. Daily values from Apple Health

| Type | Unit |
|---|---|
| Resting Energy, Active Energy, Dietary Energy | kcal |
| Protein, Total Fat, Carbohydrates | g |
| Weight | kg |

One `Find Health Samples` action per type with the same settings:
- Filter: **Start Date is between** the start of the day 35 days ago and the start of today. The current, unfinished day is left out on purpose, because a half day would lower every average.
- Group By: **Day**
- **Fill Missing: off**. Otherwise days without entries count as 0. That matters most for intake: a day you did not log would make your deficit look bigger than it is.

`Get Details of Health Sample` turns each result into a list of dates and a list of values, sent to the store as text (`2026-12-16⏎2026-12-17=1980⏎2001`). One more query reads the latest weight, however old it is.

The store (`health`) checks the data and writes `health.json`. If dates and values do not match, or if there is no energy data at all, it keeps the old file and the shortcut shows the reason.

### 3. `kcal.json`, the older format

The widget reads `health.json` and the log. It only uses `kcal.json` if `ScriptPlate-Store` or `health.json` is missing. The store still writes the file after each sync and each logged meal, so widgets before version 2 keep working:

| Key | Content |
|---|---|
| `Expenditure` | 7-day average of resting + active energy (kcal) |
| `Active` | 7-day average of active energy (kcal) |
| `Intake` | 7-day average of dietary energy (kcal) |
| `Protein`, `Fat`, `Carbs` | 7-day averages (g) |
| `Weight` | latest weight (kg) |
| `TodayIntake` | today's dietary energy from the meal log (kcal) |
| `TodayProtein`, `TodayFat`, `TodayCarbs` | today's macros from the meal log (g) |

Today's values come from the ScriptPlate log, not from Apple Health. Food logged with another app appears in the averages from the next day on.

The widget also accepts the German keys `Bedarf`, `Aktiv`, `Aufnahme`, `Fett`, `Kohlenhydrate`, `Gewicht`, `HeuteAufnahme`, `HeuteProtein`, `HeuteFett` and `HeuteKohlenhydrate`.

Example of a resulting `kcal.json`:

```json
{
  "Expenditure": 1828,
  "Active": 323,
  "Intake": 1221,
  "Protein": 58,
  "Fat": 52,
  "Carbs": 126,
  "Weight": 80,
  "TodayIntake": 640,
  "TodayProtein": 35,
  "TodayFat": 22,
  "TodayCarbs": 70
}
```

## Updating

- **Automatically**: [Nutrition Tracking](#the-nutrition-tracking-shortcut) runs Plate Sync at the first meal of the day and when meals from a Mac are waiting. Other meals only change today's totals. If you log food with another app, an automation with the trigger *App › Is Closed* (for that app) runs it. Health data cannot be read while the iPhone is locked, so automations based only on time of day are unreliable.
- **Tapping the widget** opens Scriptable and loads the latest files from iCloud. It does not run the shortcut – the averages only cover completed days, and today's totals come from the log.
- The widget asks iOS for an update every 15 minutes. When it is actually redrawn is up to iOS (often less frequently on an iPad). On other devices, the widget also depends on how quickly iCloud Drive syncs the files. This also applies to a meal logged on a Mac: it appears on the iPhone after iCloud has copied the log and iOS redraws the widget, without a sync with Apple Health.

Because only completed days are counted, the averages change once a day (the first time the shortcut runs after midnight), or when you add entries for a past day.

## The "Nutrition Tracking" shortcut

Source: [`shortcuts/Nutrition Tracking.cherri`](../shortcuts/Nutrition%20Tracking.cherri). It needs [`ScriptPlate-Store.js`](../ScriptPlate-Store.js) in Scriptable and, for estimates, a device with Apple Intelligence (`Use Model` action).

### How it works

1. **What did you eat?**
   - **Text**, **Photo**, **Text + Photo**: `Use Model` (Apple Intelligence, Private Cloud Compute) estimates name, calories with a range, macros and ingredients.
   - **Barcode**: the store looks up the values per 100 g at [Open Food Facts](https://world.openfoodfacts.org), then the shortcut asks for the amount in grams. Unknown products continue with a description.
   - **Favorite or recent**: the store returns your favorites and the meals of the last 7 days. No AI involved.
2. **Confirm**: log as it is, as × ½, × 1½ or × 2, with another name and portion, or save it as a favorite as well.
3. **Apple Health**: four `Log Health Sample` actions (*Dietary Energy*, *Total Fat*, *Carbohydrates*, *Protein*), date left empty = now. Not on a Mac, which has no Apple Health.
4. **Meal log**: the store adds one line with the name and replies with `next`:

   | `next` | Meaning |
   |---|---|
   | `sync` | The 7-day balance is not from today, or meals from a Mac are not in Apple Health yet. On an iPhone, the shortcut runs **Plate Sync**. |
   | `done` | Nothing else to do. The widget reads today's totals from the log, without any Health query. |
   | `error` | The meal could not be added to the log. The shortcut shows why and whether the meal is in Apple Health. |

Notes:
- The output type *Dictionary* of `Use Model` keeps the model from wrapping its answer in a code block or adding text.
- The shortcut uses the older Scriptable action `ParameterizedRunScriptIntent` on purpose. The newer *Run Script* action in Scriptable 1.8.5 starts the script, but does not pass any input to it.
- **On a Mac**, the shortcut calls the store through the app ScriptX, which runs Scriptable scripts, instead of Scriptable. You choose a photo file instead of using the camera and type the barcode number. The meal only goes to the log; *Plate Sync* copies it to Apple Health on the iPhone later.
- The photo has to be inserted directly into the prompt. A separate *Text* action would turn it into its file name.
- AI estimates from a description or photo can be well off, especially for oil, sauces and portion sizes. Weighing food and using nutrition labels is more accurate.

## Building the shortcuts from source

Both shortcuts are written in [Cherri](https://cherrilang.org) and live in [`shortcuts/`](../shortcuts):

| Source | Shortcut |
|---|---|
| [`Plate Sync.cherri`](../shortcuts/Plate%20Sync.cherri) | [`Plate Sync.shortcut`](../shortcuts/Plate%20Sync.shortcut) |
| [`Nutrition Tracking.cherri`](../shortcuts/Nutrition%20Tracking.cherri) | [`Nutrition Tracking.shortcut`](../shortcuts/Nutrition%20Tracking.shortcut) |

To change a shortcut, edit the `.cherri` file and compile it:

```sh
cd shortcuts
python3 build.py "Plate Sync.cherri"
```

[`build.py`](../shortcuts/build.py) needs Cherri, Python 3 and curl (built with Cherri 2.4.0). It compiles the file with Cherri, restores the raw Health and *Run Shortcut* parameters (Cherri 2.4 converts them into a format Shortcuts does not accept there), turns the numbers in the Health filters into whole numbers (Cherri writes them as decimals like `4.0`, and iOS then does not recognize the *Weight* filter), and signs the result. iOS only imports signed shortcuts: on a Mac the script uses the built-in `shortcuts sign` command, on other systems RoutineHub's signing service (HubSign).
Cherri has no built-in Health actions yet, so `Find Health Samples`, `Log Health Sample` and `Get Details of Health Sample` are declared as custom actions with their raw Shortcuts parameters at the top of each file.

## The data store (`ScriptPlate-Store.js`)

The first building block of ScriptPlate v2 (see the [concept](konzept-v2.html), in German). The widget and both shortcuts use it.

It keeps a log of single meals in `iCloud Drive/Scriptable/ScriptPlate/`:

| File | Content |
|---|---|
| `meals/2026-12/2026-12-18.iPhone.jsonl` | one meal per line, one file per day and device |
| `health.json` | daily values from Apple Health: `{"updated": …, "weight": …, "days": [{"d", "rest", "active", "kcal", "p", "f", "c", "weight"}]}` |
| `sync.json` | `{"ids": […]}`: meals the sync has copied to Apple Health |
| `favorites.json` | favorite meals |
| `settings.json` | `targetDeficit` (kcal per day), `proteinPerKg`, `fatPerKg`, `targetWeight` |

- The log is append-only. A change is a new line with the same `id` and a higher version `v`, a deletion is a line with `"deleted": true`. The highest version wins; if two devices wrote the same version, the later change wins.
- Each device writes only its own files, so iCloud has no conflicts to resolve.
- Run the script once in Scriptable to create the folder, `settings.json` and `favorites.json`.

**From a script:** `importModule("ScriptPlate-Store").createStore()` returns the functions `add`, `update`, `remove`, `meals`, `totals`, `week`, `budget`, `pending`, `markSynced`, `saveHealth`, `runSync`, `settings`, `favorites`, `choices`, `product`, `exportCSV` and a few more.

**From a shortcut:** *Run Script* with a dictionary as parameter. `op` is `add`, `update`, `delete`, `day`, `week`, `pending`, `synced`, `health`, `barcode`, `choices`, `favorites`, `csv` or `status`:

```json
{"op": "add", "health": true, "meal": {"name": "Muesli", "kcal": 420, "p": 32, "f": 9, "c": 54}}
```

The reply contains `ok` (with `error` if something went wrong), the result, and `runSync`. `runSync` is true if `health.json` is not from today or if meals are waiting to be copied to Apple Health.

**Tests:** [`tests/ScriptPlate-Test.js`](../tests/ScriptPlate-Test.js) runs in Scriptable or ScriptX, in a temporary folder.

## Settings in the script

| Constant | Default | Meaning |
|---|---|---|
| `LANGUAGE` | `"en"` | interface language: `"en"` or `"de"` |
| `FILE` | `kcal.json` | older data file, only used if the store or `health.json` is missing |
| `STALE_HOURS` | `26` | data older than this is marked orange |
| `REFRESH_MIN` | `15` | requested update interval in minutes |
| `WEIGHT_KG` | `null` | fallback weight if Apple Health has none |
| `TARGET_WEIGHT_KG` | `null` | base protein and fat on the target weight (useful with significant overweight) |
| `LEVELS_PROTEIN`, `LEVELS_FAT` | see above | limits of the color levels |
| `SCALE_PROTEIN`, `SCALE_FAT` | see above | range of the color scales |

## Notes and limitations

- Calorie values are estimates. The Apple Watch can be noticeably off on expenditure, and food logs are rarely complete. The most reliable check is your weight trend over several weeks.
- The shortcut cannot detect partially logged days. They lower the average intake.
- If the watch was not worn for part of a day, resting energy for that day is too low as well.

