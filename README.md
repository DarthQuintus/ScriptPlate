# 🔥 ScriptPlate

**See at a glance whether you are in a calorie deficit – right on your home screen, without opening an app.**

Log a meal in seconds: **describe it or snap a photo**, and Apple Intelligence estimates calories and macros and saves them to Apple Health. Packaged food works by **barcode**, and meals you eat often with one tap. The widget updates right away.

<p align="center">
  <img src="docs/widget-medium.png" width="480" alt="Medium widget showing a 7-day calorie balance, rated macros with color scales and today's totals">
  <br>
  <sub>Medium widget (example values)</sub>
</p>

## What the widget shows

- **Calorie balance of the last 7 days:** eaten vs. burned, as an average deficit (green) or surplus (orange) per day
- **Macros:** protein, fat and carbs, with color scales for protein and fat (goal: *lose fat, build muscle*)
- **Today:** what you have eaten so far today, in gray
- **Left for today:** how many calories and how much protein you can still eat to reach your goal

## What the app shows

ScriptPlate is also a small app inside Scriptable:

<p align="center">
  <img src="docs/app-today.png" width="240" alt="Today: 7-day balance, calories left and the meals of the day">
  <img src="docs/app-history.png" width="240" alt="History: balance per day and weight of the last 30 days">
  <img src="docs/app-goals.png" width="240" alt="Goals: planned deficit, protein goal and target weight">
  <br>
  <sub>Today, History and Goals (example values)</sub>
</p>

- **Today:** your balance, what is left to eat, and every meal with its values. Tap a meal to change it, swipe left to delete it.
- **History:** balance and weight of the last 30 days, a button to log your weight, and your real calorie expenditure, calculated from your weight trend
- **Favorites:** log a meal again with one tap
- **What should I eat?** suggests meals that fit into what is left for today
- **Goals:** your planned deficit, protein goal and target weight
- **CSV export** of all meals and daily values

All data comes from **Apple Health** and your own entries. No accounts, no extra app servers.

On a **Mac**, the same script runs in the free app [ScriptX](https://github.com/DarthQuintus/ScriptX), see [step 7](#7-optional-use-it-on-a-mac).

---

## Before you start

| You need | Why |
|---|---|
| An iPhone | Health data is read on the iPhone. An iPad works as well. |
| The free app **Scriptable** | It runs the app and the widget. You do **not** need to know how to code. |
| Meals logged in Apple Health | Easiest with the included shortcut (step 4). Without food data the widget has nothing to show. |
| For the AI meal logging: an iPhone with **Apple Intelligence** (iPhone 15 Pro or newer, iOS 26) | The shortcut uses Apple's built-in AI model. |
| Optional: your weight in Apple Health | Used for the protein goal and to rate protein and fat per kg. You can also enter it in the app. |

> **Why two parts (shortcut + Scriptable)?**
> Only Apple Shortcuts can read your Health data. The shortcut fetches the numbers, Scriptable shows them in the app and the widget.

---

## Installation (about 5 minutes)

### 1. Install Scriptable
[**→ Scriptable on the App Store (free)**](https://apps.apple.com/app/scriptable/id1405459188)
Open the app once afterwards, so its folder in iCloud Drive is created.

### 2. Add the script
App, widget and shortcut share one script. Choose one of the two ways:

**a) Save the file** (no copying)
1. Open [**ScriptPlate.js**](ScriptPlate.js) on your iPhone and tap the **download** button.
2. Tap **Share** → **Save to Files** → **iCloud Drive › Scriptable** → **Save**.

**b) Copy and paste**
1. Open [**ScriptPlate.js**](ScriptPlate.js) on your iPhone, tap **Raw**, select all and copy.
2. In Scriptable, tap **+** at the top right, paste the text and name the script `ScriptPlate`.

Run **ScriptPlate** once in Scriptable. The app opens and creates the folder `ScriptPlate` for your data in iCloud Drive. The name of the script must be exactly `ScriptPlate`, the shortcut looks for it.

To put the app on your home screen, long-press the script and choose **Add to Home Screen**. App and widget use the language of your device (English or German).

### 3. Add the shortcut
The shortcut connects ScriptPlate with Apple Health, on iPhone and iPad.

