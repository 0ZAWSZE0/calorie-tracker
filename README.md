# Calorie Tracker (React Native + Expo)

**English** | [简体中文](./README.zh-CN.md)

A cross-platform **iOS, Android, and Web** mobile calorie, nutrition calendar, and weight-tracking app built with **React Native**, **Expo Router**, and **TypeScript**.

## Product Showcase

Live mobile Retina screenshots (`390×844` @ 2×) captured directly from the production Expo Web export (`npm run screenshots`):

<table>
  <tr>
    <td align="center" width="25%">
      <img src="docs/screenshots/en/01-today-light.png" width="200" alt="Today (Light Mode)" /><br />
      <strong>Today (Light)</strong><br />
      <sub>Calorie ring, training/rest cycling, habit strip &amp; grouped meals</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/en/02-today-dark.png" width="200" alt="Today (Dark Mode + Adaptive Check-In)" /><br />
      <strong>Today (Dark)</strong><br />
      <sub>System/Dark theme &amp; weekly Adaptive TDEE check-in banner</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/en/03-quick-log.png" width="200" alt="Offline Quick-Parse Batch Log" /><br />
      <strong>Quick-Parse Batch</strong><br />
      <sub>Offline multi-item parsing with macros, fiber &amp; sodium</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/en/04-food-library.png" width="200" alt="Chinese Food Library with GI Badges" /><br />
      <strong>Food Library</strong><br />
      <sub>151+ bilingual foods, GI &amp; protein density badges, custom recipes</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="25%">
      <img src="docs/screenshots/en/05-calendar.png" width="200" alt="Monthly Nutrition Calendar" /><br />
      <strong>Calendar</strong><br />
      <sub>Zero-shame ±10% amber buffer, streaks &amp; day details</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/en/06-weight-trend.png" width="200" alt="Weight Trend and Goal ETA" /><br />
      <strong>Weight Trend</strong><br />
      <sub>EMA trend line, target weight dashed line &amp; 1-tap log</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/en/07-plan-adaptive.png" width="200" alt="Plan and Adaptive TDEE" /><br />
      <strong>Plan &amp; Adaptive TDEE</strong><br />
      <sub>BMR/TDEE planner, calibration progress &amp; unit/theme prefs</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/en/08-onboarding.png" width="200" alt="5-Step Bilingual Onboarding" /><br />
      <strong>Onboarding</strong><br />
      <sub>Guided 5-step setup with goal ETA &amp; deferred sign-in</sub>
    </td>
  </tr>
</table>

> Screenshots are verified on every push (`npm run screenshots:check`) and strictly pinned to the release version in `docs/screenshots/manifest.json`. Regenerate anytime with `npm run screenshots` or via `.github/workflows/screenshots.yml`.

## Tech Stack

- **Mobile Framework:** React Native `0.88` + Expo SDK `58` + Expo Router (`src/app/`)
- **Language:** TypeScript (`strict: true`)
- **Theming & Units:** System / Light / Dark Mode (`ThemeContext`) + Metric (`kg/cm/ml`) / Imperial (`lb/ft/in/fl oz`) display conversion (`src/lib/units.ts`)
- **Persistence:** `expo-sqlite` on iOS/Android (12 normalized tables + automatic one-time migration from legacy `AsyncStorage`) with `AsyncStorage` fallback on Web (`src/lib/localStore.*.ts`)
- **Charts & Icons:** `react-native-svg` + `@expo/vector-icons` (`Ionicons`)
- **Localization:** `expo-localization` + English (`en`) & Simplified Chinese (`zh-CN`) dictionaries

## Features

- **Today (`src/app/(tabs)/index.tsx`):**
  - Pinned date stepper (`‹` / interactive `DatePickerModal` / `›` / `Today`) + compact SVG **Calorie Budget Ring** (`CalorieRing`, `Goal − Food + Exercise = Net`, explicit `eatBackExerciseCalories` toggle default off, `kcal ⇄ P` dual lens, calm amber `±10%` buffer before red) with **Rest / Training macro cycling** toggle & macro progress bars (plus optional fiber & sodium)
  - **Weekly Adaptive TDEE Check-In banner** (dismissible) and live midnight rollover (`todayISO`)
  - **1-row Habit Strip** (`Water` w/ quick `+250` & metric/imperial units, `Exercise` workout count & preset durations `Auto/15/30/45/60m`, `Fasting` live timer with start-time backdating, `Discard` & recent history) opening full controls in `SheetModal` (`WaterTrackerCard`, `ExerciseCard`, `FastingCard`)
  - **1-row Quick Action Bar** (`Log Meal` sheet `AddMealModal` w/ favorites/recents above inputs & **offline multi-item Quick-Parse bar** with unmatched-clause prefill chips, **151-food Chinese Food Database** `FoodLibraryModal` w/ **GI badges** & reference fiber/sodium, **Custom Foods & Recipe Builder** `CustomFoodModal` with full editing, **Saved Meal Combos** `MealCombosModal` with selective save & inline rename, and **Yesterday** `CopyYesterdayModal`)
  - **Grouped Meal Card** (`Breakfast`, `Lunch`, `Dinner`, `Snack`) with per-category `+` buttons, **In-place meal editing** (`MealEditorModal` w/ portion scaler, `Duplicate`, delete confirmation & Undo toast), and favorite toggling (`★`/`☆`)
