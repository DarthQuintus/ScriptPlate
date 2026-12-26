# Technical details

This page explains how ScriptPlate works internally. For installation, see the [README](../README.md).

## Architecture

Scriptable cannot access Apple Health. So an **Apple Shortcut** reads the data and passes it to the script `ScriptPlate`, which saves it as `health.json`. Meals go straight to a log with one file per day and device. App and widget combine both.

```
Apple Health ◀─▶ sync ◀─▶ ScriptPlate.js ──▶ health.json ──────┐
                                                               ├──▶ app and widget
Log a meal (iPhone, iPad, Mac) ─▶ ScriptPlate.js ──▶ meal log ─┘
```

### One script, built from five files

Only `ScriptPlate.js` is installed. It looks at how it was started: as a widget, from a shortcut (a request with `op`), for the menu bar or on a schedule (both only on a Mac), or in Scriptable, which opens the app. [`build.py`](../build.py) puts it together:

| Source | Content |
|---|---|
| [`src/main.js`](../src/main.js) | settings, start, frame for the other files |
| [`src/store.js`](../src/store.js) | reads and writes all files, calculates the totals |
| [`src/mac.js`](../src/mac.js) | Mac only: Claude, menu bar, tools for AI apps, weekly review |
| [`src/widget.js`](../src/widget.js) | widget |
| [`src/app.js`](../src/app.js) | app |

After a change in `src`, run `python3 build.py`.

## What the widget shows

- **Average deficit or surplus per day** (expenditure − intake): green for a deficit, orange for a surplus
- **Expenditure** (resting + active energy), thereof active, and **intake** (all in kcal)
- **Macros**: protein (P), fat (F) and carbs (C) in grams. Protein and fat are rated in g per kg body weight, each with a color scale and a marker for a quick read. Carbs are not rated.
- **Today**: the meals of all devices from the log. Today's intake is below the average intake, today's grams are below each macro, in gray and without a rating (a day in progress would almost always look "too low"). If a file of the log cannot be loaded, the widget shows "–" instead of a total that is too low.
- **Left for today**: calories (orange if you ate more than planned) and missing protein, see below
- **Updated**: time of the last sync with Apple Health (orange if older than 26 hours)

### Left for today

- Calories: average expenditure of the last 7 days − `targetDeficit` − eaten today
- Protein: `proteinPerKg` × weight − eaten today. The weight is `targetWeight` in `settings.json` or else the latest weight from Apple Health or the app. The ratings in g/kg use the same weight. `P ✓` means that the goal is reached.

The line is left out if the expenditure, today's meals or `settings.json` cannot be read. The calculation is in the store (`budget`).

### Sizes