1. Open [**ScriptPlate.shortcut**](shortcuts/ScriptPlate.shortcut) and tap the **download** button (or **View raw**).
2. Open the downloaded file (Safari downloads or the Files app) and tap **Add Shortcut**. Keep the name **ScriptPlate**.
3. Open **Settings › Apps › Shortcuts › Advanced** and turn on **Allow Sharing Large Amounts of Data**, on each device. The shortcut passes about 200 daily values from Health to Scriptable, and iOS blocks that otherwise. The setting applies to all your shortcuts.
4. **Run it once by hand** and choose **Sync with Apple Health**. Tap **Allow** when it asks for access to Health and Scriptable.

Coming from an older version? Choose `ScriptPlate` in your widget. Then you can delete the shortcuts **Nutrition Tracking**, **Plate Sync**, **Plate Ideas** and **Kcal Deficit**, the scripts `ScriptPlate-Store`, `ScriptPlate-Widget` and `Kcal-Widget`, and the file `kcal.json`.

### 4. Log your meals ⭐
Run the shortcut **ScriptPlate** → choose **Text**, **Photo**, **Text + Photo**, **Barcode** or **Favorite or recent** → check the values → tap **Yes** or another portion size.
Calories and macros go to Apple Health, and the widget stays up to date. The first meal of the day takes a little longer, because the shortcut then updates the 7-day average.

To fill your favorites, choose **Yes, and save as favorite** when you log a meal.

On the first run, allow access to the camera, Apple Intelligence, Health and Scriptable.

> 💡 **Tip:** Add the shortcut to your home screen or to the Action Button – then logging a meal takes about 10 seconds.

<details>
<summary>Alternative: you already use a food tracking app (e.g. Yazio, MyFitnessPal, Lose It)</summary>

That works too, as long as the app writes to Apple Health (check: **Health app → your profile → Apps → your food app → turn on Dietary Energy, Protein, Total Fat and Carbohydrates**).

Because your app does not start the sync, let an automation do it:
1. Open Shortcuts → **Automation** → **+** → **App**.
2. Choose your food app, select **Is Closed** and **Run Immediately**.
3. Choose the shortcut **ScriptPlate** as the action, tap the arrow next to it and enter the text `sync` as **Input**.

The 7-day balance then includes your app's data. The values for **today** only include meals logged with ScriptPlate.

Do not use a time-of-day automation: Health data cannot be read while the iPhone is locked, so it often fails.
</details>

### 5. Place the widget
1. Long-press an empty spot on the home screen → **Edit** → **Add Widget**.
2. Search for **Scriptable** and choose the **medium** size (small, large and lock screen widgets work too).
3. Long-press the new widget → **Edit Widget**:
   - **Script:** `ScriptPlate`
   - **When Interacting:** `Open App`

🎉 **Done!** From now on the widget updates every time you log a meal.

### 6. Use the app
Tap the widget or run **ScriptPlate** in Scriptable. **+ Meal** opens the shortcut and returns to the app afterwards.

> **Changing meals:** Scriptable cannot change what is already in Apple Health. If you correct or delete such a meal, the app reminds you to do the same in the Health app.

### 7. Optional: use it on a Mac

<p align="center">
  <img src="docs/app-mac.png" width="420" alt="Logging a meal on a Mac: description, photo and the button Estimate with Claude">
</p>

