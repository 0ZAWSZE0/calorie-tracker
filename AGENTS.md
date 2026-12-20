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
1. `npm run typecheck` (must exit `0`)
2. `npm test` (must pass all tests)
3. `npx expo-doctor` whenever dependencies or Expo config change

## Code & UI Conventions
- Maintain bilingual parity (`en` and `zh-CN`) in `src/lib/i18n.ts` for every new user-facing string.
- Never nest `<Pressable accessibilityRole="button">` inside another button-role `<Pressable>` (prevents React 19 Web DOM errors).
- Keep the Expo app layout compact using progressive disclosure (`SheetModal` bottom sheets and segmented sub-tabs) and cap date selection at today.
