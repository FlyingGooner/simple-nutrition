# Fitness buddy – how to use the app

The same text is in the app under **Settings → General → Help and manual** when English is chosen. Help is built from this file with `tools/build-help.ps1` – edit only here (Swedish: `MANUAL.md`).

## Get started
- Habits come first: tap ✅ On plan, 🍰 Cheat or ⏭️ Skipped for each meal in Today. Calories are a support when you want to count your basic meals.
- Under **Settings → Habits** you write your plan (shown at the top of Today), set the limit for a successful day and change meals and reasons.
- Moving from Follow the plan: see **Move from Follow the plan** below.

## Why your data is safe here
- This app holds your weight, habits, what you eat and how often you cheat. That should not end up with a company, an advertiser or a hacker.
- **No server to hack.** Most big leaks happen when a company's database with millions of users' data is hacked. There is no such database here: your data is only in your phone. Anyone who wants it has to get into your particular phone.
- **Nothing to sell.** Many free apps – and paid ones too – make money from your data or share it with partners for ads and analytics. This app has no account, no analytics, no ads and no trackers. The browser also technically blocks every request out, so the data cannot be sent anywhere, not even by mistake.
- **Locked backup.** The backup file is encrypted with AES-256 and your password. If you put it in the cloud, the cloud service only sees unreadable data.
- **Open code.** All the code is public on GitHub and can be reviewed by anyone.
- **Honestly: nothing is 100 % safe.** What remains is your own phone – lock it with a code and keep it updated – a weak backup password, and that the app's code on GitHub Pages is not changed by someone unauthorised. But for this kind of data there is no safer practical way than never letting it leave the phone.

## Habits
- Empty meals are shown as one line – tap the line to see the buttons and Food. Tap the outcome for the meal. Tap the same one again to remove it.
- With 🍰 Cheat: choose a reason (e.g. Eating out or Craving) and add a short note if you like. With Snacks or Eating out you can choose how much (e.g. A little ≈ 250, a Magnum) – the kcal are then logged in the meal. Tap again to remove.
- Filled-in meals are folded into one line (choice, dish and kcal) – tap the line to change it. 🍰 Cheat without a reason stays open until a reason is chosen.
- **+ Extra cheat** logs snacks between meals. Choose how much right away: A little ≈ 250 · Medium ≈ 500 · A lot ≈ 950 – it is saved and the card folds. To enter exactly what it was, tap **+ Choose food or dish** and pick from the same menu as for food (e.g. crisps or a cinnamon bun). Tap the line to change it.
- Adherence = followed meals divided by followed + cheats. Skipped does not count. A day is successful when it reaches your limit (80 % to start with). 🔥 shows successful days in a row.

## Training
- Tap **+ Workout** and choose a type. Push, Pull and Legs can be combined – Push + Pull counts as one session. Running and Intervals are logged with distance (km) and time (e.g. 28:30).
- A saved workout is shown as a line. Tap it to delete the workout.
- Under **Settings → Training** you change the workout types and set goals per week. The goals show on the button in Today and in Week.

