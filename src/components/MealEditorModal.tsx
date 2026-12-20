import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CATEGORY_COLORS, COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import type { TranslationKey } from "../lib/i18n";
import { parseMacroInputs } from "../lib/macros";
import {
  MEAL_CATEGORIES,
  type MacroNutrients,
  type MealCategory,
  type MealEntry,
} from "../types/tracker";

interface MealEditorModalProps {
  entry: MealEntry | null;
  onClose: () => void;
  onSave: (
    entryId: string,
    updates: { name: string; calories: number; category: MealCategory } & MacroNutrients
  ) => void;
  onDelete: (entryId: string) => void;
}

export function MealEditorModal({
  entry,
  onClose,
  onSave,
  onDelete,
}: MealEditorModalProps) {
  const { getCategoryLabel, t } = useTracker();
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

  const handleSave = () => {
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
    if (!MEAL_CATEGORIES.includes(category)) {
      setErrorKey("errorCategoryInvalid");
      return;
    }

    const macroResult = parseMacroInputs(protein, carbs, fat, fiber, sodium);
    if (macroResult.errorKey) {
      setErrorKey(macroResult.errorKey);
      return;
    }

    onSave(entry.id, {
      name: trimmedName,
      calories: parsedCalories,
      category,
      ...macroResult.macros,
    });
    onClose();
  };

  const bottomPad = Math.max(insets.bottom, 20) + 8;

  return (
    <Modal visible={Boolean(entry)} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.backdrop}
      >
        <View style={[styles.sheet, { paddingBottom: bottomPad }]}>
          <Text style={styles.title}>{t("editMealHeading")}</Text>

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
            <View style={styles.categoryRow}>
              {MEAL_CATEGORIES.map((cat) => {
                const selected = cat === category;
                const badgeColors = CATEGORY_COLORS[cat];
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

          {errorKey ? <Text style={styles.error}>{t(errorKey)}</Text> : null}

          <View style={styles.actions}>
            <Pressable
              onPress={() => {
                onDelete(entry.id);
                onClose();
              }}
              style={({ pressed }) => [styles.btn, styles.deleteBtn, pressed && styles.deletePressed]}
            >
              <Text style={styles.deleteText}>{t("deleteEntryButton")}</Text>
            </Pressable>

            <View style={styles.rightActions}>
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [styles.btn, styles.cancelBtn, pressed && styles.cancelPressed]}
              >
                <Text style={styles.cancelText}>{t("cancelButton")}</Text>
              </Pressable>
              <Pressable
                onPress={handleSave}
                style={({ pressed }) => [styles.btn, styles.saveBtn, pressed && styles.savePressed]}
              >
                <Text style={styles.saveText}>{t("saveChangesButton")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(27, 36, 32, 0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    paddingBottom: 28,
    gap: 12,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
  },
  field: {
    gap: 6,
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
    backgroundColor: COLORS.surfaceMuted,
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
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  catChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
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
    backgroundColor: COLORS.surfaceMuted,
  },
  error: {
    fontSize: 13,
    color: COLORS.danger,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
    flexWrap: "wrap",
  },
  rightActions: {
    flexDirection: "row",
    gap: 8,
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
    borderColor: COLORS.dangerBorder,
    backgroundColor: "transparent",
  },
  deletePressed: {
    backgroundColor: COLORS.dangerBg,
  },
  deleteText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.danger,
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  cancelPressed: {
    backgroundColor: "#E5ECE8",
  },
  cancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  saveBtn: {
    backgroundColor: COLORS.accent,
  },
  savePressed: {
    backgroundColor: COLORS.accentPressed,
  },
  saveText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
