import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { calculateRecipeSummary } from "../lib/customFoods";
import { scaleFoodByGrams, searchFoodLibrary } from "../lib/foodLibrary";
import type { TranslationKey } from "../lib/i18n";
import { analyzeNutritionLabel, parseMacroInputs } from "../lib/macros";
import {
  MEAL_CATEGORIES,
  type CustomFoodItem,
  type MealCategory,
  type RecipeIngredient,
} from "../types/tracker";
import { SheetModal } from "./SheetModal";

type BuilderMode = "single" | "recipe";

interface CustomFoodModalProps {
  visible: boolean;
  editingFood?: CustomFoodItem | null;
  onClose: () => void;
}

export function CustomFoodModal({
  visible,
  editingFood = null,
  onClose,
}: CustomFoodModalProps) {
  const { language, getCategoryLabel, saveCustomFood, updateCustomFood, t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [mode, setMode] = useState<BuilderMode>("single");
  const [name, setName] = useState("");
  const [servingLabel, setServingLabel] = useState("1 serving");
  const [servingGrams, setServingGrams] = useState("100");
  const [category, setCategory] = useState<MealCategory>("Lunch");
  const [caloriesInput, setCaloriesInput] = useState("");
  const [proteinInput, setProteinInput] = useState("");
  const [carbsInput, setCarbsInput] = useState("");
  const [fatInput, setFatInput] = useState("");
  const [fiberInput, setFiberInput] = useState("");
  const [sodiumInput, setSodiumInput] = useState("");

  // Recipe builder state
  const [servingsInput, setServingsInput] = useState("2");
  const [ingredientQuery, setIngredientQuery] = useState("");
  const [ingredientGrams, setIngredientGrams] = useState("100");
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);
  const [errorKey, setErrorKey] = useState<TranslationKey | "">("");

  useEffect(() => {
    if (!visible) return;
    if (editingFood) {
      const ratio = editingFood.defaultServingG / 100;
      const isRec = Boolean(editingFood.isRecipe && editingFood.ingredients?.length);
      setMode(isRec ? "recipe" : "single");
      setName(editingFood.name);
      setServingLabel(editingFood.servingLabel);
      setServingGrams(String(editingFood.defaultServingG));
      setCategory(editingFood.category);
      setCaloriesInput(String(Math.max(1, Math.round(editingFood.per100g.calories * ratio))));
      setProteinInput(String(Math.round(editingFood.per100g.proteinG * ratio * 10) / 10));
      setCarbsInput(String(Math.round(editingFood.per100g.carbsG * ratio * 10) / 10));
      setFatInput(String(Math.round(editingFood.per100g.fatG * ratio * 10) / 10));
      setFiberInput(
        typeof editingFood.per100g.fiberG === "number"
          ? String(Math.round(editingFood.per100g.fiberG * ratio * 10) / 10)
          : ""
      );
      setSodiumInput(
        typeof editingFood.per100g.sodiumMg === "number"
          ? String(Math.round(editingFood.per100g.sodiumMg * ratio))
          : ""
      );
      setServingsInput(String(editingFood.servings ?? 1));
      setIngredientQuery("");
      setIngredientGrams("100");
      setIngredients(editingFood.ingredients ? [...editingFood.ingredients] : []);
      setErrorKey("");
      return;
    }
    setMode("single");
    setName("");
    setServingLabel(language === "zh-CN" ? "1 份" : "1 serving");
    setServingGrams("100");
    setCategory("Lunch");
    setCaloriesInput("");
    setProteinInput("");
    setCarbsInput("");
    setFatInput("");
    setFiberInput("");
    setSodiumInput("");
    setServingsInput("2");
    setIngredientQuery("");
    setIngredientGrams("100");
    setIngredients([]);
    setErrorKey("");
  }, [visible, editingFood, language]);

  const ingredientSuggestions = useMemo(() => {
    const q = ingredientQuery.trim();
    if (!q) return [];
    return searchFoodLibrary(q, "All", language).slice(0, 4);
  }, [ingredientQuery, language]);

  const recipeSummary = useMemo(
    () => calculateRecipeSummary(ingredients, Number.parseInt(servingsInput, 10) || 1),
    [ingredients, servingsInput]
  );

  const singleLabelCheck = useMemo(() => {
    const kcal = Number.parseFloat(caloriesInput.trim());
    const macros = parseMacroInputs(proteinInput, carbsInput, fatInput);
    if (!Number.isFinite(kcal) || kcal <= 0 || macros.errorKey) return null;
    if (
      macros.macros.proteinG === undefined &&
      macros.macros.carbsG === undefined &&
      macros.macros.fatG === undefined
    ) {
      return null;
    }
    return analyzeNutritionLabel(kcal, macros.macros);
  }, [caloriesInput, proteinInput, carbsInput, fatInput]);

  const handleAddIngredient = (foodId: string) => {
    const match = ingredientSuggestions.find((item) => item.id === foodId);
    if (!match) return;
    const grams = Number.parseFloat(ingredientGrams.trim());
    const safeGrams = Number.isFinite(grams) && grams > 0 ? Math.min(3000, Math.round(grams)) : match.defaultServingG;
    const scaled = scaleFoodByGrams(match, safeGrams, language);
    setIngredients((prev) => [
      ...prev,
      {
        foodId: match.id,
        name: match.name[language],
        grams: safeGrams,
        calories: scaled.calories,
        proteinG: scaled.proteinG,
        carbsG: scaled.carbsG,
        fatG: scaled.fatG,
        ...(typeof scaled.fiberG === "number" ? { fiberG: scaled.fiberG } : {}),
        ...(typeof scaled.sodiumMg === "number" ? { sodiumMg: scaled.sodiumMg } : {}),
      },
    ]);
    setIngredientQuery("");
    setErrorKey("");
  };

  const handleRemoveIngredient = (index: number) => {
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorKey("customFoodErrorName");
      return;
    }

    if (mode === "single") {
      const kcal = Number.parseFloat(caloriesInput.trim());
      const grams = Number.parseFloat(servingGrams.trim());
      const safeGrams =
        Number.isFinite(grams) && grams > 0 ? Math.min(3000, Math.round(grams)) : 100;
      if (!Number.isFinite(kcal) || kcal < 1 || kcal > 5000) {
        setErrorKey("customFoodErrorCalories");
        return;
      }
      const macroResult = parseMacroInputs(
        proteinInput,
        carbsInput,
        fatInput,
        fiberInput,
        sodiumInput
      );
      if (macroResult.errorKey) {
        setErrorKey(macroResult.errorKey);
        return;
      }
      const factor = 100 / safeGrams;
      const payload = {
        name: trimmedName,
        servingLabel: servingLabel.trim() || (language === "zh-CN" ? "1 份" : "1 serving"),
        defaultServingG: safeGrams,
        category,
        per100g: {
          calories: Math.max(1, Math.round(kcal * factor)),
          proteinG: Math.round((macroResult.macros.proteinG ?? 0) * factor * 10) / 10,
          carbsG: Math.round((macroResult.macros.carbsG ?? 0) * factor * 10) / 10,
          fatG: Math.round((macroResult.macros.fatG ?? 0) * factor * 10) / 10,
          ...(typeof macroResult.macros.fiberG === "number"
            ? { fiberG: Math.round(macroResult.macros.fiberG * factor * 10) / 10 }
            : {}),
          ...(typeof macroResult.macros.sodiumMg === "number"
            ? { sodiumMg: Math.round(macroResult.macros.sodiumMg * factor) }
            : {}),
        },
        isRecipe: false,
      };
      if (editingFood) {
        updateCustomFood(editingFood.id, payload);
      } else {
        saveCustomFood(payload);
      }
      onClose();
      return;
    }

    if (ingredients.length === 0) {
      setErrorKey("customFoodErrorIngredients");
      return;
    }
    const servings = Math.max(1, Number.parseInt(servingsInput.trim(), 10) || 1);
    const recipePayload = {
      name: trimmedName,
      servingLabel: servingLabel.trim() || (language === "zh-CN" ? "1 份" : "1 serving"),
      defaultServingG: recipeSummary.servingGrams,
      category,
      per100g: recipeSummary.per100g,
      isRecipe: true,
      servings,
      ingredients,
    };
    if (editingFood) {
      updateCustomFood(editingFood.id, recipePayload);
    } else {
      saveCustomFood(recipePayload);
    }
    onClose();
  };

  return (
    <SheetModal
      visible={visible}
      title={t(editingFood ? "customFoodEditTitle" : "customFoodTitle")}
      closeLabel={t("cancelButton")}
      onClose={onClose}
    >
      <View style={styles.segmentBar}>
        {(
          [
            { key: "single" as const, labelKey: "customFoodTabSingle" as const },
            { key: "recipe" as const, labelKey: "customFoodTabRecipe" as const },
          ] as const
        ).map((tab) => {
          const active = mode === tab.key;
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="button"
              onPress={() => {
                setMode(tab.key);
                setErrorKey("");
              }}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {t(tab.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t("customFoodNameLabel")}</Text>
        <TextInput
          value={name}
          onChangeText={(val) => {
            setName(val);
            if (errorKey) setErrorKey("");
          }}
          placeholder={t("customFoodNamePlaceholder")}
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
      </View>

      <View style={styles.twoCol}>
        <View style={[styles.field, styles.flex1]}>
          <Text style={styles.label}>{t("customFoodServingLabel")}</Text>
          <TextInput
            value={servingLabel}
            onChangeText={setServingLabel}
            placeholder="1 serving"
            placeholderTextColor={colors.muted}
            style={styles.input}
          />
        </View>
        <View style={[styles.field, styles.flex1]}>
          <Text style={styles.label}>
            {t(mode === "single" ? "customFoodServingGrams" : "customFoodServingsCount")}
          </Text>
          <TextInput
            value={mode === "single" ? servingGrams : servingsInput}
            onChangeText={mode === "single" ? setServingGrams : setServingsInput}
            keyboardType="numeric"
            style={styles.input}
          />
        </View>
      </View>

      <View style={styles.catRow}>
        {MEAL_CATEGORIES.map((cat) => {
          const selected = cat === category;
          const catColors = theme.categoryColors[cat];
          return (
            <Pressable
              key={cat}
              accessibilityRole="button"
              onPress={() => setCategory(cat)}
              style={[
                styles.catPill,
                selected && { backgroundColor: catColors.bg, borderColor: catColors.text },
              ]}
            >
              <Text
                style={[styles.catPillText, selected && { color: catColors.text, fontWeight: "700" }]}
              >
                {getCategoryLabel(cat)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {mode === "single" ? (
        <>
          <View style={styles.field}>
            <Text style={styles.label}>{t("caloriesLabel")}</Text>
            <TextInput
              value={caloriesInput}
              onChangeText={(val) => {
                setCaloriesInput(val);
                if (errorKey) setErrorKey("");
              }}
              keyboardType="decimal-pad"
              placeholder="e.g., 250"
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
          </View>
          <View style={styles.threeCol}>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.labelSmall}>{t("macroProteinLabel")}</Text>
              <TextInput
                value={proteinInput}
                onChangeText={setProteinInput}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={colors.muted}
                style={styles.inputSmall}
              />
            </View>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.labelSmall}>{t("macroCarbsLabel")}</Text>
              <TextInput
                value={carbsInput}
                onChangeText={setCarbsInput}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={colors.muted}
                style={styles.inputSmall}
              />
            </View>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.labelSmall}>{t("macroFatLabel")}</Text>
              <TextInput
                value={fatInput}
                onChangeText={setFatInput}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={colors.muted}
                style={styles.inputSmall}
              />
            </View>
          </View>
          <View style={styles.twoCol}>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.labelSmall}>{t("macroFiberLabel")}</Text>
              <TextInput
                value={fiberInput}
                onChangeText={setFiberInput}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={colors.muted}
                style={styles.inputSmall}
              />
            </View>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.labelSmall}>{t("macroSodiumLabel")}</Text>
              <TextInput
                value={sodiumInput}
                onChangeText={setSodiumInput}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={colors.muted}
                style={styles.inputSmall}
              />
            </View>
          </View>
          {singleLabelCheck && singleLabelCheck.macroCalories > 0 ? (
            <View
              style={[
                styles.previewBox,
                singleLabelCheck.isMismatch && styles.warnBox,
              ]}
            >
              <Text style={styles.previewText}>
                {t("labelCheckMacroTotal", {
                  kcal: singleLabelCheck.macroCalories,
                  p: singleLabelCheck.proteinPct,
                  c: singleLabelCheck.carbsPct,
                  f: singleLabelCheck.fatPct,
                })}
              </Text>
              {singleLabelCheck.isMismatch ? (
                <Text style={styles.warnText}>
                  {t("labelCheckMismatchWarn", {
                    est: singleLabelCheck.macroCalories,
                    entered: Math.round(Number(caloriesInput) || 0),
                  })}
                </Text>
              ) : null}
            </View>
          ) : null}
        </>
      ) : (
        <View style={styles.recipeSection}>
          <View style={styles.twoCol}>
            <TextInput
              value={ingredientQuery}
              onChangeText={setIngredientQuery}
              placeholder={t("customFoodIngredientSearch")}
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.ingredientQueryInput]}
            />
            <TextInput
              value={ingredientGrams}
              onChangeText={setIngredientGrams}
              keyboardType="numeric"
              placeholder="g"
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.ingredientGramsInput]}
            />
          </View>
          {ingredientSuggestions.length > 0 ? (
            <View style={styles.suggestionsList}>
              {ingredientSuggestions.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => handleAddIngredient(item.id)}
                  style={styles.suggestionRow}
                >
                  <Text style={styles.suggestionName} numberOfLines={1}>
                    {item.name[language]}
                  </Text>
                  <Text style={styles.suggestionMeta}>
                    {item.per100g.calories} /100g +
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {ingredients.length > 0 ? (
            <View style={styles.ingredientList}>
              {ingredients.map((ing, idx) => (
                <View key={`${ing.foodId}-${idx}`} style={styles.ingredientRow}>
                  <Text style={styles.ingredientText} numberOfLines={1}>
                    {ing.name} · {ing.grams}g ({ing.calories} {t("unitKcal")})
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleRemoveIngredient(idx)}
                    style={styles.removeBtn}
                  >
                    <Ionicons name="close" size={16} color={colors.danger} />
                  </Pressable>
                </View>
              ))}
              <View style={styles.previewBox}>
                <Text style={styles.previewText}>
                  {t("customFoodPerServingPreview", {
                    g: recipeSummary.servingGrams,
                    kcal: recipeSummary.perServingCalories,
                    p: recipeSummary.perServingProteinG,
                    c: recipeSummary.perServingCarbsG,
                    f: recipeSummary.perServingFatG,
                  })}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      )}

      {errorKey ? <Text style={styles.errorText}>{t(errorKey)}</Text> : null}

      <Pressable
        accessibilityRole="button"
        onPress={handleSave}
        style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryPressed]}
      >
        <Text style={styles.primaryText}>{t("customFoodSaveButton")}</Text>
      </Pressable>
    </SheetModal>
  );
}