## Food and calories
- Tap the calorie card at the top of Today to see **everything you ate today**: one row per food or dish with amount, meals, kcal and protein/carbs/fat. The same thing from several meals is merged, e.g. *Protein pudding ×2 · breakfast, snack*. A dish (▾) unfolds to its ingredients with the amount and kcal you ate. **📋 Copy to check with AI** at the bottom shares the day as text (or copies it) – paste it into e.g. Gemini, and it works out the same day and compares with the app's numbers.
- Under each meal there is the line **🥗 Food**. If the meal is empty, one tap on the line opens Add food directly; if it has food, the line folds out the food and **+ Add food**. When food is logged the line shows **✅ Food** and the meal's kcal for the day.
- Swipe left or right to switch between **Recent**, **Foods**, **Dishes** and **Quick picks**.
- Under **Foods** you search, e.g. milk. Choose a variant (Light, Medium …) and an amount. The natural unit is preselected (pc, slice, piece or dl); solid foods can also be entered in grams and drinks in dl or ml. If you change unit the number is converted, and the line shows e.g. "2 pc (90 g) · 150 kcal". Measures are approximate. Show more searches the whole Swedish Food Agency list (names in Swedish).
- **Mince, dairy and fats** have quick picks for the common fat levels in the shop, e.g. Light 0.5 % / Medium 1.5 % / Standard 3 % for milk and Light 40 % / Medium 60 % / Regular 75 % / Household 80 % / Butter 80 % for butter and margarine. Below the buttons you see examples (e.g. Bregott). To choose exactly: tap **Set exact fat content** to show a slider (for mixed mince also the share of beef and pork), with kcal, protein, carbs and fat per 100 g. Common fat levels use the Swedish Food Agency's own values; in between, the values are calculated. An exact choice you have logged is remembered for next time.
- If you have eaten the food or dish before, the amount is already filled in with what you chose last time (shown under Last time) – usually it is enough to tap Add.
- **Quick picks:** when you do not know exactly. Home-made: Light ≈ 450, Standard ≈ 650, Heavy ≈ 850 kcal. Eating out: Light ≈ 700, Standard ≈ 1,000, Heavy ≈ 1,400 kcal. Breakfast: Light ≈ 250, Standard ≈ 400, Heavy ≈ 650 kcal. One tap logs it. If you pick Light when eating out the meal can still be ✅ on plan – you decide. Own estimate: fill in kcal, and preferably protein, carbs and fat, when you already know roughly what the dish contains. It is saved under Recent. Tip: photograph the plate and ask the AI on your phone (e.g. Gemini or Apple Intelligence) to estimate the values. It is never exact from a photo, but often close enough – and closer than a standard estimate, since it is about your plate.
- **Standard estimates:** common foods and dishes have an approximate value. Enter a number or a weight. If you want exact values, add the food under Own products.
- **can drained** means drained weight: a can of kidney beans is 400 g with liquid but about 230 g beans – it is the beans that count.
- Under **Recent** you log something you have eaten before with one tap, or tick several and tap **Add**. If a meal has exactly the same foods as the last time it was ✅ on plan (the amounts do not matter) and you have not chosen anything yet, ✅ is filled in right away. If you tick one or more, the bar at the bottom offers **Add**, **✅ On plan** or **🍰 Cheat**: the food is added, the meal gets that choice and folds up. With 🍰 the reason from last time is used if the foods had the same reason; otherwise you pick it on the meal. **Copy yesterday's food** fills an empty day with yesterday's food.
- **Select several:** hold your finger on a food entry until it is selected and tap more. **Copy** adds them to a day you choose, in the same meal or another one (e.g. today for lunch), with the same amount, **Delete** removes them. Undo is available right afterwards. ✕ or Back ends.
- Tap an entry to change the amount, move it to another meal or delete it.
- There is no calorie goal to start with – the app just shows the day's total. If you want a goal, set it under **Settings → Calories → Calorie goal** (empty = no goal), and likewise optional goals for protein and carbs.

## Dishes
- Build your own dishes under **Settings → Calories → My dishes → + New dish**. Add the ingredients in grams (raw weight).
- Choose **Per portion** if the recipe is for one portion, or **Whole batch** and the number of portions, e.g. bolognese with 500 g beef mince split into 5.
- Ideally weigh the whole cooked dish and fill in the **cooked weight** – then you can log in grams, which is most exact.
- Log under **Add food → Dishes**: portions (½, 1, 2 …), share of the batch (e.g. 1/5) or grams of the cooked dish.
- **Save a meal as a dish:** open 🍽 Food and tap **+🍲 Save as dish**, e.g. breakfast with 100 g yoghurt and 100 g granola. Give the dish a name and save.
- If you change a dish later, days already logged are not affected.
- **🛒 Copy as shopping list** in a dish shares or copies the ingredients, one per line (e.g. 500 g Minced beef). Paste them under Import text in Shopping buddy.

