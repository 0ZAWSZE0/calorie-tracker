import { getLocales } from "expo-localization";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { resolveDayGoal } from "../lib/calendar";
import { cloneMealEntries } from "../lib/copyMeals";
import { clampDateToToday, getTodayISO, isValidISODate } from "../lib/date";
import {
  DEFAULT_LANGUAGE,
  detectInitialLanguage,
  translate,
  type TranslationKey,
} from "../lib/i18n";
import { sanitizeOptionalMacros } from "../lib/macros";
import { buildComboFromEntries, cloneComboToMealEntries } from "../lib/mealTemplates";
import { buildOnboardingCommitState, type OnboardingCommitPayload } from "../lib/onboarding";
import { calculateCaloriePlan, type CaloriePlanResult } from "../lib/planner";
import {
  adjustFastingStartTime,
  completeFastingSession,
  discardActiveFast,
} from "../lib/fasting";
import { isFavoriteMatch, toggleFavoriteFoodList } from "../lib/recents";
import {
  createEmptyTrackerState,
  loadLanguagePreference,
  loadTrackerState,
  saveLanguagePreference,
  saveTrackerState,
} from "../lib/storage";
import { clampDailyWater, sanitizeWaterGoal } from "../lib/water";
import { round1, sanitizeTargetWeight } from "../lib/weight";
import type {
  BodyMeasurementEntry,
  CustomFoodItem,
  DayMacroMode,
  ExerciseEntry,
  FastingProtocol,
  FitnessGoal,
  LanguageCode,
  MacroNutrients,
  MealCategory,
  MealComboItem,
  MealEntry,
  SavedMealCombo,
  ThemeMode,
  TrackerState,
  UnitSystem,
  UserProfile,
} from "../types/tracker";

interface TrackerContextValue {
  isReady: boolean;
  language: LanguageCode;
  setLanguage: (nextLang: LanguageCode) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  state: TrackerState;
  todayISO: string;
  selectedDate: string;
  setSelectedDate: (dateStr: string) => void;
  getGoalForDate: (dateKey: string) => number;
  getCategoryLabel: (category: MealCategory) => string;
  isFavoriteFood: (name: string, category: MealCategory) => boolean;
  addMeal: (
    input: {
      name: string;
      calories: number;
      category: MealCategory;
      date?: string;
    } & MacroNutrients
  ) => MealEntry;
  copyMeals: (sourceEntries: ReadonlyArray<MealEntry>, targetDate?: string) => MealEntry[];
  updateMeal: (
    date: string,
    entryId: string,
    updates: { name: string; calories: number; category: MealCategory } & MacroNutrients
  ) => void;
  deleteMeal: (date: string, entryId: string) => void;
  clearDay: (date: string) => void;
  toggleFavoriteFood: (
    food: {
      name: string;
      calories: number;
      category: MealCategory;
    } & MacroNutrients
  ) => void;
  upsertWeight: (date: string, weight: number) => void;
  deleteWeight: (date: string) => void;
  setTargetWeight: (targetKg: number | null) => void;
  addExercise: (input: { name: string; minutes: number; caloriesBurned: number; date?: string }) => ExerciseEntry;
  deleteExercise: (date: string, entryId: string) => void;
  setEatBackExerciseCalories: (enabled: boolean) => void;
  saveMealCombo: (name: string, entries: ReadonlyArray<MealEntry>) => SavedMealCombo | null;
  updateMealCombo: (comboId: string, updates: { name: string; items?: MealComboItem[] }) => void;
  deleteMealCombo: (comboId: string) => void;
  logMealCombo: (combo: SavedMealCombo, targetDate?: string) => MealEntry[];
  adjustWater: (date: string, deltaMl: number) => void;
  resetWater: (date: string) => void;
  setWaterGoal: (goalMl: number) => void;
  setFastingProtocol: (protocol: FastingProtocol) => void;
  startFast: () => void;
  adjustFastStart: (deltaMinutes: number) => void;
  discardFast: () => void;
  endFast: () => void;
  applyCaloriePlan: (profile: UserProfile) => CaloriePlanResult;
  applyAdaptiveGoal: (targetCalories: number) => void;
  dismissAdaptiveCheckIn: (dateISO?: string) => void;
  setCustomGoal: (goal: number) => void;
  setUnitSystem: (unit: UnitSystem) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setDayMacroMode: (date: string, mode: DayMacroMode) => void;
  saveCustomFood: (input: Omit<CustomFoodItem, "id" | "createdAt">) => CustomFoodItem;
  updateCustomFood: (foodId: string, updates: Omit<CustomFoodItem, "id" | "createdAt">) => void;
  deleteCustomFood: (foodId: string) => void;
  upsertMeasurement: (date: string, entry: BodyMeasurementEntry) => void;
  deleteMeasurement: (date: string) => void;
  loadSampleData: () => void;
  importBackupState: (nextState: TrackerState) => void;
  applySyncedState: (nextState: TrackerState, nextLang?: LanguageCode | null) => void;
  completeOnboarding: (payload: OnboardingCommitPayload) => void;
  skipOnboarding: () => void;
  reopenOnboarding: () => void;
  dataRevision: number;
  lastLocalEditAt: string | null;
  clearAllData: () => void;
}

