import {
  MEAL_CATEGORIES,
  type LanguageCode,
  type MealEntry,
  type TrackerState,
} from "../types/tracker";
import { sanitizeGoalMap } from "./calendar";
import { sanitizeCustomFoods } from "./customFoods";
import { getTodayISO, isValidISODate } from "./date";
import { sanitizeExerciseByDate } from "./exercise";
import { createDefaultFastingState, sanitizeFastingState } from "./fasting";
import {
  LEGACY_LANG_STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  localStore,
  STORAGE_ENGINE,
  type StorageEngine,
  type SyncMeta,
} from "./localStore";
import { sanitizeOptionalMacros } from "./macros";
import { sanitizeMeasurementsMap } from "./measurements";
import { sanitizeSavedMeals } from "./mealTemplates";
import { shouldInferOnboardingComplete } from "./onboarding";
import { validateProfile } from "./planner";
import { sanitizeFavoriteFoods } from "./recents";
import { DEFAULT_WATER_GOAL_ML, sanitizeWaterGoal, sanitizeWaterMap } from "./water";
import { sanitizeTargetWeight, sanitizeWeightsMap } from "./weight";

export const STORAGE_KEY = LEGACY_STORAGE_KEY;
export const LANG_STORAGE_KEY = LEGACY_LANG_STORAGE_KEY;
export const DEFAULT_GOAL = 2000;
export { STORAGE_ENGINE, type StorageEngine, type SyncMeta };

const GOAL_TYPE_SET = new Set(["loseFast", "loseMild", "maintain", "gainMild", "gainFast"]);

function sanitizeDayModeByDate(
  raw: unknown
): Record<string, "rest" | "training"> {
  if (!raw || typeof raw !== "object") return {};
  const clean: Record<string, "rest" | "training"> = {};
  for (const [dateKey, mode] of Object.entries(raw)) {
    if (isValidISODate(dateKey) && (mode === "rest" || mode === "training")) {
      clean[dateKey] = mode;
    }
  }
  return clean;
}

export function createEmptyTrackerState(clearedByUser = false): TrackerState {
  return {
    goal: DEFAULT_GOAL,
    entriesByDate: {},
    goalByDate: {},
    weightsByDate: {},
    targetWeightKg: null,
    exerciseByDate: {},
    eatBackExerciseCalories: false,
    savedMeals: [],
    customFoods: [],
    measurementsByDate: {},
    dayModeByDate: {},
    waterMlByDate: {},
    waterGoalMl: DEFAULT_WATER_GOAL_ML,
    fastingState: createDefaultFastingState(),
    favoriteFoods: [],
    profile: null,
    plannedGoalType: "",
    unitSystem: "metric",
    themeMode: "system",
    lastAdaptiveCheckInDate: null,
    hasCompletedOnboarding: clearedByUser,
    isSampleData: false,
    clearedByUser,
  };
}

function sanitizeEntriesByDate(rawEntries: unknown): Record<string, MealEntry[]> {
  if (!rawEntries || typeof rawEntries !== "object") return {};
  const clean: Record<string, MealEntry[]> = {};

  for (const [dateKey, list] of Object.entries(rawEntries)) {
    if (!isValidISODate(dateKey) || !Array.isArray(list)) continue;
    const validItems: MealEntry[] = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const entry = item as Partial<MealEntry>;
      const name = typeof entry.name === "string" ? entry.name.trim() : "";
      const calories =
        typeof entry.calories === "number" && Number.isFinite(entry.calories)
          ? Math.round(entry.calories)
          : 0;
      if (
        !name ||
        calories < 1 ||
        calories > 5000 ||
        !entry.category ||
        !MEAL_CATEGORIES.includes(entry.category)
      ) {
        continue;
      }
      validItems.push({
        id:
          typeof entry.id === "string" && entry.id
            ? entry.id
            : `${dateKey}-${validItems.length}`,
        name,
        calories,
        category: entry.category,
        createdAt:
          typeof entry.createdAt === "string" && entry.createdAt
            ? entry.createdAt
            : `${dateKey}T12:00:00.000Z`,
        ...sanitizeOptionalMacros(entry),
      });
    }
    if (validItems.length > 0) {
      clean[dateKey] = validItems;
    }
  }
  return clean;
}

export async function loadLanguagePreference(): Promise<LanguageCode | null> {
  return localStore.readLanguage();
}

export async function saveLanguagePreference(langCode: LanguageCode): Promise<void> {
  await localStore.writeLanguage(langCode);
}

export async function saveTrackerState(nextState: TrackerState): Promise<void> {
  await localStore.writeState(nextState);
}

export async function loadSyncMeta(): Promise<SyncMeta> {
  return localStore.readSyncMeta();
}

export async function saveSyncMeta(meta: SyncMeta): Promise<void> {
  await localStore.writeSyncMeta(meta);
}