1. Install [**ScriptX**](https://github.com/DarthQuintus/ScriptX) (0.8.0 or newer). It runs Scriptable scripts on a Mac and shows **ScriptPlate** from your iCloud Drive.
2. For AI estimates, set up Claude in ScriptX under **Settings › AI**. Without it, you can enter values yourself, type a barcode number or use your favorites.
3. Optional: give it its own icon. Download [docs/icon.png](docs/icon.png) and drag it onto the icon of the script in ScriptX.

You do not need the shortcut on the Mac. A Mac has no Apple Health, so your iPhone or iPad copies the meals there with its next sync.

Right-click **ScriptPlate** in ScriptX › **Run Automatically…** for two extras:
- **Show in Menu Bar:** balance, what is left, today's meals, and your favorites to log with one click
- **A daily schedule, only on Sundays:** a short weekly review as a notification

The large desktop widget has buttons for your first three favorites. While the app is open, the Claude app can also read your meals and log new ones, after you confirm each one (details in [docs/TECHNICAL.md](docs/TECHNICAL.md#on-a-mac-srcmacjs)).

---

## Adjust it to you

Tap the **sliders button** at the top right of the app to set your **goals**:

| Setting | Default | Meaning |
|---|---|---|
| Deficit or surplus | 500 kcal deficit | planned calories per day below or above your expenditure (0 = keep your weight) |
| Protein goal | 2 g/kg | protein per kg body weight |
| Target weight | empty | optional: rate protein and fat, and set the protein goal, based on this weight |

The app shows right away what that means per day. The goals are saved in iCloud Drive and apply to all your devices.

The widget takes your average expenditure, subtracts the planned deficit and what you have eaten today, and shows the rest, e.g. **660 left · P 54 g**. The second number is the protein you still need.

The language and the color levels for protein and fat are at the top of the script – see [docs/TECHNICAL.md](docs/TECHNICAL.md#macro-rating).

---

## Problems?

| What you see | Solution |
|---|---|
| "No data yet – open the app ScriptPlate and log a meal." | Log a meal, or run the shortcut and choose **Sync with Apple Health** (step 3). |
| "ScriptPlate did not answer" | Check that script and shortcut are named exactly `ScriptPlate`. |
| No "left" line in the widget | Open the app and check your goals. If the app reports a problem with `settings.json`, delete this file in iCloud Drive › Scriptable › ScriptPlate and set the goals again. |
| On a Mac: "Claude is not ready" | Open ScriptX › **Settings › AI**, it shows what is missing. |
| "This action is trying to share … Health items, which is not allowed." | Turn on **Allow Sharing Large Amounts of Data** (step 3). |
| "No weight – …" | Add your weight in Apple Health or log it in the app under **History**. |
| Intake or macros show 0 or "–" | Apple Health has no food data for the last 7 days. If you use a food app, check that it may write to Health. |
| "Updated" time is orange | The data is older than 26 hours. Log a meal or choose **Sync with Apple Health** in the shortcut. |
| Today's values show 0 after midnight | Normal – a new day has started. |
| The widget does not refresh, or a meal from another device is missing | iOS decides when widgets are redrawn, and iCloud needs a moment to copy the log. Tap the widget to load the latest data. |
| The app shows "waiting" next to a meal, or entries are not in Apple Health | They have not been copied yet. Tap **Copy now** on the iPhone or iPad. A Mac has no Apple Health, so its entries wait for the next sync on one of them. |
| "Your expenditure" shows no value | It needs at least 8 weights over 3 weeks in Apple Health, and meals on most days. |
| Something else | [Open an issue](../../issues) and describe what you see (a screenshot helps). |

---

## Privacy

There are no servers and no tracking in this project. The numbers and your meal log are stored in small files in your iCloud Drive.
The AI meal estimate runs through Apple Intelligence – on the device or on Apple's Private Cloud Compute.
On a Mac, estimates and the weekly review use Claude: your descriptions, photos and the numbers they need go to Anthropic. If you let the Claude app use the tools of ScriptPlate, what they return goes there as well.
If you scan a barcode, its number is sent to [Open Food Facts](https://world.openfoodfacts.org), a free and open food database (data under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)).

## Important note

The widget shows estimates. Calorie burn measured by the Apple Watch and AI estimates of meals can be noticeably off – the most reliable check is your weight trend over several weeks.
This project is **not medical or nutritional advice** and not a medical device. Talk to a doctor or registered dietitian before changing your diet, especially if you have health conditions.

This is an independent project, not affiliated with or endorsed by Apple or the developer of Scriptable. Apple Health, Shortcuts, iCloud and Apple Intelligence are trademarks of Apple Inc.

---

**For developers:** how the shortcuts and the script work together, the exact calculation, the macro rating with sources and how to build the shortcuts from source: [**docs/TECHNICAL.md**](docs/TECHNICAL.md)

**License:** [MIT](LICENSE) © 2026 Anton Angierski
