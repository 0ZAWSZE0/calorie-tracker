# Repository Workflow & Engineering Rules

## Git Branching & Auto-Push Standard
- **Branches:** Maintain separate `development` and `main` branches on GitHub (`origin`).
  - `development`: active default working branch for all ongoing features, fixes, refactors, and docs.
  - `main`: stable release branch; only update `main` by merging/fast-forwarding verified work from `development` when promoting a release.
  - `web-prototype`: archived historical vanilla web snapshot (do not modify).
- **Default Push Policy:** After completing a task and passing verification, **commit and push to `origin/development` automatically without asking the user**.
- **Secret Hygiene:** Never stage or commit `.env*.local`, service/secret keys, or personal tokens. Verify `.env.local` stays gitignored and scan staged diffs before committing.

## Verification Gates Before Committing
Run inside the repository root:
1. `npm run version:check` (must exit `0`; verifies `package.json`, `app.json`, `package-lock.json`, non-empty `CHANGELOG.md` release notes, and README screenshot manifest integrity)
2. `npm run screenshots:check` (must exit `0`; verifies all 16 English & Simplified Chinese PNG screenshots, SHA-256 hashes, and README links; use `--strict-version --tag vX.Y.Z` for releases)
3. `npm run typecheck` (must exit `0`)
4. `npm test` (must pass all tests)
5. `npx expo-doctor` whenever dependencies or Expo config change

## Versioning & Release Policy (SemVer)
- Keep `package.json` (`version`), `app.json` (`expo.version`), `package-lock.json`, and Git release tags (`vX.Y.Z`) strictly synchronized via `npm run version:bump <major|minor|patch|X.Y.Z>`.
  - **Patch (`0.0.X`):** bug fixes, layout tweaks, or docs with no breaking changes (silent update check).
  - **Minor (`0.X.0`):** backwards-compatible features (silent update check).
  - **Major (`X.0.0`):** breaking schema/UX changes (triggers `MajorUpdateModal` pop-up in clients).
- **Mandatory Release Notes (`CHANGELOG.md`):** Every release **must** include curated user-facing release notes in `CHANGELOG.md` (Keep a Changelog format). Record ongoing changes under `## [Unreleased]`; `npm run version:bump` promotes them into `## [X.Y.Z] - YYYY-MM-DD` (or scaffolds a TODO placeholder if empty), and `npm run version:check` / `npm run release:notes:check` reject missing, empty, or placeholder-only notes.
- **CI (`.github/workflows/ci.yml`):** Automatically runs `version:check`, `typecheck`, and `test` on pushes and PRs to `development` and `main`.
- **Releases (`.github/workflows/release.yml`):** To cut a release, ensure `CHANGELOG.md` has curated notes under `## [Unreleased]` (or `## [X.Y.Z]`), bump the version on `development`, promote/merge `development` into `main`, then push a `vX.Y.Z` tag pointing to that `main` commit (or trigger `workflow_dispatch` with an existing `main` tag). After `verify` passes (including extracting and verifying `release-notes.md` via `scripts/release-notes.mjs`), GitHub Actions builds `calorie-tracker-vX.Y.Z-android.apk` (`ubuntu-latest`) and `calorie-tracker-vX.Y.Z-ios-unsigned.ipa` (`macos-latest`, unsigned for re-signing), then creates or updates the GitHub Release with both binary assets and the extracted `CHANGELOG.md` release notes (never bare `--generate-notes`). Optional `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` GitHub Secrets/Variables are passed through when set.

## README Showcase & Screenshot Freshness Policy
- Keep live mobile Retina screenshots (`390×844` @ 2x) for both `en` and `zh-CN` up to date under `docs/screenshots/` alongside `docs/screenshots/manifest.json` (tracking `version`, `generatedAt`, `uiHash`, and per-file SHA-256 hashes).
- Before cutting every feature release (or after major UI changes), run `npm run screenshots` to re-capture from the production Expo Web export and verify with `npm run screenshots:check` (or trigger `.github/workflows/screenshots.yml`).
- `scripts/version.mjs check --tag vX.Y.Z` and `.github/workflows/release.yml` enforce strict version parity between `manifest.json` and the release tag so screenshots never lag behind shipped releases.

## Code & UI Conventions
- **Zero Test/Demo Data in Production:** Never auto-seed, bundle, or expose sample/test data in production builds (`!__DEV__`). Keep `src/lib/sampleData.ts` loaded strictly via guarded `if (__DEV__) { require(...) }` (never static top-level imports in app code) and unit tests.
- Maintain bilingual parity (`en` and `zh-CN`) in `src/lib/i18n.ts` for every new user-facing string.
- Never nest `<Pressable accessibilityRole="button">` inside another button-role `<Pressable>` (prevents React 19 Web DOM errors).
- Keep the Expo app layout compact using progressive disclosure (`SheetModal` bottom sheets and segmented sub-tabs) and cap date selection at today.
