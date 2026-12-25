import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AddMealModal, type AddMealPrefill } from "../../components/AddMealModal";
import { AppCard } from "../../components/AppCard";
import { CalorieRing } from "../../components/CalorieRing";
import { CopyYesterdayModal } from "../../components/CopyYesterdayModal";
import { DateBar } from "../../components/DateBar";
import { ExerciseCard } from "../../components/ExerciseCard";
import { FastingCard } from "../../components/FastingCard";
import { FoodLibraryModal } from "../../components/FoodLibraryModal";
import { MealCombosModal } from "../../components/MealCombosModal";
import { MealEditorModal } from "../../components/MealEditorModal";
import { ShareDayModal } from "../../components/ShareDayModal";
import { SheetModal } from "../../components/SheetModal";
import { WaterTrackerCard } from "../../components/WaterTrackerCard";
import {
  CATEGORY_COLORS,
  COLORS,
  MACRO_COLORS,
  RADII,
  WATER_COLORS,
} from "../../constants/theme";
import { GOAL_NAME_KEY_MAP, useTracker } from "../../context/TrackerContext";
import { calculateLoggingStreak, isMinorOverage, sumDayCalories } from "../../lib/calendar";
import { confirmAction } from "../../lib/confirm";
import { getPreviousDayMealsSummary } from "../../lib/copyMeals";
import { getTodayISO, suggestMealCategoryByHour } from "../../lib/date";
import { sumDayExerciseCalories } from "../../lib/exercise";
import { calculateFastingProgress, formatDurationHM } from "../../lib/fasting";
import { scaleFoodByGrams, scaleStarterFood, type StarterFoodItem } from "../../lib/foodLibrary";
import {
  applyMacroCycling,
  calculateMacroTargets,
  calculateProteinDensity,
  DEFAULT_FIBER_TARGET_G,
  hasMacroValues,
  sumDayMacros,
  WHO_SODIUM_LIMIT_MG,
} from "../../lib/macros";
import { buildQuickFoodSuggestions } from "../../lib/recents";
import { getWaterSummary, WATER_STEP_ML } from "../../lib/water";
import { getLatestWeightKg } from "../../lib/weight";
import {
  MEAL_CATEGORIES,
  type MacroNutrients,
  type MealCategory,
  type MealEntry,
  type SavedMealCombo,
} from "../../types/tracker";

type HabitSheetKey = "water" | "exercise" | "fasting" | null;
type RingLens = "calories" | "protein";
interface UndoToastState {
  text: string;
  onUndo?: () => void;
}

