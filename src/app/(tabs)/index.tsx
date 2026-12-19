import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { AppCard } from "../../components/AppCard";
import { CopyYesterdayModal } from "../../components/CopyYesterdayModal";
import { DateBar } from "../../components/DateBar";
import { FoodLibraryModal } from "../../components/FoodLibraryModal";
import { MealEditorModal } from "../../components/MealEditorModal";
import { QuickFoodChips } from "../../components/QuickFoodChips";
import { WaterTrackerCard } from "../../components/WaterTrackerCard";
import { WeeklyInsightCard } from "../../components/WeeklyInsightCard";
import { CATEGORY_COLORS, COLORS, MACRO_COLORS, RADII } from "../../constants/theme";
import { GOAL_NAME_KEY_MAP, useTracker } from "../../context/TrackerContext";
import { sumDayCalories } from "../../lib/calendar";
import { confirmAction } from "../../lib/confirm";
import { getPreviousDayMealsSummary, hasAllCopiedMeals } from "../../lib/copyMeals";
import type { StarterFoodItem } from "../../lib/foodLibrary";
import type { TranslationKey } from "../../lib/i18n";
import {
  calculateMacroTargets,
  hasMacroValues,
  parseMacroInputs,
  sumDayMacros,
} from "../../lib/macros";
import { buildQuickFoodSuggestions } from "../../lib/recents";
import {
  MEAL_CATEGORIES,
  type MealCategory,
  type MealEntry,
  type QuickFoodSuggestion,
} from "../../types/tracker";

