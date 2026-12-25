import { Ionicons } from "@expo/vector-icons";
import React, { type ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { CATEGORY_COLORS, COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import { customFoodToStarterItem } from "../lib/customFoods";
import type { TranslationKey } from "../lib/i18n";
import { analyzeNutritionLabel, parseMacroInputs } from "../lib/macros";
import { parseQuickMealBatch, parseQuickMealText, type ParsedQuickMeal } from "../lib/quickParse";
import {
  MEAL_CATEGORIES,
  type MacroNutrients,
  type MealCategory,
  type QuickFoodSuggestion,
} from "../types/tracker";
import { QuickFoodChips } from "./QuickFoodChips";
import { SheetModal } from "./SheetModal";

export interface AddMealPrefill {
  name: string;
  calories: number;
  category: MealCategory;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  fiberG?: number;
  sodiumMg?: number;
}

interface AddMealModalProps {
  visible: boolean;
  defaultCategory: MealCategory;
  prefill?: AddMealPrefill | null;
  focusQuickParse?: boolean;
  suggestions: QuickFoodSuggestion[];
  onClose: () => void;
  onAddMeal: (
    payload: { name: string; calories: number; category: MealCategory } & MacroNutrients
  ) => void;
  onAddMealsBatch?: (
    items: Array<{ name: string; calories: number; category: MealCategory } & MacroNutrients>
  ) => void;
  onOpenLibrary: () => void;
  onOpenCombos: () => void;
}

export function AddMealModal({
  visible,
  defaultCategory,
  prefill = null,
  focusQuickParse = false,
  suggestions,
  onClose,
  onAddMeal,
  onAddMealsBatch,
  onOpenLibrary,
  onOpenCombos,
}: AddMealModalProps) {
  const { language, state, getCategoryLabel, t } = useTracker();
  const quickParseRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [quickParseInput, setQuickParseInput] = useState("");
  const [name, setName] = useState("");
  const [calories, setCalories] = useState("");
  const [category, setCategory] = useState<MealCategory>(defaultCategory);
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [fiber, setFiber] = useState("");
  const [sodium, setSodium] = useState("");
  const [showMacros, setShowMacros] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | "">("");

  useEffect(() => {
    if (!visible) return;
    if (prefill) {
      setName(prefill.name);
      setCalories(String(prefill.calories));
      setCategory(prefill.category);
      const hasMacros =
        prefill.proteinG !== undefined ||
        prefill.carbsG !== undefined ||
        prefill.fatG !== undefined ||
        prefill.fiberG !== undefined ||
        prefill.sodiumMg !== undefined;
      setProtein(prefill.proteinG !== undefined ? String(prefill.proteinG) : "");
      setCarbs(prefill.carbsG !== undefined ? String(prefill.carbsG) : "");
      setFat(prefill.fatG !== undefined ? String(prefill.fatG) : "");
      setFiber(prefill.fiberG !== undefined ? String(prefill.fiberG) : "");
      setSodium(prefill.sodiumMg !== undefined ? String(prefill.sodiumMg) : "");
      setShowMacros(hasMacros);
    } else {
      setName("");
      setCalories("");
      setCategory(defaultCategory);
      setProtein("");
      setCarbs("");
      setFat("");
      setFiber("");
      setSodium("");
      setShowMacros(false);
    }
    setErrorKey("");
    setQuickParseInput("");
    if (focusQuickParse) {
      const timer = setTimeout(() => {
        quickParseRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [visible, defaultCategory, prefill, focusQuickParse]);

  const customStarterItems = useMemo(
    () => state.customFoods.map(customFoodToStarterItem),
    [state.customFoods]
  );

  const quickParseBatch = useMemo(
    () => parseQuickMealBatch(quickParseInput, language, customStarterItems),
    [quickParseInput, language, customStarterItems]
  );

  const quickParseMatches = useMemo(
    () =>
      quickParseBatch
        ? []
        : parseQuickMealText(quickParseInput, language, customStarterItems, 3),
    [quickParseBatch, quickParseInput, language, customStarterItems]
  );

  const handleApplyParsedMeal = (match: ParsedQuickMeal) => {
    setName(match.name);
    setCalories(String(match.calories));
    setCategory(match.category);
    setProtein(String(match.proteinG));
    setCarbs(String(match.carbsG));
    setFat(String(match.fatG));
    setFiber(match.fiberG !== undefined ? String(match.fiberG) : "");
    setSodium(match.sodiumMg !== undefined ? String(match.sodiumMg) : "");
    setShowMacros(true);
    setErrorKey("");
    setQuickParseInput("");
  };

  const handleQuickLogParsedMeal = (match: ParsedQuickMeal) => {
    onAddMeal({
      name: match.name,
      calories: match.calories,
      category,
      proteinG: match.proteinG,
      carbsG: match.carbsG,
      fatG: match.fatG,
      fiberG: match.fiberG,
      sodiumMg: match.sodiumMg,
    });
    setQuickParseInput("");
    onClose();
  };

  const handleAddParsedBatch = () => {
    if (!quickParseBatch) return;
    const payloads = quickParseBatch.items.map((match) => ({
      name: match.name,
      calories: match.calories,
      category,
      proteinG: match.proteinG,
      carbsG: match.carbsG,
      fatG: match.fatG,
      fiberG: match.fiberG,
      sodiumMg: match.sodiumMg,
    }));
    if (onAddMealsBatch) {
      onAddMealsBatch(payloads);
    } else {
      for (const item of payloads) {
        onAddMeal(item);
      }
    }
    setQuickParseInput("");
    onClose();
  };

  const handleSubmit = () => {
    const trimmedName = name.trim();
    const parsedCalories = Number.parseInt(calories.trim(), 10);
    if (!trimmedName) {
      setErrorKey("errorFoodNameRequired");
      return;
    }
    if (!Number.isInteger(parsedCalories) || parsedCalories < 1 || parsedCalories > 5000) {
      setErrorKey("errorCaloriesRange");
      return;
    }
    const macroResult = parseMacroInputs(protein, carbs, fat, fiber, sodium);
    if (macroResult.errorKey) {
      setErrorKey(macroResult.errorKey);
      return;
    }

    onAddMeal({
      name: trimmedName,
      calories: parsedCalories,
      category,
      ...macroResult.macros,
    });
    onClose();
  };

  const handleQuickAdd = (item: QuickFoodSuggestion) => {
    onAddMeal({
      name: item.name,
      calories: item.calories,
      category,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatG: item.fatG,
      fiberG: item.fiberG,
      sodiumMg: item.sodiumMg,
    });
    onClose();
  };

  const liveLabelCheck = useMemo(() => {
    if (!showMacros) return null;
    const parsedCal = Number.parseInt(calories.trim(), 10);
    const parsedMacros = parseMacroInputs(protein, carbs, fat);
    if (parsedMacros.errorKey) return null;
    const hasAny =
      parsedMacros.macros.proteinG !== undefined ||
      parsedMacros.macros.carbsG !== undefined ||
      parsedMacros.macros.fatG !== undefined;
    if (!hasAny) return null;
    return {
      enteredCalories: Number.isFinite(parsedCal) && parsedCal > 0 ? parsedCal : 0,
      check: analyzeNutritionLabel(
        Number.isFinite(parsedCal) && parsedCal > 0 ? parsedCal : 0,
        parsedMacros.macros
      ),
    };
  }, [showMacros, calories, protein, carbs, fat]);

  return (
    <SheetModal
      visible={visible}
      title={t("logMealHeading")}
      closeLabel={t("cancelButton")}
      onClose={onClose}
    >
      <View style={styles.shortcutsRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onClose();
            onOpenLibrary();
          }}
          style={({ pressed }) => [styles.shortcutChip, styles.libraryChip, pressed && styles.chipPressed]}
        >
          <Ionicons name="book-outline" size={14} color={COLORS.accent} />
          <Text style={[styles.shortcutText, { color: COLORS.accent }]}>
            {t("foodLibraryButton")}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onClose();
            onOpenCombos();
          }}
          style={({ pressed }) => [styles.shortcutChip, styles.comboChip, pressed && styles.chipPressed]}
        >
          <Ionicons name="layers-outline" size={14} color={COLORS.infoText} />
          <Text style={[styles.shortcutText, { color: COLORS.infoText }]}>
            {t("combosButton")}
          </Text>
        </Pressable>
      </View>

      <View style={styles.quickParseWrap}>
        <View style={styles.quickParseInputRow}>
          <Ionicons name="sparkles-outline" size={15} color={COLORS.accent} />
          <TextInput
            ref={quickParseRef}
            value={quickParseInput}
            onChangeText={setQuickParseInput}
            placeholder={t("quickParsePlaceholder")}
            placeholderTextColor={COLORS.muted}
            accessibilityLabel={t("quickParseLabel")}
            autoCorrect={false}
            style={styles.quickParseInput}
          />
          {quickParseInput.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setQuickParseInput("")}
            >
              <Ionicons name="close-circle" size={16} color={COLORS.muted} />
            </Pressable>
          ) : null}
        </View>
        {quickParseBatch ? (
          <View style={styles.batchCard}>
            <View style={styles.batchItemsList}>
              {quickParseBatch.items.map((match, idx) => (
                <View key={`${match.item.id}-${match.grams}-${idx}`} style={styles.batchItemRow}>
                  <Text style={styles.batchItemName} numberOfLines={1}>
                    {match.name}
                  </Text>
                  <Text style={styles.batchItemMeta}>
                    {match.calories} {t("unitKcal")}
                  </Text>
                </View>
              ))}
            </View>
            {quickParseBatch.unmatchedClauses.length > 0 ? (
              <View style={styles.unmatchedBox}>
                <Text style={styles.unmatchedTitle}>
                  {t("quickParseUnmatchedHint", {
                    count: quickParseBatch.unmatchedClauses.length,
                  })}
                </Text>
                <View style={styles.unmatchedChipsRow}>
                  {quickParseBatch.unmatchedClauses.map((clause, idx) => (
                    <Pressable
                      key={`${clause}-${idx}`}
                      accessibilityRole="button"
                      onPress={() => {
                        setName(clause);
                        setErrorKey("");
                      }}
                      style={({ pressed }) => [styles.unmatchedChip, pressed && styles.chipPressed]}
                    >
                      <Ionicons name="add-outline" size={12} color="#B45309" />
                      <Text style={styles.unmatchedChipText} numberOfLines={1}>
                        {clause}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={handleAddParsedBatch}
              style={({ pressed }) => [styles.batchAddBtn, pressed && styles.primaryPressed]}
            >
              <Ionicons name="checkmark-done-outline" size={15} color="#FFFFFF" />
              <Text style={styles.batchAddBtnText}>
                {t("quickParseAddAllButton", {
                  count: quickParseBatch.items.length,
                  calories: quickParseBatch.totalCalories,
                })}
              </Text>
            </Pressable>
          </View>
        ) : quickParseMatches.length > 0 ? (
          <View style={styles.parsedList}>
            {quickParseMatches.map((match) => (
              <View key={`${match.item.id}-${match.grams}`} style={styles.parsedRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleApplyParsedMeal(match)}
                  style={({ pressed }) => [styles.parsedChipMain, pressed && styles.chipPressed]}
                >
                  <Text style={styles.parsedChipTitle} numberOfLines={1}>
                    {match.name} · {match.calories} {t("unitKcal")}
                  </Text>
                  <Text style={styles.parsedChipMeta} numberOfLines={1}>
                    {t("macroSummaryLine", {
                      protein: match.proteinG,
                      carbs: match.carbsG,
                      fat: match.fatG,
                    })}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("quickParseQuickLogAria", { name: match.name })}
                  onPress={() => handleQuickLogParsedMeal(match)}
                  style={({ pressed }) => [styles.parsedQuickLogBtn, pressed && styles.chipPressed]}
                >
                  <Ionicons name="add" size={18} color={COLORS.accent} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <QuickFoodChips suggestions={suggestions} onQuickAdd={handleQuickAdd} />

      <View style={styles.field}>
        <Text style={styles.label}>{t("foodNameLabel")}</Text>
        <TextInput
          value={name}
          onChangeText={(val) => {
            setName(val);
            if (errorKey) setErrorKey("");
          }}
          placeholder={t("foodNamePlaceholder")}
          placeholderTextColor={COLORS.muted}
          maxLength={80}
          style={styles.input}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("caloriesLabel")}</Text>
        <TextInput
          value={calories}
          onChangeText={(val) => {
            setCalories(val);
            if (errorKey) setErrorKey("");
          }}
          keyboardType="number-pad"
          placeholder={t("caloriesPlaceholder")}
          placeholderTextColor={COLORS.muted}
          style={styles.input}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("mealCategoryLabel")}</Text>
        <View style={styles.catRow}>
          {MEAL_CATEGORIES.map((cat) => {
            const selected = cat === category;
            const catColors = CATEGORY_COLORS[cat];
            return (
              <Pressable
                key={cat}
                accessibilityRole="button"
                onPress={() => setCategory(cat)}
                style={[
                  styles.catPill,
                  selected && {
                    backgroundColor: catColors.bg,
                    borderColor: catColors.text,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.catPillText,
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

      <Pressable
        accessibilityRole="button"
        onPress={() => setShowMacros((prev) => !prev)}
        style={styles.macroToggle}
      >
        <Text style={styles.macroToggleText}>
          {t(showMacros ? "macrosToggleHide" : "macrosToggleShow")}
        </Text>
      </Pressable>

      {showMacros ? (
        <View style={styles.macroSection}>
          <View style={styles.macroRow}>
            <View style={styles.macroField}>
              <Text style={styles.macroLabel}>{t("macroProteinLabel")}</Text>
              <TextInput
                value={protein}
                onChangeText={(val) => {
                  setProtein(val);
                  if (errorKey) setErrorKey("");
                }}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.muted}
                style={styles.macroInput}
              />
            </View>
            <View style={styles.macroField}>
              <Text style={styles.macroLabel}>{t("macroCarbsLabel")}</Text>
              <TextInput
                value={carbs}
                onChangeText={(val) => {
                  setCarbs(val);
                  if (errorKey) setErrorKey("");
                }}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.muted}
                style={styles.macroInput}
              />
            </View>
            <View style={styles.macroField}>
              <Text style={styles.macroLabel}>{t("macroFatLabel")}</Text>
              <TextInput
                value={fat}
                onChangeText={(val) => {
                  setFat(val);
                  if (errorKey) setErrorKey("");
                }}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.muted}
                style={styles.macroInput}
              />
            </View>
          </View>
          <View style={styles.macroRow}>
            <View style={styles.macroField}>
              <Text style={styles.macroLabel}>{t("macroFiberLabel")}</Text>
              <TextInput
                value={fiber}
                onChangeText={(val) => {
                  setFiber(val);
                  if (errorKey) setErrorKey("");
                }}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.muted}
                style={styles.macroInput}
              />
            </View>
            <View style={styles.macroField}>
              <Text style={styles.macroLabel}>{t("macroSodiumLabel")}</Text>
              <TextInput
                value={sodium}
                onChangeText={(val) => {
                  setSodium(val);
                  if (errorKey) setErrorKey("");
                }}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={COLORS.muted}
                style={styles.macroInput}
              />
            </View>
          </View>
          {liveLabelCheck && liveLabelCheck.check.macroCalories > 0 ? (
            <View
              style={[
                styles.labelCheckBox,
                liveLabelCheck.check.isMismatch && styles.labelCheckWarn,
              ]}
            >
              <View style={styles.labelCheckTop}>
                <Text style={styles.labelCheckText}>
                  {t("labelCheckMacroTotal", {
                    kcal: liveLabelCheck.check.macroCalories,
                    p: liveLabelCheck.check.proteinPct,
                    c: liveLabelCheck.check.carbsPct,
                    f: liveLabelCheck.check.fatPct,
                  })}
                </Text>
                {liveLabelCheck.check.proteinDensity !== null ? (
                  <Text style={styles.labelCheckDensity}>
                    {t("proteinDensityBadge", {
                      density: liveLabelCheck.check.proteinDensity,
                    })}
                  </Text>
                ) : null}
              </View>
              {liveLabelCheck.check.isMismatch ? (
                <Text style={styles.labelCheckWarnText}>
                  {t("labelCheckMismatchWarn", {
                    est: liveLabelCheck.check.macroCalories,
                    entered: liveLabelCheck.enteredCalories,
                  })}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={handleSubmit}
        style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryPressed]}
      >
        <Text style={styles.primaryText}>{t("addEntryButton")}</Text>
      </Pressable>

      {errorKey ? <Text style={styles.errorText}>{t(errorKey)}</Text> : null}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  shortcutsRow: {
    flexDirection: "row",
    gap: 8,
  },
  shortcutChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  libraryChip: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  comboChip: {
    backgroundColor: COLORS.infoBg,
    borderColor: COLORS.infoBorder,
  },
  chipPressed: {
    opacity: 0.8,
  },
  shortcutText: {
    fontSize: 12,
    fontWeight: "700",
  },
  quickParseWrap: {
    gap: 5,
  },
  quickParseInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
  },
  quickParseInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
    paddingVertical: 4,
  },
  parsedList: {
    gap: 4,
  },
  parsedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  parsedChipMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  parsedQuickLogBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  batchCard: {
    padding: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    gap: 7,
  },
  batchItemsList: {
    gap: 3,
  },
  batchItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  batchItemName: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
  },
  batchItemMeta: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.accent,
  },
  batchAddBtn: {
    minHeight: 36,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
  },
  batchAddBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  unmatchedBox: {
    padding: 7,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: "#FDE68A",
    backgroundColor: "#FFFBEB",
    gap: 5,
  },
  unmatchedTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#B45309",
  },
  unmatchedChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  unmatchedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: "#FCD34D",
    backgroundColor: "#FFFFFF",
  },
  unmatchedChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#92400E",
    maxWidth: 160,
  },
  parsedChipTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },
  parsedChipMeta: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.muted,
  },
  field: {
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  catRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  catPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  catPillText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  macroToggle: {
    alignSelf: "flex-start",
    paddingVertical: 2,
  },
  macroToggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.accent,
  },
  macroSection: {
    gap: 6,
  },
  macroRow: {
    flexDirection: "row",
    gap: 8,
  },
  labelCheckBox: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    gap: 2,
  },
  labelCheckWarn: {
    borderColor: "#FDE68A",
    backgroundColor: "#FFFBEB",
  },
  labelCheckTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  labelCheckText: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.text,
  },
  labelCheckDensity: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.accent,
  },
  labelCheckWarnText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.warning,
  },
  macroField: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  macroLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  macroInput: {
    minHeight: 38,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  primaryBtn: {
    minHeight: 44,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  primaryText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  errorText: {
    fontSize: 13,
    color: COLORS.danger,
  },
});