- **Calendar (`src/app/(tabs)/calendar.tsx`):**
  - Compact single-viewport layout merging the month stepper with a **1-row 4-stat strip** (`Logged`, `On Target`, `Avg`, `Streak`) and future dates capped at today
  - Zero-shame color-coded grid (`Within goal`, amber `±10% buffer`, red `Over goal >10%`, `No log`) with per-day `goalByDate` snapshots, unified exercise-budget math, and compact **Day Details** card linking into **Today**
- **Weight (`src/app/(tabs)/weight.tsx`):**
  - Segmented into **`Trend`** (interactive `react-native-svg` chart w/ `7d` / `30d` / `all` filters, **1-tap `+ Log` weight modal**, **linearly interpolated EMA trend weight**, **Target Weight dashed line**, collapsible **Target Weight & Goal ETA** row with observed-trend fallback, and **7-Day Weekly Insight + zero-shame amber Calorie Bank** `WeeklyInsightCard`), **`Body`** (`MeasurementsView` — waist, hip, chest, thigh, arm & body fat % with delta vs. earliest log & `DatePickerModal`), and **`Log`** (add/edit weight form + history list with `DatePickerModal`)
- **Plan (`src/app/(tabs)/plan.tsx`):**
  - Segmented into **`Goals`** (compact **Smart Calorie Planner** summary w/ 1-tap weight-sync prompt when drifted ≥1 kg, collapsible `Edit Profile` & wrapped Activity/Goal pill chips, **Adaptive TDEE Check-In** `AdaptiveTdeeCard` w/ `{days}/7` progress bars & direction inference, eat-back exercise toggle, custom calorie & water goal overrides, **Appearance (`System/Light/Dark`)**, and **Units (`Metric/Imperial`)**), **`Account`** (`CloudSyncCard` — optional Supabase Auth + normalized 12-table Postgres sync with owner-only RLS), and **`Data`** (**JSON & CSV Backup Export / Import** `BackupModal`, **App Updates** `UpdateCheckCard` combining `expo-updates` OTA + remote version check, & 21-day Demo Data controls)

## Product Roadmap (Implemented vs. Unimplemented)

### Product Features