## Own products and search words
- If a food is missing: add it under **Own products** with kcal, protein, carbs and fat per 100 g from the package, and preferably a measure (e.g. 1 pc = 40 g).
- Edit a product with ✎. Days already logged are not affected.
- If the search does not find what you mean: choose the food and tap **Save your own search word**. The word then shows that food first.
- The search tolerates small typos (e.g. chikcen) and shows foods you logged recently first.

## Change day
- Use ◀ ▶ or swipe left/right. Tap the date, ↩ Back to today or the Today tab to go back to today.
- Back closes what is open (Add, a dish, a dialog) and then goes back through the tabs you have visited. The app closes only where you started. Back does not change day.
- 🗑 Clear the day removes the day's habits, food, workouts and weight. Undo is available for a few seconds afterwards.

## Weight
- Tap **+ Weight** at the bottom of Today and drag the slider (± 0.1 per step), ideally in the morning. Tap the weight again to change it, or **Delete** to remove it (Undo is available for a few seconds). The trend uses a 7-day average, so single days matter little.
- **Weight goal:** under **Settings → Calories → Weight goal** you enter a **pace per week** (required) and optionally a **goal weight**, e.g. 0.5 kg/week towards 95 kg. The pace is in kg or in percent of your weight (percent follows your weight as it drops). The calorie goal is what you actually burn – calculated from the food you log and how your weight changes over time – minus the deficit for the pace, so it adjusts to how things go in practice. The forecast shows when you reach the goal weight. The pace may be at most 1 % of your weight per week (0.8 kg at 80 kg). The limit accounts for your weight dropping, so 1 % gets a little smaller every week. The goal, the pace and your pace over the last 4 weeks are shown in Trend and Week. The **forecast** uses your actual weight trend (last 4 weeks, at least 4 weigh-ins over 10 days) to work out when you will likely reach the goal, shows the goal's pace and your actual kg per week, and tells you whether you are ✅ on track (within a week), 🚀 ahead, ⚠️ behind or whether the trend is going the wrong way. The pace is also converted to roughly kcal per day (1 kg ≈ 7,700 kcal). The same calculation is shown in green under your weight in Week, History and Trend: the weight change as a rough calorie deficit (or surplus) per day.
- **Week and Month – the period vs the one before:** below the weight is how much your weight changed during the week or month and during the previous one, e.g. "December −1.2 kg · November −2.0 kg" or "wk 49 −0.5 kg · wk 48 −0.8 kg". A period counts from the last weigh-in before it to the last one in it. The big number on the right is this period's change.
- **The boxes under the date (Day):** 🔥 successful days in a row, 🏁 the change since the starting weigh-in and ⚖️ the change vs the same day the week before with ✅ if the weekly goal is met or 🟠 and how much is missing.
- **Starting weigh-in:** under **Settings → Calories → Starting weigh-in** you choose, from the list of your weigh-ins (newest first), the one you started with. Day then shows a box under the date, e.g. "−3.4 kg 🏁 since 1/11", and the Weight card in Week and Month shows "🏁 −3.4 kg since start 1/11" – counted to the latest weigh-in in the day, week or month you are looking at. In Trend the weight curve starts at the starting weigh-in.
- **Trend – the weeks vs the pace:** with a weight goal, Trend shows the goal pace (e.g. 🎯 −0.5 kg/wk towards 95 kg) and one box per week for the last 6 weeks (since the start if you chose a starting weigh-in): the week's change vs the week before, counted per week as in Week, with ✅ if the pace was kept and 🟠 if not. Below the boxes: how many weeks kept the pace, the trend in kg per week and when you reach the goal weight at this trend compared with the plan.
- **Total expenditure** (Trend): the app calculates how much you burn per day from what you logged and how your weight changed over the last 4 weeks. The first 3 days after you started logging do not count, since weight then drops mostly from water. Otherwise it is calculated from day one but shown as a range until there is enough data. The **quality** (0–100 %) is decided by the data itself: how noisy the weight is, how many days you logged, whether the result is plausible and whether the weeks agree. Log all food and weigh yourself at least 3 times a week and it reaches 100 % after 2–4 weeks; if you slack it drops, and the app tells you what lowers it. With a weight goal it also shows roughly how much to eat per day for the pace.
- **Today** shows the day's calories against the calorie goal (your saved goal, otherwise the one the app works out once expenditure is reliable) and protein and carbs against their goals if you saved any. Calorie goal, weight goal, forecast and expenditure are under **Week**, **History** and **Settings**. There you also see what your calorie goal means: how much you burn and roughly how many kg a week you lose or gain at that goal.
- **Without a weight goal** Today shows under the day's calories (when quality is at least 25 %) what maintains your weight and buttons to pick a goal directly: lose 0.25, 0.5 or 1 kg or 1 % per week (only choices up to 1 % of your weight). Tap the chosen goal again to remove it.
- **Habits only:** under **Settings → Habits → What do you track?** choose **Habits and calories** (default) or **Habits only**. With Habits only, Today shows just ✅ 🍰 ⏭️ for each meal, without food and calories, and a meal counts as filled in once you choose a habit. Food you already logged is kept.
- **Complete day:** only complete days count in expenditure and calorie totals. A day is complete when every meal has food or is marked ⏭️ Skipped, it has at least 800 kcal and it is over (today does not count). ✅ or 🍰 without food is not enough – then you ate but did not log. Under **Settings → Habits → Meals** you choose **Required** or **Optional** for each meal. An optional meal, e.g. Snack, does not need to be filled in. On Today, the first required meal that needs filling in gets an orange border (one at a time); this applies to meals without food or ⏭️, If you chose a habit but added no food it says **○ Add food (kcal)** – the habit is done, but the food is needed for the calories. **Optional** is shown on empty optional ones. If you add a new meal it is only required from the day you start using it. All calorie averages in the app count only complete days. Use the quick picks when you do not know exactly. Today tells you what is missing, and Week marks days that do not count with ○ (days with habits but no food show as "no food ○"). If you have not weighed yourself for 4 days, Today reminds you.
- **Week:** the weight card has a chart of last and this week: bars for kcal per day (lighter = not counted), weight as a line and a dashed line for what maintains your weight (and the calorie goal if you have one). The calorie average counts only complete days, and next to it you see how many of the days with food were complete. Under the calories you see the week's total vs the calorie goal and vs expenditure.
- **Bars in the chart (Week and Month):** one bar per day with kcal; a lighter bar is a day that is not complete (today, or a meal has no food) and is not counted in the average. Below the chart it also shows how much of the average was 🍰 extra cheats (kcal per day and share), counted on the same complete days.
- **Forecast in the chart (Week and Month):** from the latest weigh-in a dashed line runs to the end of the period with the weight you are expected to have, e.g. "weight 29/11 if the trend holds: 111.0 kg". It is based only on how things have gone: the trend in your weigh-ins over the last 14 days (28 days if you weigh yourself rarely, at least 3 weigh-ins), plus how each weekday usually sits above or below the trend (e.g. higher on Mondays). The weekday pattern comes from the last 6 weeks and is damped when a weekday has few weigh-ins. The trend is counted as at most 1 % of your weight per week, up or down, so a few fast days at the start (often water) do not give an unreasonable forecast. The food you log and your goal do not affect the forecast.
- **Calorie total:** Week and History (the Workouts and kcal card) show the week's and month's total vs the calorie goal, vs expenditure and what the weight says (minus = deficit).

