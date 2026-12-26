# Changelog

All notable changes to **Calorie Tracker** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.3.0] - 2026-12-26

### Added
- Multi-item offline Quick-Parse batch logging (`Add All` plus 1-tap single `+` log across English and Simplified Chinese separators).
- Time-smart default meal category selection (`suggestMealCategoryByHour`) when opening meal logging flows.
- Target meal category selector (`Auto` / `Breakfast` / `Lunch` / `Dinner` / `Snack`) inside `FoodLibraryModal`.
- Quick portion scaler (`0.5×` / `1.5×` / `2×`) and `Duplicate` action inside `MealEditorModal`.
- Daily streak pill on `Today` and Day Details macro, water, and exercise chips on `Calendar`.
- Mandatory release notes pipeline: `CHANGELOG.md`, `scripts/release-notes.mjs`, automatic `version:check` enforcement, `version:bump` promotion of `[Unreleased]`, and GitHub Actions release note publishing (replacing bare `--generate-notes`).
- Explicit `Add exercise burn to daily budget` setting (`eatBackExerciseCalories`, default off) synced across SQLite, JSON backups, and Supabase (`0004` migration), with unified status logic across `Today`, `Calendar`, and `WeeklyInsightCard`.
- Reference fiber (`g`) and sodium (`mg`) values across all 151 built-in foods plus custom food/recipe fiber & sodium support, flowing through `FoodLibraryModal`, `CustomFoodModal`, and offline Quick-Parse.
- Unmatched-item surfacing in multi-item Quick-Parse batches with 1-tap manual prefill chips so items are never silently dropped.
- Full editing for custom foods/recipes, selective meal-item saving & inline rename for saved meal combos, quick preset duration selector (`Auto` / `15m` / `30m` / `45m` / `60m`) in `ExerciseCard`, and a 1-tap weight-sync prompt in `Plan` when logged weight drifts by `≥1 kg`.
- Live midnight rollover for `todayISO`, delete confirmation dialogs on destructive rows, Undo toast when deleting from `MealEditorModal`, and backdrop tap-to-dismiss on modals and sheets.
- Full Dark Mode & Appearance switcher (`System` / `Light` / `Dark`) powered by `ThemeContext` and `"userInterfaceStyle": "automatic"`.
- Metric / Imperial unit system preference (`kg/cm/ml` vs `lb/ft/in/fl oz`) across `Plan`, `Onboarding`, `Weight`, `Body Measurements`, `Water`, `Calendar`, and `WeeklyInsightCard` (canonical storage stays metric).
- Reusable interactive `DatePickerModal` with `Today` / `Yesterday` shortcuts replacing raw `YYYY-MM-DD` text inputs in `DateBar`, `Weight`, and `Body Measurements`.
- 1-tap `+ Log` weight modal directly on `Weight → Trend`.
- Weekly Adaptive TDEE Check-In dismissible banner on `Today` plus meal/weight progress bars in `AdaptiveTdeeCard`.
- Fasting start-time backdating (`-2h` to `+15m`), `Discard` action, and persisted recent fasts history (`0005` Supabase migration).
- Automated README live-app screenshot showcase pipeline (`scripts/screenshots.mjs`, `docs/screenshots/en/` & `zh-CN/`, `manifest.json`, `.github/workflows/screenshots.yml`) with bilingual 4×2 Product Showcase galleries in `README.md` and `README.zh-CN.md`, enforced in `version:check`, CI, and release verification.

### Changed
- Cleaner `0 kcal` exercise display on `Today`.
- Zero-shame amber status styling for the 7-day Calorie Bank in `WeeklyInsightCard` and parity status pills on `Calendar`.
- Moved `QuickFoodChips` (favorites & recents) above manual inputs in `AddMealModal` and filed tapped chips under the active meal category.
- Preserved `plannedGoalType` on manual calorie goal overrides, added observed-trend fallback for Goal ETA, and inferred direction from target weight inside Adaptive TDEE.
- Used latest logged body weight for `Today` protein targets and `ExerciseCard` MET burn estimates.

### Fixed
- Capped future date selection on `Calendar` at today.

## [1.2.0] - 2026-12-25

### Added
- 5-screen bilingual (`EN` / `中文`) new user onboarding wizard (`src/app/onboarding.tsx`) with language switcher, goal and body baseline validation, non-blocking target-weight guidance, auto-suggested water goal (~30 ml/kg), optional Training Day start, `CalorieRing` plan reveal with Goal ETA projection, and deferred Supabase sign-in/up.
- First-meal starter card on `Today` and onboarding replay link in `Plan → Goals`.
- `hasCompletedOnboarding` persistence across local storage (native SQLite and web AsyncStorage), JSON backup export/import, and Supabase cloud sync.

## [1.1.1] - 2026-12-23

### Added
- Offline-first `expo-sqlite` 12-table local store on iOS and Android with automatic one-time migration from legacy `AsyncStorage` (plus Web `AsyncStorage` fallback).
- 3-way conflict-aware background Supabase sync engine with Postgres `updated_at` triggers and safe upsert/delete merging (`SyncContext`, `syncEngine.ts`).
- Automated GitHub Actions release pipeline building `calorie-tracker-vX.Y.Z-android.apk` and `calorie-tracker-vX.Y.Z-ios-unsigned.ipa` and attaching them to GitHub Releases.

### Fixed
- Excluded sample/test data from production builds (`!__DEV__`) and fresh startups by guarding `src/lib/sampleData.ts` strictly behind `__DEV__` runtime checks.
