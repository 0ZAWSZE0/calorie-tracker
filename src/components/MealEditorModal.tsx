import React, { useEffect, useState, useMemo } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import type { TranslationKey } from "../lib/i18n";
import { parseMacroInputs, scaleMealDraftValues } from "../lib/macros";
import {
  MEAL_CATEGORIES,
  type MacroNutrients,
  type MealCategory,
  type MealEntry,
} from "../types/tracker";

const SCALE_FACTORS = [0.5, 1.5, 2] as const;

interface MealEditorModalProps {
  entry: MealEntry | null;
  onClose: () => void;
  onSave: (
    entryId: string,
    updates: { name: string; calories: number; category: MealCategory } & MacroNutrients
  ) => void;
  onDuplicate?: (
    payload: { name: string; calories: number; category: MealCategory } & MacroNutrients
  ) => void;
  onDelete: (entryId: string) => void;
}

export function MealEditorModal({
  entry,
  onClose,
  onSave,
  onDuplicate,
  onDelete,
}: MealEditorModalProps) {
  const { getCategoryLabel, t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [fiber, setFiber] = useState("");
  const [sodium, setSodium] = useState("");
  const [category, setCategory] = useState<MealCategory>("Breakfast");
  const [errorKey, setErrorKey] = useState<TranslationKey | "">("");

  useEffect(() => {
    if (entry) {
      setName(entry.name);
      setCalories(String(entry.calories));
      setProtein(typeof entry.proteinG === "number" ? String(entry.proteinG) : "");
      setCarbs(typeof entry.carbsG === "number" ? String(entry.carbsG) : "");
      setFat(typeof entry.fatG === "number" ? String(entry.fatG) : "");
      setFiber(typeof entry.fiberG === "number" ? String(entry.fiberG) : "");
      setSodium(typeof entry.sodiumMg === "number" ? String(entry.sodiumMg) : "");
      setCategory(entry.category);
      setErrorKey("");
    }
  }, [entry]);

  if (!entry) {
    return null;
  }

  const buildValidatedPayload = () => {
    const trimmedName = name.trim();
    const parsedCalories = Number.parseInt(calories.trim(), 10);

    if (!trimmedName) {
      setErrorKey("errorFoodNameRequired");
      return null;
    }
    if (!Number.isInteger(parsedCalories) || parsedCalories < 1 || parsedCalories > 5000) {
      setErrorKey("errorCaloriesRange");
      return null;
    }
    if (!MEAL_CATEGORIES.includes(category)) {
      setErrorKey("errorCategoryInvalid");
      return null;
    }

    const macroResult = parseMacroInputs(protein, carbs, fat, fiber, sodium);
    if (macroResult.errorKey) {
      setErrorKey(macroResult.errorKey);
      return null;
    }

    return {
      name: trimmedName,
      calories: parsedCalories,
      category,
      ...macroResult.macros,
    };
  };

  const handleScale = (factor: number) => {
    const scaled = scaleMealDraftValues(
      { calories, protein, carbs, fat, fiber, sodium },
      factor
    );
    setCalories(scaled.calories);
    setProtein(scaled.protein);
    setCarbs(scaled.carbs);
    setFat(scaled.fat);
    setFiber(scaled.fiber);
    setSodium(scaled.sodium);
    if (errorKey) setErrorKey("");
  };

  const handleSave = () => {
    const payload = buildValidatedPayload();
    if (!payload) return;
    onSave(entry.id, payload);
    onClose();
  };

  const handleDuplicate = () => {
    if (!onDuplicate) return;
    const payload = buildValidatedPayload();
    if (!payload) return;
    onDuplicate(payload);
    onClose();
  };

  const bottomPad = Math.max(insets.bottom, 20) + 8;

  return (
    <Modal visible={Boolean(entry)} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.backdrop}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessible={false}
        />
        <View style={[styles.sheet, { paddingBottom: bottomPad }]}>
          <Text style={styles.title}>{t("editMealHeading")}</Text>

          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetScrollContent}
            keyboardShouldPersistTaps="handled"
          >
          <View style={styles.field}>
            <Text style={styles.label}>{t("foodNameLabel")}</Text>
            <TextInput
              value={name}
              onChangeText={(val) => {
                setName(val);
                if (errorKey) setErrorKey("");
              }}
              placeholder={t("foodNamePlaceholder")}
              placeholderTextColor={colors.muted}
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
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
            <View style={styles.scaleRow}>
              <Text style={styles.scaleLabel}>{t("mealScaleLabel")}</Text>
              {SCALE_FACTORS.map((factor) => (
                <Pressable
                  key={factor}
                  accessibilityRole="button"
                  onPress={() => handleScale(factor)}
                  style={({ pressed }) => [styles.scaleChip, pressed && styles.scaleChipPressed]}
                >
                  <Text style={styles.scaleChipText}>{factor}×</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t("mealCategoryLabel")}</Text>
            <View style={styles.categoryRow}>
              {MEAL_CATEGORIES.map((cat) => {
                const selected = cat === category;
                const badgeColors = theme.categoryColors[cat];
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    accessibilityRole="button"
                    style={[
                      styles.catChip,
                      selected && {
                        backgroundColor: badgeColors.bg,
                        borderColor: badgeColors.text,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        selected && { color: badgeColors.text, fontWeight: "700" },
                      ]}
                    >
                      {getCategoryLabel(cat)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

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
                placeholderTextColor={colors.muted}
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
                placeholderTextColor={colors.muted}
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
                placeholderTextColor={colors.muted}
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
                placeholderTextColor={colors.muted}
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
                placeholderTextColor={colors.muted}
                style={styles.macroInput}
              />
            </View>
          </View>

          {errorKey ? <Text style={styles.error}>{t(errorKey)}</Text> : null}

          <View style={styles.actions}>
            <View style={styles.leftActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onDelete(entry.id);
                  onClose();
                }}
                style={({ pressed }) => [styles.btn, styles.deleteBtn, pressed && styles.deletePressed]}
              >
                <Text style={styles.deleteText}>{t("deleteEntryButton")}</Text>
              </Pressable>
              {onDuplicate ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={handleDuplicate}
                  style={({ pressed }) => [styles.btn, styles.dupBtn, pressed && styles.dupPressed]}
                >
                  <Text style={styles.dupText}>{t("duplicateEntryButton")}</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.rightActions}>
              <Pressable
                accessibilityRole="button"
                onPress={onClose}
                style={({ pressed }) => [styles.btn, styles.cancelBtn, pressed && styles.cancelPressed]}
              >
                <Text style={styles.cancelText}>{t("cancelButton")}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={handleSave}
                style={({ pressed }) => [styles.btn, styles.saveBtn, pressed && styles.savePressed]}
              >
                <Text style={styles.saveText}>{t("saveChangesButton")}</Text>
              </Pressable>
            </View>
          </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = ({ colors, macroColors, waterColors }: AppTheme) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "86%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    paddingBottom: 28,
    gap: 10,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  sheetScroll: {
    flexGrow: 0,
  },
  sheetScrollContent: {
    gap: 12,
    paddingBottom: 4,
  },
  scaleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  scaleLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  scaleChip: {
    minHeight: 28,
    minWidth: 42,
    paddingHorizontal: 9,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    backgroundColor: colors.infoBg,
    justifyContent: "center",
    alignItems: "center",
  },
  scaleChipPressed: {
    opacity: 0.78,
  },
  scaleChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.infoText,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surfaceMuted,
  },
  categoryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  catChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  catChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  macroRow: {
    flexDirection: "row",
    gap: 8,
  },
  macroField: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  macroLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  macroInput: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.surfaceMuted,
  },
  error: {
    fontSize: 13,
    color: colors.danger,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
    flexWrap: "wrap",
  },
  leftActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  rightActions: {
    flexDirection: "row",
    gap: 8,
  },
  dupBtn: {
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
  },
  dupPressed: {
    backgroundColor: colors.accentPressedBg,
  },
  dupText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.accent,
  },
  btn: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    justifyContent: "center",
    alignItems: "center",
  },
  deleteBtn: {
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: "transparent",
  },
  deletePressed: {
    backgroundColor: colors.dangerBg,
  },
  deleteText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.danger,
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  cancelPressed: {
    backgroundColor: colors.pressedBg,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  saveBtn: {
    backgroundColor: colors.accent,
  },
  savePressed: {
    backgroundColor: colors.accentPressed,
  },
  saveText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onAccent,
  },
});
