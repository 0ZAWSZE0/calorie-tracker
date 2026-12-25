# Changelog

All notable changes to **Calorie Tracker** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Multi-item offline Quick-Parse batch logging (`Add All` plus 1-tap single `+` log across English and Simplified Chinese separators).
- Time-smart default meal category selection (`suggestMealCategoryByHour`) when opening meal logging flows.
- Target meal category selector (`Auto` / `Breakfast` / `Lunch` / `Dinner` / `Snack`) inside `FoodLibraryModal`.
- Quick portion scaler (`0.5×` / `1.5×` / `2×`) and `Duplicate` action inside `MealEditorModal`.
- Daily streak pill on `Today` and Day Details macro, water, and exercise chips on `Calendar`.
- Mandatory release notes pipeline: `CHANGELOG.md`, `scripts/release-notes.mjs`, automatic `version:check` enforcement, `version:bump` promotion of `[Unreleased]`, and GitHub Actions release note publishing (replacing bare `--generate-notes`).

### Changed
- Cleaner `0 kcal` exercise display on `Today`.
- Zero-shame amber status styling for the 7-day Calorie Bank in `WeeklyInsightCard` and parity status pills on `Calendar`.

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
