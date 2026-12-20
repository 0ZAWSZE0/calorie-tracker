import AsyncStorage from "@react-native-async-storage/async-storage";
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
import { DEFAULT_LANGUAGE, normalizeLanguage } from "./i18n";
import { sanitizeOptionalMacros } from "./macros";
import { sanitizeMeasurementsMap } from "./measurements";
import { sanitizeSavedMeals } from "./mealTemplates";
import { validateProfile } from "./planner";
import { sanitizeFavoriteFoods } from "./recents";
import { buildSampleDataset } from "./sampleData";
import { DEFAULT_WATER_GOAL_ML, sanitizeWaterGoal, sanitizeWaterMap } from "./water";
import { sanitizeTargetWeight, sanitizeWeightsMap } from "./weight";

export const STORAGE_KEY = "calorieTrackerData.v1";
export const LANG_STORAGE_KEY = "calorieTrackerLanguage.v1";
export const DEFAULT_GOAL = 2000;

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
  try {
    const saved = await AsyncStorage.getItem(LANG_STORAGE_KEY);
    return normalizeLanguage(saved);
  } catch {
    return null;
  }
}

export async function saveLanguagePreference(langCode: LanguageCode): Promise<void> {
  try {
    await AsyncStorage.setItem(LANG_STORAGE_KEY, langCode ?? DEFAULT_LANGUAGE);
  } catch {
    // Ignore storage errors so language switching continues in memory.
  }
}

export async function saveTrackerState(nextState: TrackerState): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // Ignore storage quota or transient errors so UI stays responsive.
  }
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
  const isSampleData = Boolean(parsed.isSampleData);
  const clearedByUser = Boolean(parsed.clearedByUser);

  return {
    goal,
    entriesByDate,
    goalByDate,
    weightsByDate,
    targetWeightKg,
    exerciseByDate,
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
    isSampleData,
    clearedByUser,
  };
}

export async function loadTrackerState(initialLang: LanguageCode): Promise<TrackerState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = buildSampleDataset(getTodayISO(), initialLang);
      await saveTrackerState(seeded);
      return seeded;
    }

    const sanitized = sanitizeTrackerState(JSON.parse(raw));
    if (
      !sanitized.clearedByUser &&
      Object.keys(sanitized.entriesByDate).length === 0 &&
      Object.keys(sanitized.weightsByDate).length === 0 &&
      !sanitized.profile
    ) {
      const seeded = buildSampleDataset(getTodayISO(), initialLang);
      await saveTrackerState(seeded);
      return seeded;
    }

    return sanitized;
  } catch {
    return createEmptyTrackerState(false);
  }
}