#### Implemented
- [x] **Core Daily Calorie Logging & Localization** — Log meals by category (`Breakfast`, `Lunch`, `Dinner`, `Snack`) with progress bar, day navigation, English (`en`) & Simplified Chinese (`zh-CN`) i18n, and 21-day demo data.
- [x] **Smart Calorie Planner** — Automatic BMR/TDEE calculation with fitness goal presets (fat loss, maintenance, muscle gain) and daily safety floors.
- [x] **Daily Weight Tracking & Trend Chart** — Daily weight log with `7d` / `30d` / `all` filters, 1-tap `+ Log` modal on `Trend`, period delta/average stats, and an interactive `react-native-svg` line chart.
- [x] **Daily Nutrition Intake Calendar + `goalByDate` Snapshots (`P0`)** — Monthly color-coded adherence grid, logging streak, monthly averages, 1-tap `Day Details` drill-down, future-date cap, and historical goal snapshots.
- [x] **Recent & Starred Favorite Foods (`P0`)** — Star toggle on meals and `QuickFoodChips` placed above manual inputs pinning `★` favorites first, followed by deduplicated recent items.
- [x] **In-Place Meal Editing (`P0`)** — Tap any logged meal entry to edit its name, calories, or category, scale portions (`0.5× / 1.5× / 2×`), duplicate, or delete (with confirmation & Undo toast) in `MealEditorModal`.
- [x] **Copy Meal from Yesterday / Copy Yesterday (`P0`)** — One-tap `Copy All` shortcut or interactive picker sheet (`CopyYesterdayModal`) with category filters and duplicate checks.
- [x] **Built-in Chinese Food Calorie Database (`151` Foods, `P1`)** — Bilingual (`en` / `zh-CN`) + **Pinyin-searchable** database (`src/lib/foodDatabase.ts`) modeled on Chinese dietary habits across 6 food groups (`Grains`, `Protein`, `Veggies`, `Fruits`, `Dishes`, `Nuts & Drinks`) with **raw/cooked state labels**, transparent source tags (**《中国食物成分表（标准版 第6版）》 `CFCT-6`**, **`USDA`**, and **`EST-DISH`** recipe estimates), **reference fiber & sodium per 100 g**, `0.5×–2×` multipliers, **`100 g` table view**, and **custom `g/ml` scaling**.
- [x] **Optional Macronutrient Tracking (`P1`)** — Suggested daily protein/carbs/fat targets in `Plan`, macro progress bars on `Today`, and optional gram inputs in logging & `MealEditorModal`.
- [x] **JSON & CSV Backup Export / Import (`P1`)** — Export full JSON backups or Meals/Weights CSV (share & Web download), and validate/restore pasted JSON backups in `BackupModal`.
- [x] **Calorie × Weight Weekly Insight Card (`P2`)** — 7-day average calorie intake paired with recent weight trend and goal-aware feedback (canonical home on `Weight` → `Trend`).
- [x] **Water Intake Counter** — Lightweight one-tap daily hydration tracker (`-250 / +250 / +500 ml`, metric/imperial display, reset, cups & progress bar) on `Today` with configurable goal in `Plan`.
- [x] **Calorie Budget Ring & Exercise Burn Tracker** — SVG ring budget (`Goal − Food + Exercise`, controlled by explicit `eatBackExerciseCalories` toggle) plus `ExerciseCard` with weight-scaled presets, duration selector (`Auto/15/30/45/60m`), and custom workouts.
- [x] **Serving Size Multipliers (`0.5× / 1× / 1.5× / 2×`)** — Live calorie & macro scaling inside `FoodLibraryModal` before filling or quick-adding.
- [x] **Saved Meal Combos** — Selective meal-item saving, inline rename, and one-tap combo logging via `MealCombosModal`.
- [x] **Target Weight ETA, Interpolated Trend Weight & Target Line** — Linear interpolation for skipped weigh-ins + EMA trend line, dashed target line, and estimated goal date projection (~7700 kcal/kg, with observed-trend fallback) on `Weight`.
- [x] **Adaptive TDEE Check-In** — Blends logged calorie intake vs. interpolated trend weight over 14–21 days to calibrate expenditure, displays `{days}/7` progress bars on `Plan`, and surfaces a dismissible weekly check-in banner on `Today`.
- [x] **Intermittent Fasting Timer (`14:10 / 16:8 / 18:6 / 20:4`)** — Live-updating fasting progress card with start-time adjustment (`-2h` to `+15m`), `Discard`, target end time, and recent session history.
- [x] **7-Day Calorie Bank** — Tracks net calories vs. logged-day budget inside `WeeklyInsightCard` with zero-shame amber status styling.
- [x] **Compact Progressive-Disclosure Layout Redesign** — Streamlined all 4 tabs using shared bottom sheets (`SheetModal`, `AddMealModal`), a 3-tile Habit Strip, grouped meal categories, a single-viewport Calendar, and segmented sub-tabs on `Weight` (`Trend` / `Body` / `Log`) and `Plan` (`Goals` / `Account` / `Data`).
- [x] **App Update Checker (`expo-updates` + Remote Release Check)** — Added `UpdateCheckCard` in `Plan → Data` and `UpdateProvider` auto-checks (on launch & foreground resume with a 6h cooldown), popping up `MajorUpdateModal` only for major version updates while keeping minor/patch/OTA updates silent (`src/lib/appUpdates.ts`, `src/lib/updateChecker.ts`, `src/context/UpdateContext.tsx`).
- [x] **NoGymLab Trial Insights (Dual-Lens Ring, Protein Density, Undo Toast, Label Check, ±10% Adherence & Share Card)** — Tappable `CalorieRing` (`kcal ⇄ P`), `g/100kcal` density badges in `FoodLibraryModal`, stacked meal spread bar, `Undo` toast on add/delete/combo/copy, live macro-calorie sanity check inside `AddMealModal`, `Within ±10% of goal` Calendar KPI, and `ShareDayModal` (`data:` URL PNG export on Web + native text share).
- [x] **Tier 1 Competitor Research Upgrades + Optional Fiber & Sodium** — Zero-shame `±10%` amber status coloring (`CalorieRing`, `Calendar`), **Training vs. Rest Day macro cycling** (`dayModeByDate`), **offline Quick-Parse meal bar** (`src/lib/quickParse.ts`), **Custom Foods & Multi-Ingredient Recipe Builder** (`src/lib/customFoods.ts`, `CustomFoodModal`), **Body Measurements Tracker** (`Weight → Body`, `src/lib/measurements.ts`, `MeasurementsView`), **GI badges** (`WS/T 652—2019` thresholds from 《中国食物成分表》第6版, `src/lib/foodMeta.ts`), and **optional Fiber (`g`) & Sodium (`mg` vs. WHO `2,000 mg`)** tracking in `AddMealModal`, `MealEditorModal`, `Today`, CSV exports, and Supabase sync.
- [x] **5-Screen New User Onboarding Flow (`v1.2.0`)** — Bilingual wizard (`src/app/onboarding.tsx`) with `EN / 中文` switcher, goal & body baseline validation, non-blocking target-weight hints, auto-suggested water goal (`~30 ml/kg`), optional Training Day start, `CalorieRing` plan reveal with Goal ETA projection, deferred Supabase sign-in/up, `Today` first-meal starter card, and `Plan → Goals` replay link.
- [x] **Phase 1 Core Logic & Speed Upgrades** — Unified exercise budget toggle (`eatBackExerciseCalories`), preserved `plannedGoalType` on manual goal overrides, latest logged weight used for protein & MET estimates, 1-tap weight-sync prompt in `Plan`, reference fiber/sodium for all 151 built-in foods + custom food micros (`0004` migration), unmatched Quick-Parse clause prefill chips, custom food/recipe editing, combo selective save & rename, exercise duration presets, midnight rollover, and backdrop tap-to-dismiss.
- [x] **Phase 2A Dark Mode, Metric/Imperial Units & UX Polish** — System / Light / Dark Mode (`ThemeContext`), Metric / Imperial unit system (`src/lib/units.ts`, canonical metric storage), interactive `DatePickerModal`, 1-tap `+ Log` weight modal on `Trend`, weekly Adaptive TDEE check-in banner & `{days}/7` progress bars, and fasting backdating + `Discard` + session history (`0005` migration).
- [x] **Automated Live-App Screenshot Pipeline** — Zero-dependency CDP capture script (`scripts/screenshots.mjs`) generating 16 bilingual Retina screenshots + `manifest.json` from the production Expo Web bundle, verified in CI, releases, and unit tests.