export default function TodayScreen() {
  const {
    language,
    state,
    selectedDate,
    getGoalForDate,
    getCategoryLabel,
    isFavoriteFood,
    addMeal,
    copyMeals,
    updateMeal,
    deleteMeal,
    clearDay,
    toggleFavoriteFood,
    clearAllData,
    t,
  } = useTracker();

  const [foodName, setFoodName] = useState("");
  const [foodCalories, setFoodCalories] = useState("");
  const [foodCategory, setFoodCategory] = useState<MealCategory>("Breakfast");
  const [proteinInput, setProteinInput] = useState("");
  const [carbsInput, setCarbsInput] = useState("");
  const [fatInput, setFatInput] = useState("");
  const [showMacroFields, setShowMacroFields] = useState(false);
  const [formErrorKey, setFormErrorKey] = useState<TranslationKey | "">("");
  const [actionStatusText, setActionStatusText] = useState("");
  const [editingEntry, setEditingEntry] = useState<MealEntry | null>(null);
  const [showCopyModal, setShowCopyModal] = useState(false);
  const [showFoodLibrary, setShowFoodLibrary] = useState(false);

  useEffect(() => {
    setActionStatusText("");
    setFormErrorKey("");
  }, [selectedDate]);

  const entries = useMemo(
    () => state.entriesByDate[selectedDate] ?? [],
    [state.entriesByDate, selectedDate]
  );

  const consumed = useMemo(() => sumDayCalories(entries), [entries]);
  const dayMacros = useMemo(() => sumDayMacros(entries), [entries]);
  const dayGoal = getGoalForDate(selectedDate);
  const macroTargets = useMemo(
    () => calculateMacroTargets(dayGoal, state.profile?.weightKg, state.profile?.goal),
    [dayGoal, state.profile?.weightKg, state.profile?.goal]
  );
  const diff = dayGoal - consumed;
  const isOver = diff < 0;
  const rawPercent = dayGoal > 0 ? Math.round((consumed / dayGoal) * 100) : 0;
  const barPercent = Math.min(rawPercent, 100);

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

  const handleAddMeal = () => {
    const trimmedName = foodName.trim();
    const parsedCalories = Number.parseInt(foodCalories.trim(), 10);

    if (!trimmedName) {
      setFormErrorKey("errorFoodNameRequired");
      return;
    }
    if (!Number.isInteger(parsedCalories) || parsedCalories < 1 || parsedCalories > 5000) {
      setFormErrorKey("errorCaloriesRange");
      return;
    }

    const macroResult = parseMacroInputs(proteinInput, carbsInput, fatInput);
    if (macroResult.errorKey) {
      setFormErrorKey(macroResult.errorKey);
      return;
    }

    setFormErrorKey("");
    setActionStatusText("");
    addMeal({
      name: trimmedName,
      calories: parsedCalories,
      category: foodCategory,
      date: selectedDate,
      ...macroResult.macros,
    });
    setFoodName("");
    setFoodCalories("");
    setProteinInput("");
    setCarbsInput("");
    setFatInput("");
  };

  const handleQuickAdd = (suggestion: QuickFoodSuggestion) => {
    setFormErrorKey("");
    addMeal({
      name: suggestion.name,
      calories: suggestion.calories,
      category: suggestion.category,
      date: selectedDate,
      proteinG: suggestion.proteinG,
      carbsG: suggestion.carbsG,
      fatG: suggestion.fatG,
    });
    setActionStatusText(
      t("quickAddAddedStatus", {
        name: suggestion.name,
        calories: suggestion.calories,
      })
    );
  };

  const handleSelectLibraryFood = (item: StarterFoodItem) => {
    const name = item.name[language];
    setFoodName(name);
    setFoodCalories(String(item.calories));
    setFoodCategory(item.category);
    setProteinInput(String(item.proteinG));
    setCarbsInput(String(item.carbsG));
    setFatInput(String(item.fatG));
    setShowMacroFields(true);
    setFormErrorKey("");
    setActionStatusText(
      t("foodLibraryFilledStatus", { name, calories: item.calories })
    );
  };

  const handleQuickAddLibraryFood = (item: StarterFoodItem) => {
    const name = item.name[language];
    setFormErrorKey("");
    addMeal({
      name,
      calories: item.calories,
      category: item.category,
      date: selectedDate,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatG: item.fatG,
    });
    setActionStatusText(
      t("quickAddAddedStatus", { name, calories: item.calories })
    );
  };

  const handleCopyMeals = (selected: MealEntry[]) => {
    const copied = copyMeals(selected, selectedDate);
    if (copied.length === 0) return;

    const totalCalories = sumDayCalories(copied);
    setFormErrorKey("");
    setActionStatusText(
      copied.length === 1
        ? t("copyMealsSuccessOne", {
            calories: totalCalories,
            date: yesterdaySummary.sourceDate,
          })
        : t("copyMealsSuccessMany", {
            count: copied.length,
            calories: totalCalories,
            date: yesterdaySummary.sourceDate,
          })
    );
  };

  const handleCopyAllYesterday = async () => {
    if (yesterdaySummary.count === 0) return;

    if (hasAllCopiedMeals(yesterdaySummary.entries, entries)) {
      const confirmed = await confirmAction(
        t("confirmCopyDuplicateTitle"),
        t("confirmCopyDuplicateBody", { date: yesterdaySummary.sourceDate }),
        t("copyAllButton"),
        t("cancelButton")
      );
      if (!confirmed) return;
    }

    handleCopyMeals(yesterdaySummary.entries);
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
          {state.isSampleData ? (
          <View style={styles.sampleBanner}>
            <Text style={styles.sampleBannerText}>{t("sampleBannerText")}</Text>
            <Pressable
              onPress={clearAllData}
              style={({ pressed }) => [styles.sampleClearBtn, pressed && styles.sampleClearPressed]}
            >
              <Text style={styles.sampleClearText}>{t("clearSampleButton")}</Text>
            </Pressable>
          </View>
        ) : null}

        <AppCard>
          <View style={styles.statsRow}>
            <View style={styles.statTile}>
              <Text style={styles.statLabel}>{t("consumedLabel")}</Text>
              <Text style={styles.statValue}>
                {consumed} {t("unitKcal")}
              </Text>
            </View>
            <View style={styles.statTile}>
              <Text style={styles.statLabel}>{t("dailyGoalLabel")}</Text>
              <Text style={styles.statValue}>
                {dayGoal} {t("unitKcal")}
              </Text>
              {state.plannedGoalType ? (
                <View style={styles.goalBadge}>
                  <Text style={styles.goalBadgeText} numberOfLines={1}>
                    {t(GOAL_NAME_KEY_MAP[state.plannedGoalType])}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.statTile}>
              <Text style={styles.statLabel}>
                {t(isOver ? "overGoalLabel" : "remainingLabel")}
              </Text>
              <Text style={[styles.statValue, isOver && styles.overText]}>
                {Math.abs(diff)} {t("unitKcal")}
              </Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${barPercent}%`,
                  backgroundColor: isOver
                    ? COLORS.danger
                    : rawPercent >= 85
                      ? COLORS.warning
                      : COLORS.accent,
                },
              ]}
            />
          </View>
          <Text style={styles.progressNote}>
            {isOver
              ? t("progressOverGoal", { percent: rawPercent, over: Math.abs(diff) })
              : t("progressWithinGoal", { percent: rawPercent })}
          </Text>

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
                  item.target > 0 ? Math.min(100, Math.round((item.current / item.target) * 100)) : 0;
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
        </AppCard>

        <AppCard>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardHeadingNoMargin}>{t("logMealHeading")}</Text>
            <Pressable
              onPress={() => setShowFoodLibrary(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.libraryBtn, pressed && styles.libraryBtnPressed]}
            >
              <Ionicons name="book-outline" size={14} color={COLORS.accent} />
              <Text style={styles.libraryBtnText}>{t("foodLibraryButton")}</Text>
            </Pressable>
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>{t("foodNameLabel")}</Text>
            <TextInput
              value={foodName}
              onChangeText={(val) => {
                setFoodName(val);
                if (formErrorKey) setFormErrorKey("");
              }}
              placeholder={t("foodNamePlaceholder")}
              placeholderTextColor={COLORS.muted}
              maxLength={80}
              style={styles.input}
            />
          </View>

          <View style={styles.twoColRow}>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.label}>{t("caloriesLabel")}</Text>
              <TextInput
                value={foodCalories}
                onChangeText={(val) => {
                  setFoodCalories(val);
                  if (formErrorKey) setFormErrorKey("");
                }}
                keyboardType="number-pad"
                placeholder={t("caloriesPlaceholder")}
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t("mealCategoryLabel")}</Text>
            <View style={styles.categorySelectorRow}>
              {MEAL_CATEGORIES.map((cat) => {
                const selected = cat === foodCategory;
                const catColors = CATEGORY_COLORS[cat];
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setFoodCategory(cat)}
                    accessibilityRole="button"
                    style={[
                      styles.categoryPill,
                      selected && {
                        backgroundColor: catColors.bg,
                        borderColor: catColors.text,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryPillText,
                        selected && { color: catColors.text, fontWeight: "700" },
                      ]}
                    >
                      {getCategoryLabel(cat)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.macroToggleRow}>
            <Pressable
              onPress={() => setShowMacroFields((prev) => !prev)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.macroToggleBtn,
                pressed && styles.macroTogglePressed,
              ]}
            >
              <Text style={styles.macroToggleText}>
                {t(showMacroFields ? "macrosToggleHide" : "macrosToggleShow")}
              </Text>
            </Pressable>
          </View>

          {showMacroFields ? (
            <View style={styles.macroInputsRow}>
              <View style={[styles.field, styles.flex1]}>
                <Text style={styles.macroInputLabel}>{t("macroProteinLabel")}</Text>
                <TextInput
                  value={proteinInput}
                  onChangeText={(val) => {
                    setProteinInput(val);
                    if (formErrorKey) setFormErrorKey("");
                  }}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={COLORS.muted}
                  style={styles.macroInput}
                />
              </View>
              <View style={[styles.field, styles.flex1]}>
                <Text style={styles.macroInputLabel}>{t("macroCarbsLabel")}</Text>
                <TextInput
                  value={carbsInput}
                  onChangeText={(val) => {
                    setCarbsInput(val);
                    if (formErrorKey) setFormErrorKey("");
                  }}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={COLORS.muted}
                  style={styles.macroInput}
                />
              </View>
              <View style={[styles.field, styles.flex1]}>
                <Text style={styles.macroInputLabel}>{t("macroFatLabel")}</Text>
                <TextInput
                  value={fatInput}
                  onChangeText={(val) => {
                    setFatInput(val);
                    if (formErrorKey) setFormErrorKey("");
                  }}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={COLORS.muted}
                  style={styles.macroInput}
                />
              </View>
            </View>
          ) : null}

          <Pressable
            onPress={handleAddMeal}
            accessibilityRole="button"
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
          >
            <Text style={styles.primaryBtnText}>{t("addEntryButton")}</Text>
          </Pressable>

          {formErrorKey ? <Text style={styles.errorText}>{t(formErrorKey)}</Text> : null}

          {actionStatusText ? (
            <View style={styles.quickToast}>
              <Text style={styles.quickToastText}>{actionStatusText}</Text>
            </View>
          ) : null}

          <QuickFoodChips suggestions={quickSuggestions} onQuickAdd={handleQuickAdd} />

          {yesterdaySummary.count > 0 ? (
            <View style={styles.yesterdayWrap}>
              <View style={styles.yesterdayBox}>
                <Pressable
                  onPress={() => setShowCopyModal(true)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.yesterdayInfoBtn,
                    pressed && styles.yesterdayInfoPressed,
                  ]}
                >
                  <Ionicons name="copy-outline" size={18} color={COLORS.accent} />
                  <View style={styles.yesterdayTextCol}>
                    <Text style={styles.yesterdayTitle}>{t("copyYesterdayTitle")}</Text>
                    <Text style={styles.yesterdayMeta} numberOfLines={1}>
                      {t(
                        yesterdaySummary.count === 1
                          ? "copyYesterdaySummaryOne"
                          : "copyYesterdaySummaryMany",
                        {
                          date: yesterdaySummary.sourceDate,
                          count: yesterdaySummary.count,
                          calories: yesterdaySummary.totalCalories,
                        }
                      )}
                    </Text>
                    <Text style={styles.yesterdayHint}>{t("copyYesterdayPickHint")}</Text>
                  </View>
                </Pressable>
                <Pressable
                  onPress={() => void handleCopyAllYesterday()}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.copyAllBtn,
                    pressed && styles.copyAllBtnPressed,
                  ]}
                >
                  <Text style={styles.copyAllText}>{t("copyAllButton")}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </AppCard>

        <WaterTrackerCard date={selectedDate} />

        <AppCard>
          <Text style={styles.cardHeading}>{t("categoryHeading")}</Text>
          <View style={styles.categoryGrid}>
            {MEAL_CATEGORIES.map((cat) => (
              <View key={cat} style={styles.categoryTile}>
                <Text style={styles.categoryTileLabel}>{getCategoryLabel(cat)}</Text>
                <Text style={styles.categoryTileVal}>
                  {categoryTotals[cat]} {t("unitKcal")}
                </Text>
              </View>
            ))}
          </View>
        </AppCard>

        <AppCard>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.cardHeadingNoMargin}>{t("entriesHeading")}</Text>
              {entries.length > 0 ? <Text style={styles.editHint}>{t("editHint")}</Text> : null}
            </View>
            {entries.length > 0 ? (
              <Pressable
                onPress={() => void handleClearDay()}
                style={({ pressed }) => [styles.clearBtn, pressed && styles.clearBtnPressed]}
              >
                <Text style={styles.clearBtnText}>{t("clearDayButton")}</Text>
              </Pressable>
            ) : null}
          </View>

          {entries.length === 0 ? (
            <Text style={styles.emptyText}>{t("emptyState")}</Text>
          ) : (
            <View style={styles.entriesList}>
              {entries.map((entry) => {
                const badgeColor = CATEGORY_COLORS[entry.category];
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
                      <View style={[styles.badge, { backgroundColor: badgeColor.bg }]}>
                        <Text style={[styles.badgeText, { color: badgeColor.text }]}>
                          {getCategoryLabel(entry.category)}
                        </Text>
                      </View>
                      <View style={styles.entryTextCol}>
                        <Text style={styles.entryName} numberOfLines={2}>
                          {entry.name}
                        </Text>
                        <Text style={styles.entryCalories}>
                          {entry.calories} {t("unitKcal")}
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
                          size={18}
                          color={isFav ? COLORS.starActive : COLORS.muted}
                        />
                      </Pressable>

                      <Pressable
                        onPress={() => setEditingEntry(entry)}
                        accessibilityRole="button"
                        accessibilityLabel={t("editEntryAria", { name: entry.name })}
                        style={styles.iconActionBtn}
                      >
                        <Ionicons name="create-outline" size={18} color={COLORS.muted} />
                      </Pressable>

                      <Pressable
                        onPress={() => deleteMeal(selectedDate, entry.id)}
                        accessibilityRole="button"
                        accessibilityLabel={t("deleteEntryAria", { name: entry.name })}
                        style={styles.iconActionBtn}
                      >
                        <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </AppCard>

        <WeeklyInsightCard referenceDate={selectedDate} />
        </View>
      </ScrollView>

      <MealEditorModal
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSave={(entryId, updates) => updateMeal(selectedDate, entryId, updates)}
        onDelete={(entryId) => deleteMeal(selectedDate, entryId)}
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
        onClose={() => setShowFoodLibrary(false)}
        onSelectFood={handleSelectLibraryFood}
        onQuickAddFood={handleQuickAddLibraryFood}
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
    paddingTop: 10,
    paddingBottom: 4,
    backgroundColor: COLORS.bg,
  },
  pinnedDateInner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  content: {
    padding: 12,
    paddingTop: 8,
    paddingBottom: 28,
  },
  inner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: 12,
  },
  sampleBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: COLORS.infoBg,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
  },
  sampleBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.infoText,
  },
  sampleClearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: "#BFD6F6",
  },
  sampleClearPressed: {
    backgroundColor: "#E2EEFF",
  },
  sampleClearText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.infoText,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  statTile: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 10,
    gap: 3,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.muted,
    fontWeight: "600",
  },
  statValue: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  overText: {
    color: COLORS.danger,
  },
  goalBadge: {
    marginTop: 2,
    alignSelf: "flex-start",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accentSoft,
    maxWidth: "100%",
  },
  goalBadgeText: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.accent,
  },
  progressTrack: {
    width: "100%",
    height: 10,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.trackBg,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: RADII.pill,
  },
  progressNote: {
    marginTop: 8,
    fontSize: 13,
    color: COLORS.muted,
  },
  macroSummaryRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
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
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  libraryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
  },
  libraryBtnPressed: {
    backgroundColor: "#D5EDE0",
  },
  libraryBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.accent,
  },
  macroToggleRow: {
    alignItems: "flex-start",
    marginBottom: 8,
  },
  macroToggleBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.sm,
  },
  macroTogglePressed: {
    backgroundColor: COLORS.accentSoft,
  },
  macroToggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.accent,
  },
  macroInputsRow: {
    flexDirection: "row",
    gap: 8,
  },
  macroInputLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  macroInput: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 10,
  },
  cardHeadingNoMargin: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  editHint: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.muted,
  },
  field: {
    gap: 5,
    marginBottom: 10,
  },
  twoColRow: {
    flexDirection: "row",
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  categorySelectorRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryPill: {
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  categoryPillText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  primaryBtn: {
    minHeight: 44,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
  },
  primaryBtnPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: COLORS.danger,
  },
  quickToast: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.accentSoft,
  },
  quickToastText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.accent,
  },
  yesterdayWrap: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  yesterdayBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  yesterdayInfoBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: RADII.sm,
  },
  yesterdayInfoPressed: {
    backgroundColor: COLORS.accentSoft,
  },
  yesterdayTextCol: {
    flex: 1,
    gap: 2,
  },
  yesterdayTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  yesterdayMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  yesterdayHint: {
    fontSize: 11,
    color: COLORS.accent,
    fontWeight: "600",
  },
  copyAllBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  copyAllBtnPressed: {
    backgroundColor: "#D5EDE0",
  },
  copyAllText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.accent,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryTile: {
    width: "48.5%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  categoryTileLabel: {
    fontSize: 13,
    color: COLORS.muted,
    fontWeight: "600",
  },
  categoryTileVal: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 10,
  },
  clearBtn: {
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  clearBtnPressed: {
    backgroundColor: COLORS.dangerBg,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.danger,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.muted,
  },
  entriesList: {
    gap: 8,
  },
  entryItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  entryItemPressed: {
    backgroundColor: "#EEF3F0",
  },
  entryMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  entryTextCol: {
    flex: 1,
    gap: 2,
  },
  entryName: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  entryCalories: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  entryMacros: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  entryActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  starBtnActive: {
    backgroundColor: COLORS.starBg,
    borderColor: "#F3D999",
  },
});