const createStyles = ({ colors, macroColors, waterColors }: AppTheme) => StyleSheet.create({
  segmentBar: {
    flexDirection: "row",
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.pill,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 32,
    borderRadius: RADII.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  segmentBtnActive: {
    backgroundColor: colors.accent,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.muted,
  },
  segmentTextActive: {
    color: colors.onAccent,
  },
  field: {
    gap: 4,
  },
  flex1: {
    flex: 1,
    minWidth: 0,
  },
  ingredientQueryInput: {
    flex: 1,
    minWidth: 0,
  },
  ingredientGramsInput: {
    width: 76,
    minWidth: 0,
    textAlign: "center",
  },
  twoCol: {
    flexDirection: "row",
    gap: 8,
  },
  threeCol: {
    flexDirection: "row",
    gap: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  labelSmall: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  input: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  inputSmall: {
    minHeight: 38,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.md,
    paddingHorizontal: 8,
    fontSize: 13,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  catRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  catPill: {
    minHeight: 32,
    paddingHorizontal: 11,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
  },
  catPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.text,
  },
  recipeSection: {
    gap: 8,
  },
  suggestionsList: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.md,
    overflow: "hidden",
  },
  suggestionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  suggestionName: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  suggestionMeta: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.accent,
  },
  ingredientList: {
    gap: 6,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ingredientText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: colors.text,
  },
  removeBtn: {
    padding: 4,
  },
  previewBox: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    gap: 2,
  },
  warnBox: {
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
  },
  previewText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.text,
  },
  warnText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.warning,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
  },
  primaryBtn: {
    minHeight: 42,
    borderRadius: RADII.md,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryPressed: {
    backgroundColor: colors.accentPressed,
  },
  primaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.onAccent,
  },
});