#### Not Yet Implemented
- [ ] **Phase 2B Native Polish** — Local meal & fasting notifications (`expo-notifications`), native PNG share card capture, and native file backup save/picker.

### Commercial Architecture & Mobile Directions

#### Implemented
- [x] **Cross-Platform Mobile Frontend (React Native + Expo + TypeScript)** — Migrated from the vanilla web prototype to Expo SDK `58`, Expo Router, strict TypeScript, `AsyncStorage`, and live Web/Android debugging.
- [x] **User Accounts & Cloud Sync (`Supabase`)** — Provisioned Postgres project (`ap-southeast-1`) with 12 normalized tables + strict owner-only RLS (`supabase/migrations/0001`–`0005`), `@supabase/supabase-js` client (`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`), Email/Password Auth, and safe upsert-first + stale-prune sync (`CloudSyncCard`), covering meals (w/ optional `fiber_g` & `sodium_mg`), custom foods/recipes, body measurements, training/rest day modes, exercise budget toggle, unit/theme preferences, fasting history, and check-in timestamps.
- [x] **Offline-First Local SQLite Database & Sync Engine** — Structured `expo-sqlite` storage across 12 normalized tables on iOS/Android (with one-time legacy `AsyncStorage` migration + Web fallback), `SyncProvider` debounced auto-sync (`2.5s`, launch/sign-in, resume, reconnect), `updated_at` triggers (`0003_add_sync_updated_at.sql`), and deterministic 3-way conflict-aware merge honoring edits & deletions safely (`src/lib/localStore.*.ts`, `src/lib/syncEngine.ts`, `src/context/SyncContext.tsx`).

#### Not Yet Implemented
- [ ] **Barcode Scanning & External Food Databases** — Camera barcode lookup (Open Food Facts / USDA / localized food APIs) and AI photo/text meal estimation.
- [ ] **Native Health & Engagement APIs** — Apple HealthKit / Google Health Connect sync, plus local meal reminders and push notifications.
- [ ] **Subscriptions & App Store Release Pipeline** — In-app subscriptions (`RevenueCat` / Apple IAP / Google Play Billing) and Expo EAS production builds for App Store & Google Play.

## Project Structure

