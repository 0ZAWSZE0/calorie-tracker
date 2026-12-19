# Daily Calorie Tracker

A mobile-first mini program for tracking daily calorie intake, planning daily calorie goals, and tracking weight trends—built with plain HTML, CSS, and JavaScript.

## Mobile-First Layout

- **Sticky top bar** with quick language switching (`English` / `简体中文`)
- **Bottom navigation tabs** (`Today` / `Calendar` / `Weight` / `Plan`) designed for one-handed phone use and safe-area insets
- **Single-tap day switcher** (`‹` / `›` / `Today`) above your daily calorie progress summary

## Project Structure

- `index.html` — Page structure and form controls
- `styles.css` — Layout, colors, and responsive styling
- `i18n.js` — Language definitions (`en`, `zh-CN`), translations, and DOM translation helper
- `planner.js` — Physical profile validation, Mifflin-St Jeor BMR/TDEE math, and goal-based calorie limits
- `weight.js` — Daily weight validation, date-range summaries, and SVG trend line chart rendering
- `calendar.js` — Monthly intake calendar grid, logging streak calculation, and per-day goal snapshots
- `sampleData.js` — 21-day bilingual sample meal, weight, and profile generator for quick previews
- `app.js` — Calorie calculations, meal logging, calendar history, smart planner, weight tracking, and `localStorage` persistence
- `.gitignore` — Files and folders that Git should not track

## Smart Calorie Planner

Enter your sex, age, height, weight, activity level, and fitness goal (weight loss, gentle fat loss, maintenance, lean muscle gain, or muscle gain) to automatically calculate your BMR, maintenance TDEE, and recommended daily intake limit—and apply it directly to your daily goal.

## Daily Weight Tracker

Log your daily weight (`kg` / `公斤`) for any date, filter between the last 7 days, last 30 days, or all time, and view your latest weight, period change, period average, and an interactive SVG trend line chart.

## Daily Nutrition Intake Calendar

Open the **Calendar / 日历** tab to view a color-coded monthly grid of logged days (`Within goal`, `Over goal`, `No log`), monthly consistency stats and current logging streak, and tap any day to inspect its meal breakdown or jump straight into editing it in **Today**. Historical calorie limits are preserved per day via `goalByDate` snapshots.

## Languages (Internationalization)

The app supports **English** (`en`) and **Simplified Chinese** (`zh-CN` / `简体中文`).

- On first visit, it automatically picks Simplified Chinese if your browser language starts with `zh` (such as `zh-CN`), otherwise English.
- You can switch languages anytime using the **Language / 语言** dropdown in the top right; your choice is saved in `localStorage`.
- To add another language later, add its code and translation keys in `i18n.js`.

## How to Run Locally

Because this project has no build step or dependencies, you can run it in either of two ways:

1. **Double-click `index.html`** to open it directly in your browser.
2. Or run a quick local web server from this directory:

   ```powershell
   python -m http.server 8000
   ```

   Then visit `http://localhost:8000`.

## Beginner Git Workflow

After making changes to your files, you can save and upload them to GitHub with:

```powershell
git status                 # See which files changed
git add .                  # Stage your changes for a commit
git commit -m "Describe your change"
git push                   # Upload commits to GitHub
```
