<div align="center">

**English** · [Deutsch](README.de.md)

<img src="docs/icon.png" width="128" alt="ScriptPlate icon: two braces on fire">

# ScriptPlate

**Your calorie balance on the home screen. Logging a meal takes seconds.**

[**⬇︎ Get the script**](../../releases/latest/download/ScriptPlate.js) · [**⬇︎ Get the shortcut**](../../releases/latest/download/ScriptPlate.shortcut) · [What's new?](../../releases)

iPhone, iPad and Mac · runs in the free app Scriptable · English and German

</div>

![The app with its three tabs Today, History and Favorites](docs/bilder/app.png)

<div align="center"><sub>All pictures show example values.</sub></div>

## What is ScriptPlate?

You describe a meal, take a photo or scan a barcode. ScriptPlate estimates calories and macros, saves them to Apple Health and shows what is left
for today. The widget tells you whether you were in a deficit over the last 7 days.

It consists of **one script and one shortcut**. The script is the app and the widget and runs in [Scriptable](https://scriptable.app)
([App Store](https://apps.apple.com/app/scriptable/id1405459188)). The shortcut connects it with Apple Health and Apple Intelligence, which only Shortcuts can do.
There is no account and no server, your data stays in your iCloud Drive.

On the Mac, the same script runs in [**ScriptX**](https://github.com/DarthQuintus/ScriptX) and can do [a few things there](#on-the-mac-with-scriptx) that Scriptable can't.

## What do you get?

- 📝 **Many ways to log.** Text, photo, both together, barcode, favorite, or typed values without any AI.
- 🎯 **What is left for today.** Calories and protein, calculated from your real expenditure and your goal.
- 🔥 **7-day balance.** Eaten against burned as a daily average, so a single day doesn't throw you off.
- 🌈 **Rated macros.** Protein and fat in g per kg body weight on a color scale from red to green.
- 💡 **What should I eat?** Suggests favorites and recent meals that fit into the rest of the day, or asks the AI.
- 📈 **30 days of history.** Balance per day, weight trend, protein and your own expenditure compared with the Apple Watch.
- ⭐ **Favorites.** Meals you eat often, logged again with one tap.
- 🧩 **Widgets in every size,** also for the lock screen.
- 📤 **Your data is yours.** Export everything as CSV.

![Widgets: small, medium and lock screen](docs/bilder/widgets.png)

## Install

You need an iPhone or iPad with Scriptable 1.8.2 or newer. AI estimates also need **Apple Intelligence** (for example iPhone 15 Pro or newer, with iOS 27). Without it, you can use barcodes,
favorites and typed values.

**1. Install Scriptable** from the [App Store](https://apps.apple.com/app/scriptable/id1405459188) and open it once. This creates its folder in iCloud Drive.

**2. Add the script.** Open [ScriptPlate.js](ScriptPlate.js) on your iPhone, tap the download button and save the file to **iCloud Drive › Scriptable**.
Then run **ScriptPlate** once in Scriptable. The name must be exactly `ScriptPlate`.

**3. Add the shortcut.** Open [ScriptPlate.shortcut](shortcuts/ScriptPlate.shortcut), tap the download button, open the file and choose **Add Shortcut**. Keep the name **ScriptPlate** here, too.

**4. Allow access to Health.** Turn on **Settings › Apps › Shortcuts › Advanced › Allow Sharing Large Amounts of Data**, on each device.
The shortcut passes about 200 daily values to Scriptable, and iOS blocks that otherwise. The setting applies to all your shortcuts.
Then run the shortcut once, choose **Sync with Apple Health** and tap **Allow** when it asks.

**5. Place the widget.** Long-press the home screen › **Edit** › **Add Widget** › **Scriptable**. Long-press the new widget › **Edit Widget** and choose
`ScriptPlate` as the script and `Open App` for **When Interacting**.

**Tip:** Put the shortcut on the Action Button or your home screen. The app can go there as well: long-press the script in Scriptable › **Add to Home Screen**.

<details>
<summary>Other way to add the script: copy and paste</summary>

Open [ScriptPlate.js](ScriptPlate.js), tap **Raw**, select all and copy. In Scriptable, tap **+**, paste the text and name the script `ScriptPlate`.
</details>

<details>
<summary>You come from an older version</summary>

Always replace both: first the script (step 2), then the shortcut (delete the old one, step 3). Your meals, favorites and goals stay.
iOS asks for permissions once more for the new shortcut, choose **Always Allow**.

Choose `ScriptPlate` in your widget. Then you can delete the shortcuts **Nutrition Tracking**, **Plate Sync**, **Plate Ideas** and **Kcal Deficit**,
the scripts `ScriptPlate-Store`, `ScriptPlate-Widget` and `Kcal-Widget`, and the file `kcal.json`.
</details>

<details>
<summary>You already use another food app (e.g. Yazio, MyFitnessPal, Lose It)</summary>

That works if the app writes to Apple Health (**Health app → your profile → Apps → your food app**: turn on Dietary Energy, Protein, Total Fat and Carbohydrates).
An automation then starts the sync:

1. Shortcuts → **Automation** → **+** → **App**.
2. Choose your food app, **Is Closed** and **Run Immediately**.
3. Choose the shortcut **ScriptPlate**, tap the arrow next to it and enter `sync` as **Input**.

The 7-day balance then includes the data of your app. The values for **today** only include meals logged with ScriptPlate.
A time-of-day automation is unreliable, because Health data cannot be read while the iPhone is locked.
</details>

## Log a meal

Tap **+ Meal** in the app or run the shortcut directly:

| Way | What happens |
|---|---|
| **Text** | You describe the meal, Apple Intelligence estimates calories, macros and ingredients. |
| **Photo** or **Text + Photo** | The same with a picture. A short description makes the estimate better. |
| **Barcode** | Values come from [Open Food Facts](https://world.openfoodfacts.org), you only enter the grams. |
| **Favorite or recent** | Your favorites and the meals of the last 7 days, without AI. |
| **Manual** (button in the app) | You type in the values yourself. |

Before anything is saved, you see the values and can choose **× ½, × 1½ or × 2**, change the name or save the meal as a favorite.
The first meal of the day takes a little longer, because the shortcut then updates the 7-day balance as well.

**Forgot a meal?** Go back to that day in the app. **+ Meal** and **Manual** then log for that day.

## The app

![Edit a meal, What should I eat? and the settings](docs/bilder/sheets.png)

- **Today:** Tap a meal to change its name, portion, values, time or ingredients. Swipe left to delete it, which you can undo. A green dot means the meal is in Apple Health, an orange one
  that it still has to be copied. **±** shows how uncertain an estimate is.
- **What should I eat?** Up to three meals that fit, sorted by how much of the missing protein they cover. **Ask Apple Intelligence** gives you new ideas.
- **History:** Drag across the bars to see a single day. Below are weight, protein and **Your expenditure**, which is calculated from your weight trend and shows how far off the watch is.
  You can log your weight and export the CSV file here as well.
- **Favorites:** **+** logs a meal right away. Tap the meal itself to choose a portion first.
- **Goals:** Tap the sliders button at the top right.

| Setting | Default | Meaning |
|---|---|---|
| Deficit or surplus | 500 kcal deficit | per day, 0 keeps your weight |
| Protein goal | 2 g/kg | per kg body weight |
| Target weight | empty | if set, the protein goal and the ratings use it instead of your current weight |
| Language | automatic | automatic, German or English |
| Apple Intelligence model | the shortcut asks | Cloud Pro needs iCloud+ with 200 GB or more, Cloud works without a subscription |

The goals apply to all your devices. The shortcut always uses the language of the device.

## On the Mac with ScriptX

Scriptable isn't available on the Mac. [**ScriptX**](https://github.com/DarthQuintus/ScriptX) runs the same script from the same iCloud folder, so there is nothing to copy and no shortcut to install.
ScriptPlate notices where it is running and turns on extras that **only exist in ScriptX**:

![On the Mac: describe a meal, check the estimate of Claude, large widget with buttons](docs/bilder/mac.png)

- 🤖 **Estimates with Claude.** Describe the meal, drag in up to three photos or paste them with ⌘V. If something is wrong, write a correction such as “The hummus was more like 100 g”, and Claude estimates again.
- 🧩 **A desktop widget with buttons.** The large widget logs your first three favorites with one click, without opening the app.
- 📊 **In the menu bar.** Balance and what is left are always visible. The menu shows today's meals and logs favorites:

  ```
  🔥 −392 · 670 left
  ─────────────────────────────────────
  Today: 1,225 of 1,895 kcal
  83 g protein left
  ─────────────────────────────────────
  07:45  Oats with skyr and berries · 380 kcal
  12:30  Lentil curry with rice · 640 kcal
  16:10  Protein bar · 205 kcal
  ─────────────────────────────────────
  Log                                 ▸
  Open ScriptPlate
  ```

- 📬 **Weekly review.** A notification with your balance, the days with enough protein and unusual days. Claude writes the text, the script does the math.
- 🛠️ **Tools for the Claude app.** Ask “How much protein did I eat this week?” or “Log a cappuccino” in the Claude app. It can read your meals and averages and add meals while ScriptPlate is open. Every new meal needs your confirmation.

**Set it up:**

1. [Install ScriptX](https://github.com/DarthQuintus/ScriptX#install) (0.8.0 or newer). **ScriptPlate** shows up by itself if your scripts are in iCloud Drive.
2. For AI, set up Claude under **Settings › AI**. This needs a Claude subscription and Claude Code, but no API key. For the Claude app, also choose **Tools for AI apps (MCP)** there.
3. Right-click the ScriptPlate tile › **Run Automatically…**: turn on **Show in Menu Bar**, or add a daily schedule only on Sundays for the weekly review.
4. Widget: right-click the desktop › **Edit Widgets …** › **ScriptX**, then choose `ScriptPlate` and the large size.
5. Optional: drag [docs/icon.png](docs/icon.png) onto the icon of the script to give it its own icon.

ScriptX has to be running for the widget, menu bar and schedule. Without Claude, typed values, barcode numbers and favorites still work.

| | iPhone and iPad (Scriptable) | Mac (ScriptX) |
|---|---|---|
| Log meals | with the shortcut | directly in the app |
| AI | Apple Intelligence | Claude |
| Barcode | camera | type in the number |
| Apple Health | reads and writes | not available: your iPhone or iPad copies the meals with its next sync |
| Widget | home and lock screen | desktop, the large one with buttons |
| Menu bar, weekly review, tools for the Claude app | – | ✓ |

## Good to know

- **Changing meals:** Scriptable cannot change what is already in Apple Health. If you correct or delete such a meal, the app reminds you to do the same in the Health app.
- **Estimates are estimates.** AI and watch can be noticeably off. Your weight trend over several weeks is the most reliable check.
- **Widget updates:** iOS decides when a widget is redrawn. Tap it to load the latest data.
- **No medical advice:** ScriptPlate is not a medical device. Talk to a doctor or registered dietitian before changing your diet, especially if you have health conditions.

<details>
<summary><b>Something doesn't work?</b></summary>

| What you see | Solution |
|---|---|
| "No data yet – open the app ScriptPlate and log a meal." | Log a meal, or run the shortcut and choose **Sync with Apple Health**. |
| "ScriptPlate did not answer" | Check that script and shortcut are named exactly `ScriptPlate`. |
| "This action is trying to share … Health items, which is not allowed." | Turn on **Allow Sharing Large Amounts of Data** (step 4). |
| No "left" line in the widget | Open the app and check your goals. If it reports a problem with `settings.json`, delete this file in iCloud Drive › Scriptable › ScriptPlate and set the goals again. |
| "No weight – …" | Add your weight in Apple Health or log it in the app under **History**. |
| Intake or macros show 0 or "–" | Apple Health has no food data for the last 7 days. If you use a food app, check that it may write to Health. |
| "Updated" time is orange | The data is old. Log a meal or tap **Sync now** in the app. |
| A meal from another device is missing | iCloud needs a moment to copy the log. |
| A meal keeps its orange dot | Tap **Sync now** on the iPhone or iPad. |
| "Your expenditure" shows no value | It needs at least 8 weights over 3 weeks, and meals on most days. |
| A meal for an earlier day lands on today | Your shortcut is older than the script. Delete it and add it again (step 3). |
| The AI estimate stops with an error | Cloud Pro does not work without iCloud+ with 200 GB or more. Choose **Cloud** in the settings of the app. |
| iOS asks for Health again at every meal, or the shortcut shows "Use the new Run Script action" | Your shortcut is outdated. Delete it and add it again (step 3). |
| On the Mac: "Claude is not ready" | ScriptX › **Settings › AI** shows what is missing. |

Something else? [Open an issue](../../issues) and describe what you see.
</details>

## For developers

How script and shortcut work together, the exact calculation, the macro rating with its sources, and how to build both from source: [docs/TECHNICAL.md](docs/TECHNICAL.md).
How a script uses AI, the menu bar or widget buttons in ScriptX is explained in the [guide for script authors](https://github.com/DarthQuintus/ScriptX/blob/main/docs/scripting.md).

## License and privacy

ScriptPlate is licensed under the [MIT License](LICENSE), © 2026 Anton Angierski. It has no server and no tracking. Meals and daily values are in small files in your iCloud Drive. Only this leaves them:

- **Apple Intelligence** (iPhone and iPad): descriptions, photos and questions are processed on Apple's Private Cloud Compute. The shortcut asks once whether you have iCloud+ with 200 GB or more: then it uses the model Cloud Pro, otherwise Cloud. You can change this in the settings of the app.
- **Claude** (Mac, only if you set it up): descriptions, photos and the numbers it needs go to Anthropic, and so does what the Claude app reads with the tools.
- **Barcodes:** the number goes to [Open Food Facts](https://world.openfoodfacts.org), a free food database (data under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)).

---

<sub>ScriptPlate is an independent project and not affiliated with Apple, Anthropic or the developer of Scriptable. Apple Health, Apple Intelligence, Apple Watch, iCloud and Shortcuts are trademarks of Apple Inc.</sub>