- `src/app/` — Expo Router layouts, 4 bottom-tab screens, and 5-screen onboarding wizard (`onboarding.tsx`)
- `src/components/` — Reusable mobile UI components (`SheetModal`, `DatePickerModal`, `AddMealModal`, `CustomFoodModal`, `MeasurementsView`, `ShareDayModal`, `MajorUpdateModal`, `CalorieRing`, `DateBar`, `QuickFoodChips`, `CopyYesterdayModal`, `FoodLibraryModal`, `MealCombosModal`, `MealEditorModal`, `BackupModal`, `CloudSyncCard`, `UpdateCheckCard`, `WaterTrackerCard`, `ExerciseCard`, `FastingCard`, `AdaptiveTdeeCard`, `WeeklyInsightCard`, `WeightTrendChart`, `LanguageToggle`)
- `src/context/` — `ThemeContext`, `TrackerContext`, `SyncContext` & `UpdateContext`
- `src/lib/` — Pure TypeScript domain modules (`i18n.ts`, `units.ts`, `planner.ts`, `adaptiveTdee.ts`, `macros.ts`, `water.ts`, `exercise.ts`, `fasting.ts`, `mealTemplates.ts`, `insights.ts`, `foodDatabase.ts`, `foodLibrary.ts`, `foodMeta.ts`, `quickParse.ts`, `customFoods.ts`, `measurements.ts`, `backup.ts`, `appUpdates.ts`, `updateChecker.ts`, `supabase.ts`, `cloudSync.ts`, `syncEngine.ts`, `localStore.*.ts`, `weight.ts`, `calendar.ts`, `recents.ts`, `copyMeals.ts`, `sampleData.ts`, `storage.ts`, `date.ts`)
- `supabase/migrations/` — Version-controlled Postgres schema & RLS migrations (`0001`–`0005`)
- `docs/screenshots/` — Automated bilingual mobile showcase PNGs (`en/`, `zh-CN/`) & `manifest.json`
- `scripts/` — Version sync, mandatory release notes, and automated screenshot scripts (`version.mjs`, `release-notes.mjs`, `screenshots.mjs`)
- `CHANGELOG.md` — Curated release notes (Keep a Changelog + SemVer) published to GitHub Releases
- `tests/` — Automated domain & tooling unit tests (`npm test`)

## Running Locally

```powershell
npm install
npm run start     # Scan QR code in Expo Go (iOS / Android)
npm run web       # Preview in desktop/mobile browser
npm run android   # Launch on Android emulator / device
```

## Verification Commands

```powershell
npm run version:check
npm run release:notes:check
npm run screenshots:check
npm run screenshots        # Regenerate all 16 live mobile screenshots + manifest.json
npm run typecheck
npm test
npx expo-doctor
```

## Git Workflow, Versioning & Releases

- **`development`** — Active working branch for ongoing features and fixes. Verified changes are committed and pushed here by default.
- **`main`** — Stable release branch, updated by merging or fast-forwarding verified commits from `development`.
- **`web-prototype`** — Archived snapshot of the earlier vanilla HTML/CSS/JS prototype.
- **CI (`.github/workflows/ci.yml`)** — Runs `npm run version:check`, `npm run screenshots:check`, `npm run typecheck`, and `npm test` on pushes and PRs to `development` and `main`.
- **Screenshots (`.github/workflows/screenshots.yml`)** — Manually dispatchable workflow (`workflow_dispatch`) that exports the production Expo Web app, recaptures all 16 bilingual Retina screenshots in headless Chromium, verifies `--strict-version`, uploads them as an artifact, and optionally commits `docs/screenshots/` back to the branch.
- **SemVer & Releases (`.github/workflows/release.yml`)** — Keep `package.json`, `app.json`, and `package-lock.json` in sync using `npm run version:bump <major|minor|patch|X.Y.Z>`, which also promotes `## [Unreleased]` notes in `CHANGELOG.md` into the new version heading (remember to run `npm run screenshots` before tagging!). Pushing a `vX.Y.Z` tag on a commit merged into `main` (or triggering manually via `workflow_dispatch`) verifies tag parity, strict screenshot manifest version parity, release notes, & tests, builds both **`calorie-tracker-vX.Y.Z-android.apk`** (`ubuntu-latest`, debug-signed for sideloading) and **`calorie-tracker-vX.Y.Z-ios-unsigned.ipa`** (`macos-latest`, unsigned for AltStore/Sideloadly re-signing), and publishes both binaries with the extracted `CHANGELOG.md` release notes to the GitHub Release (used by the in-app update checker; `MAJOR` bumps trigger `MajorUpdateModal`). Optionally configure `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in GitHub Secrets/Variables to enable cloud sync inside release binaries.

> Repository rules for AI coding agents are documented in `AGENTS.md`.