export function sanitizeTrackerState(rawInput: unknown): TrackerState {
  const parsed = rawInput && typeof rawInput === "object" ? (rawInput as Partial<TrackerState>) : {};
  const goal =
    typeof parsed.goal === "number" && Number.isFinite(parsed.goal) && parsed.goal >= 200 && parsed.goal <= 10000
      ? Math.round(parsed.goal)
      : DEFAULT_GOAL;
  const entriesByDate = sanitizeEntriesByDate(parsed.entriesByDate);
  const goalByDate = sanitizeGoalMap(parsed.goalByDate);
  const weightsByDate = sanitizeWeightsMap(parsed.weightsByDate);
  const targetWeightKg = sanitizeTargetWeight(parsed.targetWeightKg);
  const exerciseByDate = sanitizeExerciseByDate(parsed.exerciseByDate);
  const eatBackExerciseCalories = Boolean(parsed.eatBackExerciseCalories);
  const savedMeals = sanitizeSavedMeals(parsed.savedMeals);
  const customFoods = sanitizeCustomFoods(parsed.customFoods);
  const measurementsByDate = sanitizeMeasurementsMap(parsed.measurementsByDate);
  const dayModeByDate = sanitizeDayModeByDate(parsed.dayModeByDate);
  const waterMlByDate = sanitizeWaterMap(parsed.waterMlByDate);
  const waterGoalMl = sanitizeWaterGoal(parsed.waterGoalMl);
  const fastingState = sanitizeFastingState(parsed.fastingState);
  const favoriteFoods = sanitizeFavoriteFoods(parsed.favoriteFoods);
  const profile = parsed.profile && validateProfile(parsed.profile) === "" ? parsed.profile : null;
  const plannedGoalType =
    typeof parsed.plannedGoalType === "string" && GOAL_TYPE_SET.has(parsed.plannedGoalType)
      ? (parsed.plannedGoalType as TrackerState["plannedGoalType"])
      : "";
  const unitSystem: TrackerState["unitSystem"] =
    parsed.unitSystem === "imperial" ? "imperial" : "metric";
  const themeMode: TrackerState["themeMode"] =
    parsed.themeMode === "light" || parsed.themeMode === "dark"
      ? parsed.themeMode
      : "system";
  const lastAdaptiveCheckInDate =
    typeof parsed.lastAdaptiveCheckInDate === "string" &&
    isValidISODate(parsed.lastAdaptiveCheckInDate)
      ? parsed.lastAdaptiveCheckInDate
      : null;
  const isSampleData = Boolean(parsed.isSampleData);
  const clearedByUser = Boolean(parsed.clearedByUser);
  const hasCompletedOnboarding =
    typeof parsed.hasCompletedOnboarding === "boolean"
      ? parsed.hasCompletedOnboarding
      : shouldInferOnboardingComplete({
          isSampleData,
          profile,
          entriesByDate,
          weightsByDate,
          clearedByUser,
        });

  return {
    goal,
    entriesByDate,
    goalByDate,
    weightsByDate,
    targetWeightKg,
    exerciseByDate,
    eatBackExerciseCalories,
    savedMeals,
    customFoods,
    measurementsByDate,
    dayModeByDate,
    waterMlByDate,
    waterGoalMl,
    fastingState,
    favoriteFoods,
    profile,
    plannedGoalType,
    unitSystem,
    themeMode,
    lastAdaptiveCheckInDate,
    hasCompletedOnboarding,
    isSampleData,
    clearedByUser,
  };
}

export async function loadTrackerState(
  initialLang: LanguageCode,
  devSampleLoader?: (todayISO: string, lang: LanguageCode) => TrackerState
): Promise<TrackerState> {
  try {
    const raw = await localStore.readRawState();
    if (!raw) {
      if (devSampleLoader) {
        const seeded = devSampleLoader(getTodayISO(), initialLang);
        await saveTrackerState(seeded);
        return seeded;
      }
      return createEmptyTrackerState(false);
    }

    const sanitized = sanitizeTrackerState(raw);
    // Strip any previously auto-seeded sample data when running outside dev/testing.
    if (!devSampleLoader && sanitized.isSampleData) {
      const cleanEmpty = createEmptyTrackerState(false);
      await saveTrackerState(cleanEmpty);
      return cleanEmpty;
    }

    if (
      devSampleLoader &&
      !sanitized.clearedByUser &&
      Object.keys(sanitized.entriesByDate).length === 0 &&
      Object.keys(sanitized.weightsByDate).length === 0 &&
      !sanitized.profile
    ) {
      const seeded = devSampleLoader(getTodayISO(), initialLang);
      await saveTrackerState(seeded);
      return seeded;
    }

    return sanitized;
  } catch {
    return createEmptyTrackerState(false);
  }
}