The small widget shows only the deficit or surplus. The lock screen shows what is left for today and the 7-day balance. The large widget adds target ranges for protein (in grams) and fat (in g/kg).
Supported sizes: small, medium, large, plus lock screen (rectangular and inline).
The interface is available in English and German, see [Language](#the-app-srcappjs).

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

## The shortcut

Source: [`shortcuts/ScriptPlate.cherri`](../shortcuts/ScriptPlate.cherri). There is only one, its input decides what it does:

| Input | Part |
|---|---|
| none | [log a meal](#logging-a-meal), the menu can also start the sync |
| `ScriptPlate day 2026-12-17` | the same for an earlier day: the shortcut does not write to Apple Health itself, it only logs the meal (at noon of that day), and the sync copies it with its date |
| `sync` | [sync with Apple Health](#the-sync) |
| text with `ScriptPlate question` | passes it to Apple Intelligence (`Use Model`, Private Cloud Compute) and returns the answer as text; `ScriptPlate question pro` uses Cloud Pro |

## The sync

It needs no AI and runs on iPhone and iPad. A Mac has no Apple Health, there it stops right away.

### 1. Meals from the Mac and the app

Meals logged on a Mac or as a favorite in the app are only in the ScriptPlate log. The shortcut asks the store for them (`pending`) and for each meal

1. turns its time into a date and compares it with the local time from the store. If they differ, it stops instead of logging the meal at a wrong time,
2. writes four `Log Health Sample` actions with that date,
3. marks the meal as synced (`synced`, stored in `sync.iPhone.json` or `sync.iPad.json`).

Each meal is marked right after it was written, so a second run finds nothing left to do. If the shortcut is interrupted between steps 2 and 3, that one meal is written again at the next run. Changing or deleting a meal in the log later does not change Apple Health, with one exception: a meal that is moved to another day is copied again with its new date. For that, it gets a new `syncId`, which `pending` returns as `id` and the `sync.*.json` files store. The old entry stays in Apple Health until you delete it there. `resync` does the same for a meal that is missing in Apple Health, without moving it.

iPhone and iPad copy their own entries and those of a Mac right away. Entries of each other are only taken over after 10 minutes, because the other device is probably copying them itself. One gap remains: if both devices sync at nearly the same time, before iCloud has copied the list of the other one, a meal from the Mac can be written twice.

Weights entered in the app (`weights` in the reply) are copied the same way, with one `Log Health Sample` action each.

If the daily values are from today and only entries of today were waiting (`quick` in the reply), the shortcut stops here: the averages of the completed days stay the same.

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

Health data on an iPad can lag behind. So the iPad never lowers the expenditure of a day that is already in `health.json`, and the iPhone reads the values again at its next meal if the last sync of the day came from the iPad.

## Updating

- **Automatically**: [Logging a meal](#logging-a-meal) continues with the sync at the first meal of the day and when meals from a Mac are waiting. Other meals only change today's totals. If you log food with another app, an automation with the trigger *App › Is Closed* (for that app) can run the shortcut with the input `sync`. Health data cannot be read while the iPhone is locked, so automations based only on time of day are unreliable.
- **Tapping the widget** opens Scriptable and loads the latest files from iCloud. It does not run the shortcut – the averages only cover completed days, and today's totals come from the log.
- The widget asks iOS for an update every 15 minutes. When it is actually redrawn is up to iOS (often less frequently on an iPad). On other devices, the widget also depends on how quickly iCloud Drive syncs the files. This also applies to a meal logged on a Mac: it appears on the iPhone after iCloud has copied the log and iOS redraws the widget, without a sync with Apple Health.

Because only completed days are counted, the averages change once a day (the first time the shortcut runs after midnight), or when you add entries for a past day.

## Logging a meal

It needs [`ScriptPlate.js`](../ScriptPlate.js) in Scriptable and, for estimates, a device with Apple Intelligence (`Use Model` action).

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
   | `sync` | The 7-day balance is not from today, or meals from a Mac are not in Apple Health yet. On iPhone and iPad, the shortcut continues with the sync. |
   | `done` | Nothing else to do. The widget reads today's totals from the log, without any Health query. |
   | `error` | The meal could not be added to the log. The shortcut shows why and whether the meal is in Apple Health. |

Notes:
- The output type *Dictionary* of `Use Model` keeps the model from wrapping its answer in a code block or adding text.
- The shortcut uses the *Run Script* action of Scriptable 1.8.2 and newer (`UnifiedRunScriptIntent`) with the input type *Dictionary or List (JSON)*. Without an input type, the script starts without any input.
- **Model:** *Cloud Pro* needs iCloud+ with 200 GB or more since iOS 27.3, and Shortcuts neither switches to another model nor lets the shortcut catch the error. So the shortcut asks for the plan at the first estimate and saves the answer (`model` in the store, `cloudPro` in `settings.json`). Without the plan, or if the store does not answer, it uses *Cloud*. The answer can be changed in the app (sliders button).
- **Permissions:** Shortcuts stores *Always Allow* for each action by its UUID. Cherri only writes one if the output of the action is used, so `build.py` adds the missing ones.
- **On a Mac**, the shortcut calls the store through the app ScriptX, which runs Scriptable scripts, instead of Scriptable. You choose a photo file instead of using the camera and type the barcode number. The meal only goes to the log; the sync copies it to Apple Health on the iPhone or iPad later.
- The photo has to be inserted directly into the prompt. A separate *Text* action would turn it into its file name.
- AI estimates from a description or photo can be well off, especially for oil, sauces and portion sizes. Weighing food and using nutrition labels is more accurate.

## Building the shortcut from source

The shortcut is written in [Cherri](https://cherrilang.org): [`ScriptPlate.cherri`](../shortcuts/ScriptPlate.cherri) becomes [`ScriptPlate.shortcut`](../shortcuts/ScriptPlate.shortcut). To change it, edit the `.cherri` file and compile it:

```sh
cd shortcuts
python3 build.py ScriptPlate.cherri
```

[`build.py`](../shortcuts/build.py) needs Cherri, Python 3 and curl (built with Cherri 2.4.0). It compiles the file with Cherri, restores the raw Health parameters (Cherri 2.4 converts them into a format Shortcuts does not accept there), turns the numbers in the Health filters into whole numbers (Cherri writes them as decimals like `4.0`, and iOS then does not recognize the *Weight* filter), adds missing UUIDs, and signs the result. iOS only imports signed shortcuts: on a Mac the script uses the built-in `shortcuts sign` command, on other systems RoutineHub's signing service (HubSign).
The shortcut is in English and German. Shortcuts cannot ask for the language of the device, so it looks at the name of the weekday. Menu items cannot be variables, so each of the two menus is there twice; all other texts are variables.
Cherri has no built-in Health actions yet, so `Find Health Samples`, `Log Health Sample` and `Get Details of Health Sample` are declared as custom actions with their raw Shortcuts parameters at the top of each file.

## The app (`src/app.js`)

It has two parts. `ui()` is the page and runs inside a `WebView`. The rest runs in Scriptable: it reads and writes the files through the store and starts the shortcuts. The page has no access to Scriptable, so it collects its requests in a list. The script fetches the list about five times per second (`App.poll()`) and answers with the complete new state (`App.update()`).

> [!IMPORTANT]
> **Never call `evaluateJavaScript` in the first 1.2 seconds after `present()` in Scriptable (iPhone and iPad). Do not remove or shorten this pause.**

A call during the opening animation can shrink the view to 0x0. The screen then stays black although the script keeps running. This was measured on an iPhone with iOS 27.2.1 in two other scripts with the same structure: 4 of 16 starts were black without the pause, 0 of 12 with it. The pause is right before the polling loop in `src/app.js`. The view itself opens at once, so do not wait *before* `present()`: that only makes the start slower. ScriptX on a Mac does not need the pause and cannot reproduce the problem, so test changes to the start on an iPhone.

- **Layout:** the tabs and the buttons at the bottom are fixed, only `main` in between scrolls. On iPhone and iPad in portrait, the icon (`src/icon.js`) and the title are between *Close* and the share button of Scriptable: the page is below that transparent bar, which iOS reports as a safe area of 60 px or more at the top.
- **Text size:** all sizes are in `rem`. `measure()` reads the text size of iOS (`-apple-system-body`, 17 px by default, at most 34 px here) and sets it for the page. From 22 px on, the class `big` puts things below each other.
- **+ Meal** (iPhone and iPad) starts the shortcut with a `CallbackURL`, and Shortcuts returns to the app afterwards. The app also reloads the log whenever it becomes visible again, because the callback is lost if you switch back by hand.
- **Favorites** go straight to the log with `"health": false`, then the app starts the shortcut with `sync`, which copies them to Apple Health and marks them as synced. If that fails, the meal stays marked as waiting and the next sync copies it. After a sync that was left early, the app waits one minute before it starts another one, so that two runs cannot write the same meal. On a Mac, the meal waits for the next sync on the iPhone or iPad.
- **Weight** takes the same way as a favorite. The app and the widget use it at once. As soon as a later sync has read Apple Health, only the value there counts, so you correct a wrong weight in the Health app.
- **Manual** (iPhone and iPad, on a Mac in the sheet of **+ Meal**) logs typed values like a favorite.
- **Earlier days:** if one is shown, **+ Meal** sends it to the shortcut and **Manual** starts with noon of that day.
- **Deleting** does not ask, but can be undone: `restore` in the store writes the meal again with a higher version.
- **Copy to Apple Health again** (in a meal that counts as copied) puts the meal back on the waiting list. It is meant for meals that are missing in Apple Health; the store cannot check that, so the app asks first.
- **Changes** only affect the log. If the meal is in Apple Health already, the app explains that and opens the Health app. After a move to another day, it asks you to delete the old entry there, because the sync copies the meal to the new day. Typing in other calories removes the estimated range, a portion factor scales it.
- **What should I eat?** lists up to three favorites or meals of the last 7 days that fit into the remaining calories, whole or as a half portion, sorted by how much of the missing protein they cover (`suggest` in the store). *Ask Apple Intelligence* sends what is left and up to 15 known meals to the shortcut, which returns the answer as text. On a Mac, the button asks Claude.
- **Your expenditure** (`ownExpenditure`): average intake − weight change per day × 7,700 kcal. The weight change is the slope of a line through all weights of the last 35 days; the ± value is twice its standard error. It is only shown with at least 8 weights over at least 21 days and meals on at least 80 % of these days. Days that were logged only partly make the result too low.
- **Language** (sliders button): automatic, German or English, stored as `language` in `settings.json` (`null` is automatic: German on a German device, otherwise English). `language()` in the store decides at every start, for app, widget, menu bar and weekly review. The open app switches at once (`App.language()`). The shortcut does not know this setting and uses the language of the device.
- **Goals** (sliders button): deficit or surplus (0–2,000 kcal), protein per kg (0.5–4 g) and an optional target weight. The page checks the values, `saveSettings` writes them to `settings.json` and keeps all other keys. App, widget and menu bar read them the next time they load.
- **CSV**: comma-separated, or with semicolons and decimal commas if the app runs in German.

## On a Mac (`src/mac.js`)

The app [ScriptX](https://github.com/DarthQuintus/ScriptX) (0.8.0 or newer) runs the same script on a Mac. It needs no shortcut. Everything in this section is skipped in Scriptable. Meals only go to the log; the iPhone or iPad copies them to Apple Health with its next sync.

- **+ Meal** opens a dialog: a description, up to three photos (choose, drag or paste) or a barcode number. Claude estimates the values (`new AI("claude")`, set up in ScriptX › Settings › AI), and the description and photos go to Anthropic. A correction such as "the hummus was more like 100 g" continues the same conversation. All values can be changed before logging, and you can enter them without AI. The page scales photos down to 1,600 px and passes them to the script as Base64.
- **Large widget**: up to three buttons for the first favorites. The same favorite counts only once within 10 seconds (`logFavorite` in the store), because the widget shows the result only after a moment.
- **Menu bar**: right-click the tile › *Run Automatically…* › *Show in Menu Bar*. Shows the 7-day balance and what is left, with today's meals and the favorites in the menu.
- **Tools for AI apps**: while the app window is open, the Claude app can use `list_meals`, `stats` and `add_meal` (set up in ScriptX › Settings › AI). `add_meal` always asks for confirmation first. What the tools return goes to the AI app.
- **Weekly review**: add a daily schedule on Sundays in *Run Automatically…*. Every scheduled run sends a notification about the balance, days with enough protein and days more than 500 kcal away from the average. The store calculates these numbers, Claude only writes the text. Without Claude, the notification contains the numbers.

## The data store (`src/store.js`)

The app, the widget and the shortcut use it (see also the [concept](konzept-v2.html), in German).

It keeps a log of single meals in `iCloud Drive/Scriptable/ScriptPlate/`:

| File | Content |
|---|---|
| `meals/2026-12/2026-12-18.iPhone.jsonl` | one meal per line, one file per day and device |
| `weights/2026-12.iPhone.jsonl` | weights entered in the app: `{"id", "t", "kg", "dev"}`, one file per month and device |
| `health.json` | daily values from Apple Health: `{"updated": …, "dev": …, "weight": …, "days": [{"d", "rest", "active", "kcal", "p", "f", "c", "weight"}]}` |
| `sync.iPhone.json`, `sync.iPad.json` | `{"ids": […]}`: meals (`syncId` or else `id`) and weights this device has copied to Apple Health |
| `favorites.json` | favorite meals |
| `settings.json` | `targetDeficit` (kcal per day), `proteinPerKg`, `fatPerKg`, `targetWeight`, `language`, `cloudPro` |

- The log is append-only. A change is a new line with the same `id` and a higher version `v`, a deletion is a line with `"deleted": true`. The highest version wins; if two devices wrote the same version, the later change wins.
- Each device writes only its own files, so iCloud has no conflicts to resolve.
- Open the app once to create the folder, `settings.json` and `favorites.json`.

**In the code:** `createStore()` returns the functions `add`, `logFavorite`, `update`, `resync`, `remove`, `restore`, `addWeight`, `meals`, `totals`, `week`, `budget`, `ownExpenditure`, `review`, `suggest`, `overview`, `pending`, `markSynced`, `saveHealth`, `runSync`, `settings`, `language`, `favorites`, `choices`, `product`, `exportCSV` and a few more.

**From a shortcut:** *Run Script* with the input type *Dictionary or List (JSON)*. `op` is `add`, `update`, `resync`, `delete`, `day`, `week`, `pending`, `synced`, `weight`, `health`, `barcode`, `choices`, `favorites`, `csv`, `model` or `status`:

```json
{"op": "add", "health": true, "meal": {"name": "Muesli", "kcal": 420, "p": 32, "f": 9, "c": 54}}
```

The reply contains `ok` (with `error` if something went wrong), the result, and `runSync`. `runSync` is true if `health.json` is not from today or if meals or weights are waiting to be copied to Apple Health.

**Tests:** [`tests/ScriptPlate-Test.js`](../tests/ScriptPlate-Test.js) covers the store and `src/mac.js`. It runs in ScriptX, in a temporary folder.

## Settings in the script

At the top of `ScriptPlate.js`:

| Constant | Default | Meaning |
|---|---|---|
| `LEVELS_PROTEIN`, `LEVELS_FAT` | see above | limits of the color levels |
| `SCALE_PROTEIN`, `SCALE_FAT` | see above | range of the color scales |

In the widget part (`src/widget.js`): `STALE_HOURS` (26, data older than this is marked orange) and `REFRESH_MIN` (15, requested update interval in minutes).

An update replaces the script, so note your changes first. Your goals and the language are set in the app, stored in `settings.json`, and stay.

## Notes and limitations

- Calorie values are estimates. The Apple Watch can be noticeably off on expenditure, and food logs are rarely complete. The most reliable check is your weight trend over several weeks.
- The shortcut cannot detect partially logged days. They lower the average intake.
- If the watch was not worn for part of a day, resting energy for that day is too low as well.

