# Calorie Tracker (React Native + Expo)

A cross-platform **iOS, Android, and Web** mobile calorie, nutrition calendar, and weight-tracking app built with **React Native**, **Expo Router**, and **TypeScript**.

## Tech Stack

- **Mobile Framework:** React Native `0.88` + Expo SDK `58` + Expo Router (`src/app/`)
- **Language:** TypeScript (`strict: true`)
- **Persistence:** `@react-native-async-storage/async-storage` (`localStorage` on Web, native storage on iOS/Android)
- **Charts & Icons:** `react-native-svg` + `@expo/vector-icons` (`Ionicons`)
- **Localization:** `expo-localization` + English (`en`) & Simplified Chinese (`zh-CN`) dictionaries

## Features

- **Today (`src/app/(tabs)/index.tsx`):**
  - Daily calorie intake summary (`Consumed`, `Daily Goal`, `Remaining` / `Over Goal`, progress bar)
  - Quick day steppers (`‹` / date modal / `›` / `Today`)
  - Meal logging with **Quick Add** chips (pinned `★` Favorites + Recent meals), **Starter Food Library** (`FoodLibraryModal`), optional **Macros** (`P / C / F`), and **Copy Yesterday** (`Copy All` or `CopyYesterdayModal`)
  - **In-place meal editing** (`MealEditorModal`, including optional macros), favorite toggling (`★`/`☆`), macro progress bars, **Water Intake** tracker (`WaterTrackerCard`), per-category breakdown, and **7-Day Weekly Insight** (`WeeklyInsightCard`)
- **Calendar (`src/app/(tabs)/calendar.tsx`):**
  - Monthly color-coded grid (`Within goal`, `Over goal`, `No log`), logging streak, monthly averages, and per-day `goalByDate` snapshots
  - Tap any day to inspect its breakdown or jump into **Today**
- **Weight (`src/app/(tabs)/weight.tsx`):**
  - Daily weight log (`kg` / `公斤`) with `7d` / `30d` / `all` filters, interactive `react-native-svg` trend line chart, and **7-Day Weekly Insight** (`WeeklyInsightCard`)
- **Plan (`src/app/(tabs)/plan.tsx`):**
  - Smart Calorie Planner (Mifflin-St Jeor BMR, TDEE activity multipliers, weight-loss / muscle-gain targets, daily macro targets, safety floors)
  - Custom daily calorie & water goal overrides, **JSON & CSV Backup Export / Import** (`BackupModal`), & 21-day Demo Data controls (`Load Sample Data` / `Clear All Data`)

## Product Roadmap (Implemented vs. Unimplemented)

### Product Features

#### Implemented
- [x] **Core Daily Calorie Logging & Localization** — Log meals by category (`Breakfast`, `Lunch`, `Dinner`, `Snack`) with progress bar, day navigation, English (`en`) & Simplified Chinese (`zh-CN`) i18n, and 21-day demo data.
- [x] **Smart Calorie Planner** — Automatic BMR/TDEE calculation with fitness goal presets (fat loss, maintenance, muscle gain) and daily safety floors.
- [x] **Daily Weight Tracking & Trend Chart** — Daily weight log with `7d` / `30d` / `all` filters, period delta/average stats, and an interactive `react-native-svg` line chart.
- [x] **Daily Nutrition Intake Calendar + `goalByDate` Snapshots (`P0`)** — Monthly color-coded adherence grid, logging streak, monthly averages, 1-tap `Day Details` drill-down, and historical goal snapshots.
- [x] **Recent & Starred Favorite Foods (`P0`)** — Star toggle on meals and horizontal `Quick Add` chips pinning `★` favorites first, followed by deduplicated recent items.
- [x] **In-Place Meal Editing (`P0`)** — Tap any logged meal entry to edit its name, calories, or category (or delete it) in `MealEditorModal`.
- [x] **Copy Meal from Yesterday / Copy Yesterday (`P0`)** — One-tap `Copy All` shortcut or interactive picker sheet (`CopyYesterdayModal`) with category filters and duplicate checks.
- [x] **Built-in Starter Food Calorie Reference Library (`P1`)** — Searchable bilingual (`en` / `zh-CN`) catalog of 40 common foods (`FoodLibraryModal`) with serving estimates, macros, fill-form tap, and one-tap `+` logging.
- [x] **Optional Macronutrient Tracking (`P1`)** — Suggested daily protein/carbs/fat targets in `Plan`, macro progress bars on `Today`, and optional gram inputs in logging & `MealEditorModal`.
- [x] **JSON & CSV Backup Export / Import (`P1`)** — Export full JSON backups or Meals/Weights CSV (share & Web download), and validate/restore pasted JSON backups in `BackupModal`.
- [x] **Calorie × Weight Weekly Insight Card (`P2`)** — 7-day average calorie intake paired with recent weight trend and goal-aware feedback across `Today` and `Weight`.
- [x] **Water Intake Counter** — Lightweight one-tap daily hydration tracker (`-250 / +250 / +500 ml`, reset, cups & progress bar) on `Today` with configurable goal in `Plan`.

#### Not Yet Implemented
- None — all planned product features are complete! Next focus is commercial architecture & backend sync below.

### Commercial Architecture & Mobile Directions

#### Implemented
- [x] **Cross-Platform Mobile Frontend (React Native + Expo + TypeScript)** — Migrated from the vanilla web prototype to Expo SDK `58`, Expo Router, strict TypeScript, `AsyncStorage`, and Android emulator debugging.

#### Not Yet Implemented
- [ ] **User Accounts & Cloud Sync** — `Supabase` (PostgreSQL + Auth, including Sign in with Apple / Google) for multi-device backup and recovery.
- [ ] **Offline-First Local SQLite Database & Sync Engine** — Structured `expo-sqlite` storage with reliable offline logging and background sync.
- [ ] **Barcode Scanning & External Food Databases** — Camera barcode lookup (Open Food Facts / USDA / localized food APIs) and AI photo/text meal estimation.
- [ ] **Native Health & Engagement APIs** — Apple HealthKit / Google Health Connect sync, plus local meal reminders and push notifications.
- [ ] **Subscriptions & App Store Release Pipeline** — In-app subscriptions (`RevenueCat` / Apple IAP / Google Play Billing) and Expo EAS production builds for App Store & Google Play.

## Project Structure

- `src/app/` — Expo Router layouts and 4 bottom-tab screens
- `src/components/` — Reusable mobile UI components (`DateBar`, `QuickFoodChips`, `CopyYesterdayModal`, `FoodLibraryModal`, `MealEditorModal`, `BackupModal`, `WaterTrackerCard`, `WeeklyInsightCard`, `WeightTrendChart`, `LanguageToggle`)
- `src/context/` — `TrackerContext` state & persistence orchestration
- `src/lib/` — Pure TypeScript domain modules (`i18n.ts`, `planner.ts`, `macros.ts`, `water.ts`, `insights.ts`, `foodLibrary.ts`, `backup.ts`, `weight.ts`, `calendar.ts`, `recents.ts`, `copyMeals.ts`, `sampleData.ts`, `storage.ts`, `date.ts`)
- `src/types/` — Shared TypeScript interfaces
- `tests/` — Automated domain unit tests (`npm test`)

## Running Locally

```powershell
npm install
npm run start     # Scan QR code in Expo Go (iOS / Android)
npm run web       # Preview in desktop/mobile browser
npm run android   # Launch on Android emulator / device
```

## Verification Commands

```powershell
npm run typecheck
npm test
npx expo-doctor
```

> Note: The earlier vanilla HTML/CSS/JS prototype is preserved in Git on the `web-prototype` branch.