## Week, Trend and History
- **Week:** the weight (the latest weigh-in vs the same weekday the week before, on Day the shown day vs the same day the week before, with a mini curve; actual vs the weekly goal – "✅ reached" or e.g. "🟠 0.2 kg to go" – is only shown on Day and in Trend), adherence, cheats and most common reason, day by day (habits, workouts, kcal – tap to open the day), training against the goals and calorie average.
- **Trend:** the weight (7-day average) and the change over the last 4 weeks, a larger weight curve, the weight goal with forecast and **If the trend holds**: your weight in 1, 3 and 6 months based on the actual change over the last 4 weeks (🎯 = goal weight reached). With a goal weight but no date it says clearly when you reach it, e.g. "🎯 100 kg ≈ 13 May 2027". The Total expenditure card shows expenditure and kcal for the weight goal side by side. Then a table week by week, latest week first (the latest weigh-in and the change from the same weekday the week before, adherence, cheats, workouts, kcal/day with the change from the week before – more in red; tap to open the week).
- **History:** the latest weigh-in this month vs the same weekday 4 weeks (28 days) before, like Week (Tuesday vs Tuesday; without a weigh-in that day, the nearest within three days, otherwise the nearest last month) (with a mini curve), adherence over 7 and 30 days and streaks in one card, then the month calendar coloured by adherence with marks for weigh-ins and training, then the month's habits as in Week (adherence, 🍰 cheats, most common reason), and last training against the goals for the month (the weekly goal scaled to the month's days, e.g. 14/17), kcal average (complete days) with the change vs last month (more in red) and calorie total.
- Week compares single weigh-ins, Trend 7-day averages.