const CATEGORY_KEY_MAP: Record<MealCategory, TranslationKey> = {
  Breakfast: "categoryBreakfast",
  Lunch: "categoryLunch",
  Dinner: "categoryDinner",
  Snack: "categorySnack",
};

export const GOAL_NAME_KEY_MAP: Record<FitnessGoal, TranslationKey> = {
  loseFast: "planGoalNameLoseFast",
  loseMild: "planGoalNameLoseMild",
  maintain: "planGoalNameMaintain",
  gainMild: "planGoalNameGainMild",
  gainFast: "planGoalNameGainFast",
};

function createId(prefix = "id"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function appendMealsToDateState(
  prev: TrackerState,
  targetDate: string,
  additions: ReadonlyArray<MealEntry>
): TrackerState {
  if (additions.length === 0) return prev;
  const currentList = prev.entriesByDate[targetDate] ?? [];
  const hasSnapshot = Object.prototype.hasOwnProperty.call(prev.goalByDate, targetDate);
  return {
    ...prev,
    entriesByDate: {
      ...prev.entriesByDate,
      [targetDate]: [...currentList, ...additions],
    },
    goalByDate: hasSnapshot
      ? prev.goalByDate
      : { ...prev.goalByDate, [targetDate]: prev.goal },
  };
}

const TrackerContext = createContext<TrackerContextValue | null>(null);

export function TrackerProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [language, setLanguageState] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  const [state, setState] = useState<TrackerState>(() => createEmptyTrackerState(false));
  const [todayISO, setTodayISO] = useState<string>(() => getTodayISO());
  const [selectedDate, setSelectedDateState] = useState<string>(() => getTodayISO());
  const [dataRevision, setDataRevision] = useState(0);
  const [lastLocalEditAt, setLastLocalEditAt] = useState<string | null>(null);
  const prevTodayRef = useRef(todayISO);

  // Midnight rollover: keep `todayISO` fresh and advance `selectedDate` if the user was viewing yesterday's "today".
  useEffect(() => {
    const checkDateRollover = () => {
      const nextToday = getTodayISO();
      const prevToday = prevTodayRef.current;
      if (nextToday !== prevToday) {
        prevTodayRef.current = nextToday;
        setTodayISO(nextToday);
        setSelectedDateState((curr) => (curr === prevToday ? nextToday : curr));
      }
    };

    const intervalId = setInterval(checkDateRollover, 60000);
    if (Platform.OS === "web") {
      if (typeof window === "undefined") {
        return () => clearInterval(intervalId);
      }
      const onVisibility = () => {
        if (typeof document === "undefined" || document.visibilityState === "visible") {
          checkDateRollover();
        }
      };
      window.addEventListener("focus", checkDateRollover);
      document.addEventListener("visibilitychange", onVisibility);
      return () => {
        clearInterval(intervalId);
        window.removeEventListener("focus", checkDateRollover);
        document.removeEventListener("visibilitychange", onVisibility);
      };
    }

    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") checkDateRollover();
    });
    return () => {
      clearInterval(intervalId);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const savedLang = await loadLanguagePreference();
      const deviceTags = getLocales().map((item) => item.languageTag);
      const initialLang = detectInitialLanguage(savedLang, deviceTags);
      const devSampleLoader = __DEV__
        ? (todayISO: string, lang: LanguageCode) => {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const mod = require("../lib/sampleData") as typeof import("../lib/sampleData");
            return mod.buildSampleDataset(todayISO, lang);
          }
        : undefined;
      const loadedState = await loadTrackerState(initialLang, devSampleLoader);

      if (!active) return;
      setLanguageState(initialLang);
      setState(loadedState);
      setIsReady(true);
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const persistUpdate = useCallback((updater: (prev: TrackerState) => TrackerState) => {
    setState((prev) => {
      const next = updater(prev);
      void saveTrackerState(next);
      return next;
    });
    setDataRevision((prev) => prev + 1);
    setLastLocalEditAt(new Date().toISOString());
  }, []);

  const setLanguage = useCallback((nextLang: LanguageCode) => {
    setLanguageState(nextLang);
    void saveLanguagePreference(nextLang);
    setDataRevision((prev) => prev + 1);
    setLastLocalEditAt(new Date().toISOString());
  }, []);

  const setSelectedDate = useCallback((dateStr: string) => {
    if (isValidISODate(dateStr)) {
      setSelectedDateState(clampDateToToday(dateStr, getTodayISO()));
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(language, key, params),
    [language]
  );

  const getCategoryLabel = useCallback(
    (category: MealCategory) => t(CATEGORY_KEY_MAP[category]),
    [t]
  );

  const getGoalForDate = useCallback(
    (dateKey: string) => resolveDayGoal(dateKey, state.goalByDate, state.goal),
    [state.goal, state.goalByDate]
  );

  const isFavoriteFood = useCallback(
    (name: string, category: MealCategory) =>
      isFavoriteMatch(state.favoriteFoods, name, category),
    [state.favoriteFoods]
  );

  const addMeal = useCallback(
    (
      input: {
        name: string;
        calories: number;
        category: MealCategory;
        date?: string;
      } & MacroNutrients
    ) => {
      const targetDate = input.date ?? selectedDate;
      const entry: MealEntry = {
        id: createId("meal"),
        name: input.name.trim(),
        calories: Math.round(input.calories),
        category: input.category,
        createdAt: new Date().toISOString(),
        ...sanitizeOptionalMacros(input),
      };

      persistUpdate((prev) => appendMealsToDateState(prev, targetDate, [entry]));

      return entry;
    },
    [persistUpdate, selectedDate]
  );

  const copyMeals = useCallback(
    (sourceEntries: ReadonlyArray<MealEntry>, targetDateInput?: string) => {
      const targetDate =
        targetDateInput && isValidISODate(targetDateInput) ? targetDateInput : selectedDate;
      const cloned = cloneMealEntries(sourceEntries, null, () => createId("meal"));
      if (cloned.length === 0) {
        return [];
      }

      persistUpdate((prev) => appendMealsToDateState(prev, targetDate, cloned));
      return cloned;
    },
    [persistUpdate, selectedDate]
  );

  const updateMeal = useCallback(
    (
      date: string,
      entryId: string,
      updates: { name: string; calories: number; category: MealCategory } & MacroNutrients
    ) => {
      const cleanMacros = sanitizeOptionalMacros(updates);
      persistUpdate((prev) => {
        const list = prev.entriesByDate[date] ?? [];
        const nextList = list.map((item) =>
          item.id === entryId
            ? {
                id: item.id,
                name: updates.name.trim(),
                calories: Math.round(updates.calories),
                category: updates.category,
                createdAt: item.createdAt,
                ...cleanMacros,
              }
            : item
        );
        return {
          ...prev,
          entriesByDate: {
            ...prev.entriesByDate,
            [date]: nextList,
          },
        };
      });
    },
    [persistUpdate]
  );

  const deleteMeal = useCallback(
    (date: string, entryId: string) => {
      persistUpdate((prev) => {
        const list = prev.entriesByDate[date] ?? [];
        const remaining = list.filter((item) => item.id !== entryId);
        const nextEntries = { ...prev.entriesByDate };
        if (remaining.length === 0) {
          delete nextEntries[date];
        } else {
          nextEntries[date] = remaining;
        }
        return {
          ...prev,
          entriesByDate: nextEntries,
        };
      });
    },
    [persistUpdate]
  );

  const clearDay = useCallback(
    (date: string) => {
      persistUpdate((prev) => {
        const nextEntries = { ...prev.entriesByDate };
        delete nextEntries[date];
        return {
          ...prev,
          entriesByDate: nextEntries,
        };
      });
    },
    [persistUpdate]
  );

  const toggleFavoriteFood = useCallback(
    (food: { name: string; calories: number; category: MealCategory } & MacroNutrients) => {
      persistUpdate((prev) => ({
        ...prev,
        favoriteFoods: toggleFavoriteFoodList(prev.favoriteFoods, food, () =>
          createId("fav")
        ),
      }));
    },
    [persistUpdate]
  );

  const upsertWeight = useCallback(
    (date: string, weight: number) => {
      const rounded = round1(weight);
      persistUpdate((prev) => ({
        ...prev,
        weightsByDate: {
          ...prev.weightsByDate,
          [date]: rounded,
        },
      }));
    },
    [persistUpdate]
  );

  const deleteWeight = useCallback(
    (date: string) => {
      persistUpdate((prev) => {
        const nextWeights = { ...prev.weightsByDate };
        delete nextWeights[date];
        return {
          ...prev,
          weightsByDate: nextWeights,
        };
      });
    },
    [persistUpdate]
  );

  const setTargetWeight = useCallback(
    (targetKg: number | null) => {
      const sanitized = targetKg === null ? null : sanitizeTargetWeight(targetKg);
      persistUpdate((prev) => ({
        ...prev,
        targetWeightKg: sanitized,
      }));
    },
    [persistUpdate]
  );

  const addExercise = useCallback(
    (input: { name: string; minutes: number; caloriesBurned: number; date?: string }) => {
      const targetDate =
        input.date && isValidISODate(input.date) ? input.date : selectedDate;
      const entry: ExerciseEntry = {
        id: createId("ex"),
        name: input.name.trim(),
        minutes: Math.round(input.minutes),
        caloriesBurned: Math.round(input.caloriesBurned),
        createdAt: new Date().toISOString(),
      };
      persistUpdate((prev) => ({
        ...prev,
        exerciseByDate: {
          ...prev.exerciseByDate,
          [targetDate]: [...(prev.exerciseByDate[targetDate] ?? []), entry],
        },
      }));
      return entry;
    },
    [persistUpdate, selectedDate]
  );

  const deleteExercise = useCallback(
    (date: string, entryId: string) => {
      persistUpdate((prev) => {
        const list = prev.exerciseByDate[date] ?? [];
        const remaining = list.filter((item) => item.id !== entryId);
        const nextMap = { ...prev.exerciseByDate };
        if (remaining.length === 0) {
          delete nextMap[date];
        } else {
          nextMap[date] = remaining;
        }
        return {
          ...prev,
          exerciseByDate: nextMap,
        };
      });
    },
    [persistUpdate]
  );

  const setEatBackExerciseCalories = useCallback(
    (enabled: boolean) => {
      persistUpdate((prev) => ({
        ...prev,
        eatBackExerciseCalories: Boolean(enabled),
      }));
    },
    [persistUpdate]
  );

  const saveMealCombo = useCallback(
    (name: string, entries: ReadonlyArray<MealEntry>) => {
      const combo = buildComboFromEntries(name, entries, () => createId("combo"));
      if (!combo) return null;
      persistUpdate((prev) => ({
        ...prev,
        savedMeals: [combo, ...prev.savedMeals],
      }));
      return combo;
    },
    [persistUpdate]
  );

  const updateMealCombo = useCallback(
    (comboId: string, updates: { name: string; items?: MealComboItem[] }) => {
      const trimmedName = updates.name.trim();
      if (!trimmedName) return;
      persistUpdate((prev) => ({
        ...prev,
        savedMeals: prev.savedMeals.map((combo) =>
          combo.id === comboId
            ? {
                ...combo,
                name: trimmedName,
                ...(updates.items && updates.items.length > 0
                  ? { items: updates.items }
                  : {}),
              }
            : combo
        ),
      }));
    },
    [persistUpdate]
  );

  const deleteMealCombo = useCallback(
    (comboId: string) => {
      persistUpdate((prev) => ({
        ...prev,
        savedMeals: prev.savedMeals.filter((item) => item.id !== comboId),
      }));
    },
    [persistUpdate]
  );

  const logMealCombo = useCallback(
    (combo: SavedMealCombo, targetDateInput?: string) => {
      const targetDate =
        targetDateInput && isValidISODate(targetDateInput) ? targetDateInput : selectedDate;
      const cloned = cloneComboToMealEntries(combo, () => createId("meal"));
      if (cloned.length === 0) return [];
      persistUpdate((prev) => appendMealsToDateState(prev, targetDate, cloned));
      return cloned;
    },
    [persistUpdate, selectedDate]
  );

  const adjustWater = useCallback(
    (date: string, deltaMl: number) => {
      if (!isValidISODate(date)) return;
      persistUpdate((prev) => {
        const nextVal = clampDailyWater((prev.waterMlByDate[date] ?? 0) + deltaMl);
        const nextWater = { ...prev.waterMlByDate };
        if (nextVal === 0) {
          delete nextWater[date];
        } else {
          nextWater[date] = nextVal;
        }
        return {
          ...prev,
          waterMlByDate: nextWater,
        };
      });
    },
    [persistUpdate]
  );

  const resetWater = useCallback(
    (date: string) => {
      if (!isValidISODate(date)) return;
      persistUpdate((prev) => {
        if (!Object.prototype.hasOwnProperty.call(prev.waterMlByDate, date)) {
          return prev;
        }
        const nextWater = { ...prev.waterMlByDate };
        delete nextWater[date];
        return {
          ...prev,
          waterMlByDate: nextWater,
        };
      });
    },
    [persistUpdate]
  );

  const setWaterGoal = useCallback(
    (goalMl: number) => {
      const safe = sanitizeWaterGoal(goalMl);
      persistUpdate((prev) => ({
        ...prev,
        waterGoalMl: safe,
      }));
    },
    [persistUpdate]
  );

  const setFastingProtocol = useCallback(
    (protocol: FastingProtocol) => {
      persistUpdate((prev) => ({
        ...prev,
        fastingState: {
          ...prev.fastingState,
          protocol,
        },
      }));
    },
    [persistUpdate]
  );

  const startFast = useCallback(() => {
    const startedAt = new Date().toISOString();
    persistUpdate((prev) => ({
      ...prev,
      fastingState: {
        ...prev.fastingState,
        startedAt,
      },
    }));
  }, [persistUpdate]);

  const adjustFastStart = useCallback(
    (deltaMinutes: number) => {
      persistUpdate((prev) => ({
        ...prev,
        fastingState: adjustFastingStartTime(prev.fastingState, deltaMinutes, Date.now()),
      }));
    },
    [persistUpdate]
  );

  const discardFast = useCallback(() => {
    persistUpdate((prev) => ({
      ...prev,
      fastingState: discardActiveFast(prev.fastingState),
    }));
  }, [persistUpdate]);

  const endFast = useCallback(() => {
    persistUpdate((prev) => ({
      ...prev,
      fastingState: completeFastingSession(
        prev.fastingState,
        Date.now(),
        () => createId("fast")
      ),
    }));
  }, [persistUpdate]);

  const applyAdaptiveGoal = useCallback(
    (targetCalories: number) => {
      const rounded = Math.max(1200, Math.min(10000, Math.round(targetCalories)));
      const currentToday = getTodayISO();
      persistUpdate((prev) => ({
        ...prev,
        goal: rounded,
        lastAdaptiveCheckInDate: currentToday,
        goalByDate: {
          ...prev.goalByDate,
          [selectedDate]: rounded,
          [currentToday]: rounded,
        },
      }));
    },
    [persistUpdate, selectedDate]
  );

  const dismissAdaptiveCheckIn = useCallback(
    (dateISO?: string) => {
      const target = dateISO && isValidISODate(dateISO) ? dateISO : getTodayISO();
      persistUpdate((prev) => ({
        ...prev,
        lastAdaptiveCheckInDate: target,
      }));
    },
    [persistUpdate]
  );

  const setUnitSystem = useCallback(
    (unit: UnitSystem) => {
      persistUpdate((prev) => ({
        ...prev,
        unitSystem: unit === "imperial" ? "imperial" : "metric",
      }));
    },
    [persistUpdate]
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      persistUpdate((prev) => ({
        ...prev,
        themeMode: mode === "light" || mode === "dark" ? mode : "system",
      }));
    },
    [persistUpdate]
  );

  const applyCaloriePlan = useCallback(
    (profile: UserProfile): CaloriePlanResult => {
      const result = calculateCaloriePlan(profile);
      if (result.errorKey || typeof result.targetCalories !== "number") {
        return result;
      }

      const targetCalories = result.targetCalories;
      const todayISO = getTodayISO();
      persistUpdate((prev) => ({
        ...prev,
        profile: { ...profile },
        goal: targetCalories,
        goalByDate: {
          ...prev.goalByDate,
          [selectedDate]: targetCalories,
          [todayISO]: targetCalories,
        },
        plannedGoalType: profile.goal,
      }));
      return result;
    },
    [persistUpdate, selectedDate]
  );

  const setCustomGoal = useCallback(
    (goal: number) => {
      const rounded = Math.round(goal);
      const currentToday = getTodayISO();
      persistUpdate((prev) => ({
        ...prev,
        goal: rounded,
        goalByDate: {
          ...prev.goalByDate,
          [selectedDate]: rounded,
          [currentToday]: rounded,
        },
        // Preserve plannedGoalType so Goal ETA and Adaptive TDEE retain the user's goal direction.
      }));
    },
    [persistUpdate, selectedDate]
  );

  const setDayMacroMode = useCallback(
    (date: string, mode: DayMacroMode) => {
      if (!isValidISODate(date)) return;
      persistUpdate((prev) => ({
        ...prev,
        dayModeByDate: {
          ...prev.dayModeByDate,
          [date]: mode,
        },
      }));
    },
    [persistUpdate]
  );

  const saveCustomFood = useCallback(
    (input: Omit<CustomFoodItem, "id" | "createdAt">): CustomFoodItem => {
      const created: CustomFoodItem = {
        ...input,
        id: createId("custom"),
        name: input.name.trim(),
        createdAt: new Date().toISOString(),
      };
      persistUpdate((prev) => ({
        ...prev,
        customFoods: [created, ...prev.customFoods],
      }));
      return created;
    },
    [persistUpdate]
  );

  const updateCustomFood = useCallback(
    (foodId: string, updates: Omit<CustomFoodItem, "id" | "createdAt">) => {
      const trimmedName = updates.name.trim();
      if (!trimmedName) return;
      persistUpdate((prev) => ({
        ...prev,
        customFoods: prev.customFoods.map((item) =>
          item.id === foodId
            ? {
                ...updates,
                id: item.id,
                name: trimmedName,
                createdAt: item.createdAt,
              }
            : item
        ),
      }));
    },
    [persistUpdate]
  );

  const deleteCustomFood = useCallback(
    (foodId: string) => {
      persistUpdate((prev) => ({
        ...prev,
        customFoods: prev.customFoods.filter((item) => item.id !== foodId),
      }));
    },
    [persistUpdate]
  );

  const upsertMeasurement = useCallback(
    (date: string, entry: BodyMeasurementEntry) => {
      if (!isValidISODate(date)) return;
      persistUpdate((prev) => ({
        ...prev,
        measurementsByDate: {
          ...prev.measurementsByDate,
          [date]: entry,
        },
      }));
    },
    [persistUpdate]
  );

  const deleteMeasurement = useCallback(
    (date: string) => {
      persistUpdate((prev) => {
        if (!Object.prototype.hasOwnProperty.call(prev.measurementsByDate, date)) return prev;
        const next = { ...prev.measurementsByDate };
        delete next[date];
        return { ...prev, measurementsByDate: next };
      });
    },
    [persistUpdate]
  );

  const replaceTrackerState = useCallback((nextState: TrackerState) => {
    setState(nextState);
    void saveTrackerState(nextState);
    setDataRevision((prev) => prev + 1);
    setLastLocalEditAt(new Date().toISOString());
  }, []);

  const applySyncedState = useCallback(
    (nextState: TrackerState, nextLang?: LanguageCode | null) => {
      const normalized: TrackerState =
        nextState.profile ||
        Object.keys(nextState.entriesByDate).length > 0 ||
        Object.keys(nextState.weightsByDate).length > 0
          ? { ...nextState, hasCompletedOnboarding: true }
          : nextState;
      setState(normalized);
      void saveTrackerState(normalized);
      if (nextLang) {
        setLanguageState(nextLang);
        void saveLanguagePreference(nextLang);
      }
    },
    []
  );

  const completeOnboarding = useCallback(
    (payload: OnboardingCommitPayload) => {
      persistUpdate((prev) => buildOnboardingCommitState(prev, payload));
    },
    [persistUpdate]
  );

  const skipOnboarding = useCallback(() => {
    persistUpdate((prev) => ({
      ...prev,
      hasCompletedOnboarding: true,
      clearedByUser: true,
    }));
  }, [persistUpdate]);

  const reopenOnboarding = useCallback(() => {
    setState((prev) => {
      const next = { ...prev, hasCompletedOnboarding: false };
      void saveTrackerState(next);
      return next;
    });
  }, []);

  const loadSampleData = useCallback(() => {
    if (__DEV__) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("../lib/sampleData") as typeof import("../lib/sampleData");
      replaceTrackerState(mod.buildSampleDataset(getTodayISO(), language));
    }
  }, [language, replaceTrackerState]);

  const importBackupState = useCallback(
    (nextState: TrackerState) => {
      replaceTrackerState(nextState);
    },
    [replaceTrackerState]
  );

  const clearAllData = useCallback(() => {
    replaceTrackerState(createEmptyTrackerState(true));
  }, [replaceTrackerState]);

  const value = useMemo<TrackerContextValue>(
    () => ({
      isReady,
      language,
      setLanguage,
      t,
      state,
      todayISO,
      selectedDate,
      setSelectedDate,
      getGoalForDate,
      getCategoryLabel,
      isFavoriteFood,
      addMeal,
      copyMeals,
      updateMeal,
      deleteMeal,
      clearDay,
      toggleFavoriteFood,
      upsertWeight,
      deleteWeight,
      setTargetWeight,
      addExercise,
      deleteExercise,
      setEatBackExerciseCalories,
      saveMealCombo,
      updateMealCombo,
      deleteMealCombo,
      logMealCombo,
      adjustWater,
      resetWater,
      setWaterGoal,
      setFastingProtocol,
      startFast,
      adjustFastStart,
      discardFast,
      endFast,
      applyCaloriePlan,
      applyAdaptiveGoal,
      dismissAdaptiveCheckIn,
      setCustomGoal,
      setUnitSystem,
      setThemeMode,
      setDayMacroMode,
      saveCustomFood,
      updateCustomFood,
      deleteCustomFood,
      upsertMeasurement,
      deleteMeasurement,
      loadSampleData,
      importBackupState,
      applySyncedState,
      completeOnboarding,
      skipOnboarding,
      reopenOnboarding,
      dataRevision,
      lastLocalEditAt,
      clearAllData,
    }),
    [
      isReady,
      language,
      setLanguage,
      t,
      state,
      todayISO,
      selectedDate,
      setSelectedDate,
      getGoalForDate,
      getCategoryLabel,
      isFavoriteFood,
      addMeal,
      copyMeals,
      updateMeal,
      deleteMeal,
      clearDay,
      toggleFavoriteFood,
      upsertWeight,
      deleteWeight,
      setTargetWeight,
      addExercise,
      deleteExercise,
      setEatBackExerciseCalories,
      saveMealCombo,
      updateMealCombo,
      deleteMealCombo,
      logMealCombo,
      adjustWater,
      resetWater,
      setWaterGoal,
      setFastingProtocol,
      startFast,
      adjustFastStart,
      discardFast,
      endFast,
      applyCaloriePlan,
      applyAdaptiveGoal,
      dismissAdaptiveCheckIn,
      setCustomGoal,
      setUnitSystem,
      setThemeMode,
      setDayMacroMode,
      saveCustomFood,
      updateCustomFood,
      deleteCustomFood,
      upsertMeasurement,
      deleteMeasurement,
      loadSampleData,
      importBackupState,
      applySyncedState,
      completeOnboarding,
      skipOnboarding,
      reopenOnboarding,
      dataRevision,
      lastLocalEditAt,
      clearAllData,
    ]
  );

  return <TrackerContext.Provider value={value}>{children}</TrackerContext.Provider>;
}

export function useTracker(): TrackerContextValue {
  const ctx = useContext(TrackerContext);
  if (!ctx) {
    throw new Error("useTracker must be used within TrackerProvider");
  }
  return ctx;
}