export default function TodayScreen() {
  const {
    language,
    state,
    todayISO,
    selectedDate,
    getGoalForDate,
    getCategoryLabel,
    isFavoriteFood,
    addMeal,
    copyMeals,
    logMealCombo,
    updateMeal,
    deleteMeal,
    clearDay,
    adjustWater,
    toggleFavoriteFood,
    setDayMacroMode,
    clearAllData,
    reopenOnboarding,
    t,
  } = useTracker();

  const [undoToast, setUndoToast] = useState<UndoToastState | null>(null);
  const [ringLens, setRingLens] = useState<RingLens>("calories");
  const [showShareModal, setShowShareModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MealEntry | null>(null);
  const [showAddMeal, setShowAddMeal] = useState(false);
  const [focusQuickParse, setFocusQuickParse] = useState(false);
  const [starterDismissed, setStarterDismissed] = useState(false);
  const [addMealCategory, setAddMealCategory] = useState<MealCategory>("Breakfast");
  const [addMealPrefill, setAddMealPrefill] = useState<AddMealPrefill | null>(null);
  const [showCopyModal, setShowCopyModal] = useState(false);
  const [showFoodLibrary, setShowFoodLibrary] = useState(false);
  const [libraryInitialCategory, setLibraryInitialCategory] = useState<MealCategory | null>(null);
  const [showCombosModal, setShowCombosModal] = useState(false);
  const [activeHabit, setActiveHabit] = useState<HabitSheetKey>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isFastingActive = Boolean(state.fastingState.startedAt);

  useEffect(() => {
    setUndoToast(null);
  }, [selectedDate]);

  useEffect(() => {
    if (!undoToast) return;
    const timer = setTimeout(() => setUndoToast(null), 6000);
    return () => clearTimeout(timer);
  }, [undoToast]);

  useEffect(() => {
    if (!isFastingActive) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, [isFastingActive]);

  const entries = useMemo(
    () => state.entriesByDate[selectedDate] ?? [],
    [state.entriesByDate, selectedDate]
  );

  const consumed = useMemo(() => sumDayCalories(entries), [entries]);
  const exerciseEntries = useMemo(
    () => state.exerciseByDate[selectedDate] ?? [],
    [state.exerciseByDate, selectedDate]
  );
  const burned = useMemo(() => sumDayExerciseCalories(exerciseEntries), [exerciseEntries]);
  const netCalories = consumed - burned;
  const dayMacros = useMemo(() => sumDayMacros(entries), [entries]);
  const dayGoal = getGoalForDate(selectedDate);
  const dayMode = state.dayModeByDate[selectedDate] ?? "rest";
  const effectiveWeightKg = useMemo(
    () => getLatestWeightKg(state.weightsByDate, selectedDate)?.weight ?? state.profile?.weightKg,
    [state.weightsByDate, selectedDate, state.profile?.weightKg]
  );
  const baseMacroTargets = useMemo(
    () => calculateMacroTargets(dayGoal, effectiveWeightKg, state.profile?.goal),
    [dayGoal, effectiveWeightKg, state.profile?.goal]
  );
  const macroTargets = useMemo(
    () => applyMacroCycling(baseMacroTargets, dayMode),
    [baseMacroTargets, dayMode]
  );
  const effectiveBudget = state.eatBackExerciseCalories ? dayGoal + burned : dayGoal;
  const diff = effectiveBudget - consumed;
  const isOver = diff < 0;
  const isOverMajor = isOver && !isMinorOverage(consumed, effectiveBudget);
  const rawPercent =
    effectiveBudget > 0 ? Math.max(0, Math.round((consumed / effectiveBudget) * 100)) : 0;
  const proteinRemaining = Math.max(0, Math.round(macroTargets.proteinG - dayMacros.proteinG));
  const proteinMet = dayMacros.proteinG >= macroTargets.proteinG;
  const proteinPercent =
    macroTargets.proteinG > 0
      ? Math.max(0, Math.round((dayMacros.proteinG / macroTargets.proteinG) * 100))
      : 0;
  const proteinDensity = useMemo(
    () =>
      calculateProteinDensity(
        dayMacros.hasAnyMacros ? dayMacros.proteinG : undefined,
        consumed
      ),
    [dayMacros.hasAnyMacros, dayMacros.proteinG, consumed]
  );

  const waterSummary = useMemo(
    () => getWaterSummary(state.waterMlByDate[selectedDate] ?? 0, state.waterGoalMl),
    [state.waterMlByDate, selectedDate, state.waterGoalMl]
  );

  const fastingProgress = useMemo(
    () => calculateFastingProgress(state.fastingState, nowMs),
    [state.fastingState, nowMs]
  );

  const groupedEntries = useMemo(() => {
    const groups: Record<MealCategory, MealEntry[]> = {
      Breakfast: [],
      Lunch: [],
      Dinner: [],
      Snack: [],
    };
    for (const item of entries) {
      groups[item.category].push(item);
    }
    return groups;
  }, [entries]);

  const categoryTotals = useMemo(() => {
    const totals: Record<MealCategory, number> = {
      Breakfast: 0,
      Lunch: 0,
      Dinner: 0,
      Snack: 0,
    };
    for (const item of entries) {
      totals[item.category] += item.calories;
    }
    return totals;
  }, [entries]);

  const quickSuggestions = useMemo(
    () => buildQuickFoodSuggestions(state.entriesByDate, state.favoriteFoods, 10),
    [state.entriesByDate, state.favoriteFoods]
  );

  const yesterdaySummary = useMemo(
    () => getPreviousDayMealsSummary(state.entriesByDate, selectedDate),
    [state.entriesByDate, selectedDate]
  );

  const currentStreak = useMemo(
    () => calculateLoggingStreak(state.entriesByDate, todayISO),
    [state.entriesByDate, todayISO]
  );

  const openAddMealSheet = (category?: MealCategory, autoQuickParse = false) => {
    const defaultCat =
      category ??
      (selectedDate === todayISO
        ? suggestMealCategoryByHour(new Date().getHours())
        : (MEAL_CATEGORIES.find((cat) => groupedEntries[cat].length === 0) ?? "Breakfast"));
    setAddMealPrefill(null);
    setAddMealCategory(defaultCat);
    setFocusQuickParse(autoQuickParse);
    setShowAddMeal(true);
  };

  const handleAddMealsBatchFromSheet = (
    items: Array<{ name: string; calories: number; category: MealCategory } & MacroNutrients>
  ) => {
    if (items.length === 0) return;
    const created: MealEntry[] = [];
    for (const item of items) {
      created.push(addMeal({ ...item, date: selectedDate }));
    }
    const total = sumDayCalories(created);
    setUndoToast({
      text: t("quickParseBatchAddedStatus", { count: created.length, calories: total }),
      onUndo: () => {
        for (const entry of created) {
          deleteMeal(selectedDate, entry.id);
        }
        setUndoToast(null);
      },
    });
  };

  const handleDuplicateMeal = (
    payload: { name: string; calories: number; category: MealCategory } & MacroNutrients
  ) => {
    const created = addMeal({ ...payload, date: selectedDate });
    setUndoToast({
      text: t("duplicatedMealStatus", { name: payload.name, calories: payload.calories }),
      onUndo: () => {
        deleteMeal(selectedDate, created.id);
        setUndoToast(null);
      },
    });
  };

  const handleAddMealFromSheet = (
    payload: { name: string; calories: number; category: MealCategory } & MacroNutrients
  ) => {
    const created = addMeal({
      ...payload,
      date: selectedDate,
    });
    setUndoToast({
      text: t("quickAddAddedStatus", {
        name: payload.name,
        calories: payload.calories,
      }),
      onUndo: () => {
        deleteMeal(selectedDate, created.id);
        setUndoToast(null);
      },
    });
  };

  const handleSelectLibraryFood = (
    item: StarterFoodItem,
    multiplier: number,
    customGrams?: number,
    categoryOverride?: MealCategory
  ) => {
    const scaled =
      typeof customGrams === "number"
        ? scaleFoodByGrams(item, customGrams, language)
        : scaleStarterFood(item, multiplier, language);
    const targetCat = categoryOverride ?? item.category;
    setAddMealCategory(targetCat);
    setAddMealPrefill({
      name: scaled.name,
      calories: scaled.calories,
      category: targetCat,
      proteinG: scaled.proteinG,
      carbsG: scaled.carbsG,
      fatG: scaled.fatG,
      fiberG: scaled.fiberG,
      sodiumMg: scaled.sodiumMg,
    });
    setShowAddMeal(true);
  };

  const handleQuickAddLibraryFood = (
    item: StarterFoodItem,
    multiplier: number,
    customGrams?: number,
    categoryOverride?: MealCategory
  ) => {
    const scaled =
      typeof customGrams === "number"
        ? scaleFoodByGrams(item, customGrams, language)
        : scaleStarterFood(item, multiplier, language);
    const targetCat = categoryOverride ?? item.category;
    const created = addMeal({
      name: scaled.name,
      calories: scaled.calories,
      category: targetCat,
      date: selectedDate,
      proteinG: scaled.proteinG,
      carbsG: scaled.carbsG,
      fatG: scaled.fatG,
      fiberG: scaled.fiberG,
      sodiumMg: scaled.sodiumMg,
    });
    setUndoToast({
      text: t("quickAddAddedStatus", { name: scaled.name, calories: scaled.calories }),
      onUndo: () => {
        deleteMeal(selectedDate, created.id);
        setUndoToast(null);
      },
    });
  };

  const handleDeleteMealWithUndo = (entry: MealEntry) => {
    deleteMeal(selectedDate, entry.id);
    setUndoToast({
      text: t("deletedMealStatus", { name: entry.name, calories: entry.calories }),
      onUndo: () => {
        addMeal({
          name: entry.name,
          calories: entry.calories,
          category: entry.category,
          date: selectedDate,
          proteinG: entry.proteinG,
          carbsG: entry.carbsG,
          fatG: entry.fatG,
          fiberG: entry.fiberG,
          sodiumMg: entry.sodiumMg,
        });
        setUndoToast(null);
      },
    });
  };

  const handleLogCombo = (combo: SavedMealCombo) => {
    const added = logMealCombo(combo, selectedDate);
    if (added.length === 0) return;
    const totalCalories = sumDayCalories(added);
    setUndoToast({
      text: t("combosLoggedStatus", { name: combo.name, calories: totalCalories }),
      onUndo: () => {
        for (const item of added) {
          deleteMeal(selectedDate, item.id);
        }
        setUndoToast(null);
      },
    });
  };

  const handleCopyMeals = (selected: MealEntry[]) => {
    const copied = copyMeals(selected, selectedDate);
    if (copied.length === 0) return;

    const totalCalories = sumDayCalories(copied);
    setUndoToast({
      text:
        copied.length === 1
          ? t("copyMealsSuccessOne", {
              calories: totalCalories,
              date: yesterdaySummary.sourceDate,
            })
          : t("copyMealsSuccessMany", {
              count: copied.length,
              calories: totalCalories,
              date: yesterdaySummary.sourceDate,
            }),
      onUndo: () => {
        for (const item of copied) {
          deleteMeal(selectedDate, item.id);
        }
        setUndoToast(null);
      },
    });
  };

  const handleClearDay = async () => {
    const confirmed = await confirmAction(
      t("clearDayButton"),
      t("confirmClearDay", { date: selectedDate }),
      t("clearDayButton"),
      t("cancelButton")
    );
    if (confirmed) {
      clearDay(selectedDate);
    }
  };

  const waterColor = waterSummary.reached ? COLORS.accent : WATER_COLORS.primary;
  const fastingColor = fastingProgress.reached ? COLORS.accent : "#7C3AED";
  const habitSheetTitle =
    activeHabit === "water"
      ? t("waterHeading")
      : activeHabit === "exercise"
        ? t("exerciseHeading")
        : activeHabit === "fasting"
          ? t("fastingHeading")
          : "";

  return (
    <View style={styles.screen}>
      <View style={styles.pinnedDateWrap}>
        <View style={styles.pinnedDateInner}>
          <DateBar />
        </View>
      </View>

      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.inner}>
          {__DEV__ && state.isSampleData ? (
            <View style={styles.sampleBanner}>
              <Text style={styles.sampleBannerText} numberOfLines={1}>
                {t("sampleBannerText")}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={clearAllData}
                style={({ pressed }) => [
                  styles.sampleClearBtn,
                  pressed && styles.sampleClearPressed,
                ]}
              >
                <Text style={styles.sampleClearText}>{t("clearSampleButton")}</Text>
              </Pressable>
            </View>
          ) : null}

          {state.hasCompletedOnboarding && !state.profile ? (
            <View style={styles.setupBanner}>
              <View style={styles.setupBannerLeft}>
                <Ionicons name="sparkles-outline" size={15} color={COLORS.accent} />
                <Text style={styles.setupBannerText} numberOfLines={1}>
                  {t("obTodaySetupBanner")}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={reopenOnboarding}
                style={({ pressed }) => [
                  styles.setupBannerBtn,
                  pressed && styles.groupAddPressed,
                ]}
              >
                <Text style={styles.setupBannerBtnText}>
                  {t("obTodaySetupBannerAction")}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <AppCard style={styles.heroCard}>
            <View style={styles.ringHeroRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("ringLensToggleAria")}
                onPress={() =>
                  setRingLens((prev) => (prev === "calories" ? "protein" : "calories"))
                }
                style={styles.ringTapWrap}
              >
                {ringLens === "calories" ? (
                  <CalorieRing
                    remainingKcal={diff}
                    percentRaw={rawPercent}
                    isOver={isOver}
                    isOverMajor={isOverMajor}
                    label={t(isOver ? "ringOverLabel" : "ringRemainingLabel")}
                    unit={t("unitKcal")}
                  />
                ) : (
                  <CalorieRing
                    remainingKcal={proteinMet ? Math.round(dayMacros.proteinG) : proteinRemaining}
                    percentRaw={proteinPercent}
                    isOver={false}
                    colorOverride={MACRO_COLORS.protein.bar}
                    label={t(proteinMet ? "ringProteinMetLabel" : "ringProteinLabel")}
                    unit="g"
                  />
                )}
                <View style={styles.lensPill}>
                  <Text style={styles.lensPillText}>
                    {ringLens === "calories" ? "kcal ⇄ P" : "P ⇄ kcal"}
                  </Text>
                </View>
              </Pressable>

              <View style={styles.ringBreakdownCol}>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownLabel}>{t("dailyGoalLabel")}</Text>
                  <Text style={styles.breakdownValue}>
                    {dayGoal} {t("unitKcal")}
                  </Text>
                </View>
                <View style={styles.badgeRow}>
                  {state.plannedGoalType ? (
                    <View style={styles.goalBadge}>
                      <Text style={styles.goalBadgeText} numberOfLines={1}>
                        {t(GOAL_NAME_KEY_MAP[state.plannedGoalType])}
                      </Text>
                    </View>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("dayModeToggleAria")}
                    onPress={() =>
                      setDayMacroMode(
                        selectedDate,
                        dayMode === "rest" ? "training" : "rest"
                      )
                    }
                    style={({ pressed }) => [
                      styles.dayModePill,
                      dayMode === "training" && styles.dayModePillActive,
                      pressed && styles.actionPressed,
                    ]}
                  >
                    <Ionicons
                      name={dayMode === "training" ? "barbell-outline" : "moon-outline"}
                      size={11}
                      color={dayMode === "training" ? COLORS.infoText : COLORS.muted}
                    />
                    <Text
                      style={[
                        styles.dayModePillText,
                        dayMode === "training" && styles.dayModePillTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {t(dayMode === "training" ? "dayModeTraining" : "dayModeRest")}
                    </Text>
                  </Pressable>
                  {currentStreak >= 2 ? (
                    <View style={styles.streakPill}>
                      <Ionicons name="flame" size={11} color={COLORS.warning} />
                      <Text style={styles.streakPillText} numberOfLines={1}>
                        {t("todayStreakPill", { days: currentStreak })}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownLabel}>{t("foodLabelShort")}</Text>
                  <Text style={styles.breakdownValue}>
                    {consumed} {t("unitKcal")}
                  </Text>
                </View>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownLabel}>{t("exerciseLabelShort")}</Text>
                  <Text
                    style={[
                      styles.breakdownValue,
                      burned > 0 && styles.burnedAccentText,
                    ]}
                  >
                    {burned > 0 ? `-${burned}` : "0"} {t("unitKcal")}
                  </Text>
                </View>
                {!state.eatBackExerciseCalories && burned > 0 ? (
                  <View style={styles.densityMetaRow}>
                    <Text style={styles.exerciseSeparateNote}>
                      {t("todayExerciseTrackedSeparately")}
                    </Text>
                  </View>
                ) : null}
                <View style={[styles.breakdownRow, styles.breakdownDivider]}>
                  <Text style={styles.breakdownLabelStrong}>{t("netLabelShort")}</Text>
                  <Text style={styles.breakdownValueStrong}>
                    {netCalories} {t("unitKcal")}
                  </Text>
                </View>
                {proteinDensity !== null ? (
                  <View style={styles.densityMetaRow}>
                    <Text style={styles.densityMetaText}>
                      {t("ringProteinDensity", { density: proteinDensity })}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {consumed > 0 ? (
              <View style={styles.spreadWrap}>
                <View style={styles.spreadTrack}>
                  {MEAL_CATEGORIES.filter((cat) => categoryTotals[cat] > 0).map((cat) => (
                    <View
                      key={cat}
                      style={[
                        styles.spreadSegment,
                        {
                          flex: categoryTotals[cat],
                          backgroundColor: CATEGORY_COLORS[cat].text,
                        },
                      ]}
                    />
                  ))}
                </View>
                <View style={styles.spreadLegend}>
                  {MEAL_CATEGORIES.filter((cat) => categoryTotals[cat] > 0).map((cat) => (
                    <View key={cat} style={styles.spreadLegendItem}>
                      <View
                        style={[
                          styles.spreadDot,
                          { backgroundColor: CATEGORY_COLORS[cat].text },
                        ]}
                      />
                      <Text style={styles.spreadLegendText}>
                        {getCategoryLabel(cat)} {categoryTotals[cat]}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {dayMacros.hasAnyMacros ? (
              <View style={styles.macroSummaryRow}>
                {(
                  [
                    {
                      key: "protein",
                      labelKey: "macroProteinShort" as const,
                      current: dayMacros.proteinG,
                      target: macroTargets.proteinG,
                      color: MACRO_COLORS.protein.bar,
                    },
                    {
                      key: "carbs",
                      labelKey: "macroCarbsShort" as const,
                      current: dayMacros.carbsG,
                      target: macroTargets.carbsG,
                      color: MACRO_COLORS.carbs.bar,
                    },
                    {
                      key: "fat",
                      labelKey: "macroFatShort" as const,
                      current: dayMacros.fatG,
                      target: macroTargets.fatG,
                      color: MACRO_COLORS.fat.bar,
                    },
                  ] as const
                ).map((item) => {
                  const pct =
                    item.target > 0
                      ? Math.min(100, Math.round((item.current / item.target) * 100))
                      : 0;
                  return (
                    <View key={item.key} style={styles.macroSummaryTile}>
                      <Text style={styles.macroSummaryLabel}>{t(item.labelKey)}</Text>
                      <Text style={styles.macroSummaryValue} numberOfLines={1}>
                        {t("macroTargetRatio", { current: item.current, target: item.target })}
                      </Text>
                      <View style={styles.macroBarTrack}>
                        <View
                          style={[
                            styles.macroBarFill,
                            { width: `${pct}%`, backgroundColor: item.color },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}
            {dayMacros.hasAnyMicros ? (
              <View style={styles.microSummaryRow}>
                <View style={styles.microPill}>
                  <Text style={styles.microLabel}>{t("macroFiberShort")}</Text>
                  <Text style={styles.microVal} numberOfLines={1}>
                    {t("microRatioFiber", {
                      current: dayMacros.fiberG,
                      target: DEFAULT_FIBER_TARGET_G,
                    })}
                  </Text>
                </View>
                <View
                  style={[
                    styles.microPill,
                    dayMacros.sodiumMg > WHO_SODIUM_LIMIT_MG
                      ? styles.microPillOver
                      : dayMacros.sodiumMg >= WHO_SODIUM_LIMIT_MG * 0.85
                        ? styles.microPillWarn
                        : null,
                  ]}
                >
                  <Text style={styles.microLabel}>{t("macroSodiumShort")}</Text>
                  <Text
                    style={[
                      styles.microVal,
                      dayMacros.sodiumMg > WHO_SODIUM_LIMIT_MG
                        ? styles.microValOver
                        : dayMacros.sodiumMg >= WHO_SODIUM_LIMIT_MG * 0.85
                          ? styles.microValWarn
                          : null,
                    ]}
                    numberOfLines={1}
                  >
                    {t("microRatioSodium", {
                      current: dayMacros.sodiumMg,
                      target: WHO_SODIUM_LIMIT_MG,
                    })}
                  </Text>
                </View>
              </View>
            ) : null}
          </AppCard>

          <View style={styles.habitStrip}>
            <View style={styles.habitTileWrap}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("todayHabitWater")}
                onPress={() => setActiveHabit("water")}
                style={({ pressed }) => [styles.habitTileMain, pressed && styles.habitPressed]}
              >
                <View style={styles.habitLabelRow}>
                  <Ionicons
                    name={waterSummary.reached ? "water" : "water-outline"}
                    size={15}
                    color={waterColor}
                  />
                  <Text style={styles.habitLabel} numberOfLines={1}>
                    {t("todayHabitWater")}
                  </Text>
                </View>
                <Text style={[styles.habitValue, { color: waterColor }]} numberOfLines={1}>
                  {waterSummary.currentMl}/{waterSummary.goalMl}
                </Text>
                <View style={styles.habitTrack}>
                  <View
                    style={[
                      styles.habitFill,
                      { width: `${waterSummary.percentBar}%`, backgroundColor: waterColor },
                    ]}
                  />
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("waterPlus250")}
                onPress={() => adjustWater(selectedDate, WATER_STEP_ML)}
                style={({ pressed }) => [styles.waterQuickBtn, pressed && styles.waterQuickPressed]}
              >
                <Text style={styles.waterQuickText}>+250</Text>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("todayHabitExercise")}
              onPress={() => setActiveHabit("exercise")}
              style={({ pressed }) => [styles.habitTile, pressed && styles.habitPressed]}
            >
              <View style={styles.habitLabelRow}>
                <Ionicons name="flame-outline" size={15} color={COLORS.warning} />
                <Text style={styles.habitLabel} numberOfLines={1}>
                  {t("todayHabitExercise")}
                </Text>
              </View>
              <Text
                style={[styles.habitValue, burned > 0 && { color: COLORS.warning }]}
                numberOfLines={1}
              >
                {burned > 0 ? `-${burned}` : "0"} {t("unitKcal")}
              </Text>
              <Text style={styles.habitSub} numberOfLines={1}>
                {exerciseEntries.length > 0
                  ? t("todayExerciseCount", { count: exerciseEntries.length })
                  : t("todayNoMealsInCategory")}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("todayHabitFasting")}
              onPress={() => setActiveHabit("fasting")}
              style={({ pressed }) => [styles.habitTile, pressed && styles.habitPressed]}
            >
              <View style={styles.habitLabelRow}>
                <Ionicons name="timer-outline" size={15} color={fastingColor} />
                <Text style={styles.habitLabel} numberOfLines={1}>
                  {t("todayHabitFasting")}
                </Text>
              </View>
              <Text
                style={[
                  styles.habitValue,
                  fastingProgress.isActive && { color: fastingColor },
                ]}
                numberOfLines={1}
              >
                {fastingProgress.isActive
                  ? formatDurationHM(fastingProgress.elapsedMs)
                  : t("todayFastingReady")}
              </Text>
              {fastingProgress.isActive ? (
                <View style={styles.habitTrack}>
                  <View
                    style={[
                      styles.habitFill,
                      {
                        width: `${fastingProgress.percentBar}%`,
                        backgroundColor: fastingColor,
                      },
                    ]}
                  />
                </View>
              ) : (
                <Text style={styles.habitSub} numberOfLines={1}>
                  {state.fastingState.protocol}
                </Text>
              )}
            </Pressable>
          </View>

          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => openAddMealSheet()}
              style={({ pressed }) => [
                styles.actionTile,
                styles.actionTilePrimary,
                pressed && styles.primaryBtnPressed,
              ]}
            >
              <Ionicons name="add-circle" size={19} color="#FFFFFF" />
              <Text style={styles.actionPrimaryText} numberOfLines={1}>
                {t("todayLogMealButton")}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setLibraryInitialCategory(null);
                setShowFoodLibrary(true);
              }}
              style={({ pressed }) => [styles.actionTile, pressed && styles.actionPressed]}
            >
              <Ionicons name="book-outline" size={18} color={COLORS.accent} />
              <Text style={styles.actionSecondaryText} numberOfLines={1}>
                {t("foodLibraryButton")}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => setShowCombosModal(true)}
              style={({ pressed }) => [styles.actionTile, pressed && styles.actionPressed]}
            >
              <Ionicons name="layers-outline" size={18} color={COLORS.infoText} />
              <Text style={styles.actionSecondaryText} numberOfLines={1}>
                {t("combosButton")}
              </Text>
            </Pressable>

            {yesterdaySummary.count > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("copyYesterdayTitle")}
                onPress={() => setShowCopyModal(true)}
                style={({ pressed }) => [styles.actionTile, pressed && styles.actionPressed]}
              >
                <Ionicons name="copy-outline" size={18} color={COLORS.muted} />
                <Text style={styles.actionSecondaryText} numberOfLines={1}>
                  {t("todayCopyYesterdayShort")}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {undoToast ? (
            <View style={styles.undoToast}>
              <Text style={styles.undoToastText} numberOfLines={2}>
                {undoToast.text}
              </Text>
              {undoToast.onUndo ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={undoToast.onUndo}
                  style={({ pressed }) => [styles.undoBtn, pressed && styles.undoBtnPressed]}
                >
                  <Text style={styles.undoBtnText}>{t("undoButton")}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <AppCard style={styles.mealsCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleWrap}>
                <Text style={styles.cardHeadingNoMargin}>{t("entriesHeading")}</Text>
                {entries.length > 0 ? <Text style={styles.editHint}>{t("editHint")}</Text> : null}
              </View>
              {entries.length > 0 ? (
                <View style={styles.mealHeaderBtns}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("shareDayButton")}
                    onPress={() => setShowShareModal(true)}
                    style={({ pressed }) => [styles.shareBtn, pressed && styles.clearBtnPressed]}
                  >
                    <Ionicons name="share-outline" size={16} color={COLORS.accent} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void handleClearDay()}
                    style={({ pressed }) => [styles.clearBtn, pressed && styles.clearBtnPressed]}
                  >
                    <Text style={styles.clearBtnText}>{t("clearDayButton")}</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {entries.length === 0 && !starterDismissed ? (
              <View style={styles.starterCard}>
                <View style={styles.starterHeaderRow}>
                  <View style={styles.starterTextCol}>
                    <Text style={styles.starterTitle}>{t("obFirstMealTitle")}</Text>
                    <Text style={styles.starterSubtitle}>{t("obFirstMealSubtitle")}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("cancelButton")}
                    onPress={() => setStarterDismissed(true)}
                    style={({ pressed }) => [
                      styles.starterCloseBtn,
                      pressed && styles.actionPressed,
                    ]}
                  >
                    <Ionicons name="close" size={15} color={COLORS.muted} />
                  </Pressable>
                </View>
                <View style={styles.starterPillsRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openAddMealSheet(undefined, true)}
                    style={({ pressed }) => [
                      styles.starterPillPrimary,
                      pressed && styles.primaryBtnPressed,
                    ]}
                  >
                    <Ionicons name="sparkles-outline" size={13} color="#FFFFFF" />
                    <Text style={styles.starterPillPrimaryText} numberOfLines={1}>
                      {t("obFirstMealQuickParse")}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setLibraryInitialCategory(null);
                      setShowFoodLibrary(true);
                    }}
                    style={({ pressed }) => [
                      styles.starterPill,
                      pressed && styles.groupAddPressed,
                    ]}
                  >
                    <Ionicons name="book-outline" size={13} color={COLORS.accent} />
                    <Text style={styles.starterPillText} numberOfLines={1}>
                      {t("foodLibraryButton")}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openAddMealSheet(undefined, false)}
                    style={({ pressed }) => [
                      styles.starterPill,
                      pressed && styles.groupAddPressed,
                    ]}
                  >
                    <Ionicons name="add-outline" size={14} color={COLORS.accent} />
                    <Text style={styles.starterPillText} numberOfLines={1}>
                      {t("todayLogMealButton")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            <View style={styles.groupsStack}>
              {MEAL_CATEGORIES.map((cat, idx) => {
                const badgeColor = CATEGORY_COLORS[cat];
                const catEntries = groupedEntries[cat];
                const catTotal = categoryTotals[cat];
                return (
                  <View
                    key={cat}
                    style={[styles.groupBlock, idx > 0 && styles.groupBlockBorder]}
                  >
                    <View style={styles.groupHeaderRow}>
                      <View style={styles.groupHeaderLeft}>
                        <View
                          style={[styles.catDot, { backgroundColor: badgeColor.text }]}
                        />
                        <Text style={styles.groupTitle}>{getCategoryLabel(cat)}</Text>
                        <Text style={styles.groupTotal}>
                          {catTotal} {t("unitKcal")}
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${t("todayLogMealButton")} ${getCategoryLabel(cat)}`}
                        onPress={() => openAddMealSheet(cat)}
                        style={({ pressed }) => [
                          styles.groupAddBtn,
                          pressed && styles.groupAddPressed,
                        ]}
                      >
                        <Ionicons name="add" size={17} color={COLORS.accent} />
                      </Pressable>
                    </View>

                    {catEntries.length > 0 ? (
                      <View style={styles.entriesList}>
                        {catEntries.map((entry) => {
                          const isFav = isFavoriteFood(entry.name, entry.category);
                          return (
                            <View key={entry.id} style={styles.entryItem}>
                              <Pressable
                                onPress={() => setEditingEntry(entry)}
                                accessibilityRole="button"
                                accessibilityLabel={t("editEntryAria", { name: entry.name })}
                                style={({ pressed }) => [
                                  styles.entryMain,
                                  pressed && styles.entryItemPressed,
                                ]}
                              >
                                <View style={styles.entryTextCol}>
                                  <Text style={styles.entryName} numberOfLines={1}>
                                    {entry.name}
                                  </Text>
                                  {hasMacroValues(entry) ? (
                                    <Text style={styles.entryMacros} numberOfLines={1}>
                                      {t("macroSummaryLine", {
                                        protein: entry.proteinG ?? 0,
                                        carbs: entry.carbsG ?? 0,
                                        fat: entry.fatG ?? 0,
                                      })}
                                    </Text>
                                  ) : null}
                                </View>
                                <Text style={styles.entryCalories}>
                                  {entry.calories} {t("unitKcal")}
                                </Text>
                              </Pressable>

                              <View style={styles.entryActions}>
                                <Pressable
                                  onPress={() =>
                                    toggleFavoriteFood({
                                      name: entry.name,
                                      calories: entry.calories,
                                      category: entry.category,
                                      proteinG: entry.proteinG,
                                      carbsG: entry.carbsG,
                                      fatG: entry.fatG,
                                      fiberG: entry.fiberG,
                                      sodiumMg: entry.sodiumMg,
                                    })
                                  }
                                  accessibilityRole="button"
                                  accessibilityLabel={
                                    isFav
                                      ? t("favoriteRemoveAria", { name: entry.name })
                                      : t("favoriteAddAria", { name: entry.name })
                                  }
                                  style={[styles.iconActionBtn, isFav && styles.starBtnActive]}
                                >
                                  <Ionicons
                                    name={isFav ? "star" : "star-outline"}
                                    size={16}
                                    color={isFav ? COLORS.starActive : COLORS.muted}
                                  />
                                </Pressable>

                                <Pressable
                                  onPress={() => handleDeleteMealWithUndo(entry)}
                                  accessibilityRole="button"
                                  accessibilityLabel={t("deleteEntryAria", { name: entry.name })}
                                  style={styles.iconActionBtn}
                                >
                                  <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                                </Pressable>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </AppCard>
        </View>
      </ScrollView>

      <AddMealModal
        visible={showAddMeal}
        defaultCategory={addMealCategory}
        prefill={addMealPrefill}
        focusQuickParse={focusQuickParse}
        suggestions={quickSuggestions}
        onClose={() => {
          setShowAddMeal(false);
          setAddMealPrefill(null);
          setFocusQuickParse(false);
        }}
        onAddMeal={handleAddMealFromSheet}
        onAddMealsBatch={handleAddMealsBatchFromSheet}
        onOpenLibrary={() => {
          setLibraryInitialCategory(addMealCategory);
          setShowFoodLibrary(true);
        }}
        onOpenCombos={() => setShowCombosModal(true)}
      />

      <SheetModal
        visible={activeHabit !== null}
        title={habitSheetTitle}
        closeLabel={t("cancelButton")}
        onClose={() => setActiveHabit(null)}
      >
        {activeHabit === "water" ? <WaterTrackerCard date={selectedDate} bare /> : null}
        {activeHabit === "exercise" ? <ExerciseCard date={selectedDate} bare /> : null}
        {activeHabit === "fasting" ? <FastingCard bare /> : null}
      </SheetModal>

      <MealEditorModal
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSave={(entryId, updates) => updateMeal(selectedDate, entryId, updates)}
        onDuplicate={handleDuplicateMeal}
        onDelete={(entryId) => {
          const target = entries.find((item) => item.id === entryId);
          if (target) {
            handleDeleteMealWithUndo(target);
          } else {
            deleteMeal(selectedDate, entryId);
          }
        }}
      />

      <CopyYesterdayModal
        visible={showCopyModal}
        sourceDate={yesterdaySummary.sourceDate}
        sourceEntries={yesterdaySummary.entries}
        targetEntries={entries}
        onClose={() => setShowCopyModal(false)}
        onConfirmCopy={handleCopyMeals}
      />

      <FoodLibraryModal
        visible={showFoodLibrary}
        initialCategory={libraryInitialCategory}
        onClose={() => {
          setShowFoodLibrary(false);
          setLibraryInitialCategory(null);
        }}
        onSelectFood={handleSelectLibraryFood}
        onQuickAddFood={handleQuickAddLibraryFood}
      />

      <MealCombosModal
        visible={showCombosModal}
        currentEntries={entries}
        onClose={() => setShowCombosModal(false)}
        onLogCombo={handleLogCombo}
      />

      <ShareDayModal
        visible={showShareModal}
        date={selectedDate}
        consumed={consumed}
        burned={burned}
        goal={dayGoal}
        macros={dayMacros}
        entries={entries}
        onClose={() => setShowShareModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  pinnedDateWrap: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
    backgroundColor: COLORS.bg,
  },
  pinnedDateInner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  content: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 24,
  },
  inner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: 10,
  },
  sampleBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    backgroundColor: COLORS.infoBg,
  },
  sampleBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.infoText,
  },
  sampleClearBtn: {
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  sampleClearPressed: {
    backgroundColor: "#E8EFFB",
  },
  sampleClearText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.infoText,
  },
  setupBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
  },
  setupBannerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  setupBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.accent,
  },
  setupBannerBtn: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  setupBannerBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.accent,
  },
  starterCard: {
    marginBottom: 8,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    gap: 8,
  },
  starterHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  starterTextCol: {
    flex: 1,
    gap: 2,
  },
  starterTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },
  starterSubtitle: {
    fontSize: 11,
    color: COLORS.muted,
    lineHeight: 15,
  },
  starterCloseBtn: {
    width: 24,
    height: 24,
    borderRadius: RADII.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  starterPillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  starterPillPrimary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent,
  },
  starterPillPrimaryText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  starterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.surface,
  },
  starterPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.accent,
  },
  heroCard: {
    paddingVertical: 12,
  },
  ringHeroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  ringTapWrap: {
    alignItems: "center",
    gap: 4,
  },
  lensPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  lensPillText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.muted,
  },
  densityMetaRow: {
    alignItems: "flex-end",
  },
  densityMetaText: {
    fontSize: 10,
    fontWeight: "700",
    color: MACRO_COLORS.protein.text,
  },
  exerciseSeparateNote: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.muted,
  },
  spreadWrap: {
    marginTop: 10,
    gap: 5,
  },
  spreadTrack: {
    flexDirection: "row",
    height: 6,
    borderRadius: RADII.pill,
    overflow: "hidden",
    backgroundColor: COLORS.trackBg,
    gap: 2,
  },
  spreadSegment: {
    height: "100%",
  },
  spreadLegend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  spreadLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  spreadDot: {
    width: 6,
    height: 6,
    borderRadius: RADII.pill,
  },
  spreadLegendText: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.muted,
  },
  ringBreakdownCol: {
    flex: 1,
    gap: 5,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  breakdownDivider: {
    marginTop: 2,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  breakdownLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.muted,
  },
  breakdownValue: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  burnedAccentText: {
    color: COLORS.warning,
  },
  breakdownLabelStrong: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },
  breakdownValueStrong: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.accent,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 5,
  },
  goalBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  goalBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.accent,
  },
  dayModePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dayModePillActive: {
    backgroundColor: COLORS.infoBg,
    borderColor: COLORS.infoBorder,
  },
  dayModePillText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.muted,
  },
  dayModePillTextActive: {
    color: COLORS.infoText,
  },
  streakPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  streakPillText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#B45309",
  },
  macroSummaryRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    flexDirection: "row",
    gap: 8,
  },
  macroSummaryTile: {
    flex: 1,
    gap: 3,
  },
  macroSummaryLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  macroSummaryValue: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },
  macroBarTrack: {
    width: "100%",
    height: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.trackBg,
    overflow: "hidden",
  },
  macroBarFill: {
    height: "100%",
    borderRadius: RADII.pill,
  },
  microSummaryRow: {
    marginTop: 8,
    flexDirection: "row",
    gap: 8,
  },
  microPill: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    gap: 6,
  },
  microPillWarn: {
    borderColor: "#FDE68A",
    backgroundColor: "#FFFBEB",
  },
  microPillOver: {
    borderColor: COLORS.dangerBorder,
    backgroundColor: COLORS.dangerBg,
  },
  microLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  microVal: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.accent,
  },
  microValWarn: {
    color: "#B45309",
  },
  microValOver: {
    color: COLORS.danger,
  },
  habitStrip: {
    flexDirection: "row",
    gap: 8,
  },
  habitTileWrap: {
    flex: 1,
    flexDirection: "column",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    overflow: "hidden",
  },
  habitTileMain: {
    flex: 1,
    paddingHorizontal: 9,
    paddingTop: 8,
    paddingBottom: 5,
    gap: 4,
  },
  waterQuickBtn: {
    minHeight: 24,
    backgroundColor: WATER_COLORS.bg,
    borderTopWidth: 1,
    borderTopColor: WATER_COLORS.border,
    justifyContent: "center",
    alignItems: "center",
  },
  waterQuickPressed: {
    backgroundColor: "#E0F2FE",
  },
  waterQuickText: {
    fontSize: 11,
    fontWeight: "700",
    color: WATER_COLORS.primary,
  },
  habitTile: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    paddingHorizontal: 9,
    paddingVertical: 8,
    gap: 4,
    justifyContent: "space-between",
  },
  habitPressed: {
    backgroundColor: COLORS.surfaceMuted,
  },
  habitLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  habitLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
    flexShrink: 1,
  },
  habitValue: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },
  habitSub: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.muted,
  },
  habitTrack: {
    width: "100%",
    height: 5,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.trackBg,
    overflow: "hidden",
  },
  habitFill: {
    height: "100%",
    borderRadius: RADII.pill,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
  },
  actionTile: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: 6,
    paddingVertical: 7,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
    gap: 3,
  },
  actionTilePrimary: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  primaryBtnPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  actionPressed: {
    backgroundColor: COLORS.surfaceMuted,
  },
  actionPrimaryText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  actionSecondaryText: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.text,
  },
  undoToast: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.md,
    backgroundColor: "#1B2420",
  },
  undoToastText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  undoBtn: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    backgroundColor: "#26332D",
    borderWidth: 1,
    borderColor: "#6EE7B7",
    justifyContent: "center",
    alignItems: "center",
  },
  undoBtnPressed: {
    opacity: 0.8,
  },
  undoBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6EE7B7",
  },
  mealHeaderBtns: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  shareBtn: {
    width: 30,
    height: 30,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  mealsCard: {
    paddingVertical: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  sectionTitleWrap: {
    flex: 1,
    gap: 1,
  },
  cardHeadingNoMargin: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  editHint: {
    fontSize: 11,
    color: COLORS.muted,
  },
  clearBtn: {
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  clearBtnPressed: {
    backgroundColor: "#E5ECE8",
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  groupsStack: {
    gap: 2,
  },
  groupBlock: {
    paddingVertical: 6,
  },
  groupBlockBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  groupHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 32,
  },
  groupHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flex: 1,
  },
  catDot: {
    width: 8,
    height: 8,
    borderRadius: RADII.pill,
  },
  groupTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  groupTotal: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  groupAddBtn: {
    width: 30,
    height: 30,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  groupAddPressed: {
    backgroundColor: "#D5EDE0",
  },
  entriesList: {
    marginTop: 5,
    gap: 5,
  },
  entryItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  entryMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  entryItemPressed: {
    opacity: 0.72,
  },
  entryTextCol: {
    flex: 1,
    gap: 1,
  },
  entryName: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  entryMacros: {
    fontSize: 11,
    color: COLORS.muted,
  },
  entryCalories: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },
  entryActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  iconActionBtn: {
    width: 30,
    height: 30,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  starBtnActive: {
    borderColor: "#F6D58E",
    backgroundColor: COLORS.starBg,
  },
});