## Card order
- Under **Settings → Appearance → Card order** you choose the order of the cards in Today, Week, Trend and History. ↑ ↓ moves, ● shown, ○ hidden. **Reset** restores the default order, for one view or for all views at the bottom.

## Language and units
- The app starts in Swedish. Change the language under **Settings → General → Language**. Your data is the same in both languages.
- **Units:** metric (g, dl, kg, km) or imperial (oz, cup, fl oz, lb, mi). Metric is preselected; change it under **Settings → General → Language and units**. Only the display changes; everything is stored as before. Tablespoons, teaspoons and pieces are the same in both.
- Food names from the Swedish Food Agency's full list (Show more) are in Swedish; the common foods, quick picks and the whole app are translated.

## Move from Follow the plan
- Open Follow the plan → Settings → Data → **Save backup file**.
- Open Fitness buddy → Settings → General → Data → **Restore backup file** and choose the file (or paste the file's contents under Paste text).
- Check the summary and tap **Add**. Habits, reasons, notes, weigh-ins, workouts, plan and goals come along. Meals with the same name are merged. Nothing you already have in Fitness buddy is removed – Undo is available right afterwards.

## Backup and moving
- Under **Data**: tap **Save backup file**. The file is called e.g. simple-nutrition-2026-11-09.txt and ends up among your downloads.
- The app reminds you to back up every month (or week). Change it under **Data → Backup reminder**.
- To restore: tap **Restore backup file**, check the summary and tap **Replace**. All current data is replaced – Undo is available right afterwards.
- If you cannot choose the file: open **Paste text** and paste the file's contents.
- The file contains all your data and is always locked with your code (see below).
- The backup file is always locked with **your code**: 16 random characters the app creates for you the first time it starts and stores on the device. If you would rather use your own code (e.g. the same in all your apps), tap **Choose your own code** – it needs at least 16 characters with upper and lower case, a digit and a special character, the same requirements as the created one. A backup takes one tap. Under Settings → Data you find Your code: **Show**, **Copy** and **New code**. Save the code in your password manager – on a new phone (or after Delete all data) you need it to open a backup. If you restore a backup with a different code, that code is used for new backups from then on. New code means old backup files open only with the old code (Undo is available). The app collects no data – the code is just a key that protects your backups.
- The file describes its own format and has an example, so it can be edited by hand and restored again.

## Install as an app

![Android: Chrome menu ⋮ → Install app](manual/install-android-en.webp)
- **Android (Chrome):** open the app link, tap ⋮ at the top right and choose **Install app**.

![iPhone: Safari → Share → Add to Home Screen](manual/install-ios-en.webp)
- **iPhone (Safari):** open the link in Safari, tap **Share** (the box with the arrow) and choose **Add to Home Screen** → **Add**.
- Installed, the app works like a normal app, even offline.

## Privacy and source
- The app makes no requests – no server, no analytics, no account. All data is only in this browser.
- The nutrition values come from the Swedish Food Agency's food database and are built into the app.
