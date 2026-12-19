import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  FlatList,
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
import { COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import { summarizeComboNutrition } from "../lib/mealTemplates";
import type { MealEntry, SavedMealCombo } from "../types/tracker";

interface MealCombosModalProps {
  visible: boolean;
  currentEntries: MealEntry[];
  onClose: () => void;
  onLogCombo: (combo: SavedMealCombo) => void;
}

export function MealCombosModal({
  visible,
  currentEntries,
  onClose,
  onLogCombo,
}: MealCombosModalProps) {
  const { state, saveMealCombo, deleteMealCombo, t } = useTracker();
  const insets = useSafeAreaInsets();
  const [comboName, setComboName] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    if (!visible) return;
    setComboName("");
    setSavedNotice("");
  }, [visible]);

  if (!visible) {
    return null;
  }

  const handleSaveCurrent = () => {
    const trimmed = comboName.trim();
    if (!trimmed || currentEntries.length === 0) return;
    const saved = saveMealCombo(trimmed, currentEntries);
    if (!saved) return;
    setComboName("");
    setSavedNotice(t("combosSavedStatus", { name: saved.name }));
  };

  const bottomPad = Math.max(insets.bottom, 20) + 8;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.backdrop}
      >
        <View style={[styles.sheet, { paddingBottom: bottomPad }]}>
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <Text style={styles.title}>{t("combosModalTitle")}</Text>
              <Text style={styles.subtitle}>{t("combosModalSubtitle")}</Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t("cancelButton")}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
            >
              <Ionicons name="close" size={20} color={COLORS.text} />
            </Pressable>
          </View>

          {currentEntries.length > 0 ? (
            <View style={styles.saveBox}>
              <Text style={styles.saveLabel}>{t("combosSaveCurrentLabel")}</Text>
              <View style={styles.saveRow}>
                <TextInput
                  value={comboName}
                  onChangeText={(val) => {
                    setComboName(val);
                    if (savedNotice) setSavedNotice("");
                  }}
                  placeholder={t("combosNamePlaceholder")}
                  placeholderTextColor={COLORS.muted}
                  style={[styles.input, styles.flex1]}
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={!comboName.trim()}
                  onPress={handleSaveCurrent}
                  style={({ pressed }) => [
                    styles.saveBtn,
                    !comboName.trim() && styles.disabledBtn,
                    pressed && Boolean(comboName.trim()) && styles.saveBtnPressed,
                  ]}
                >
                  <Text style={styles.saveBtnText}>{t("combosSaveButton")}</Text>
                </Pressable>
              </View>
              {savedNotice ? <Text style={styles.noticeText}>{savedNotice}</Text> : null}
            </View>
          ) : null}

          <FlatList
            data={state.savedMeals}
            keyExtractor={(item) => item.id}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={<Text style={styles.emptyText}>{t("combosEmptyState")}</Text>}
            renderItem={({ item }) => {
              const summary = summarizeComboNutrition(item);
              return (
                <View style={styles.comboCard}>
                  <View style={styles.comboInfo}>
                    <Text style={styles.comboName}>{item.name}</Text>
                    <Text style={styles.comboMeta}>
                      {t("combosItemsSummary", {
                        count: summary.itemCount,
                        calories: summary.totalCalories,
                      })}
                    </Text>
                    {summary.hasAnyMacros ? (
                      <Text style={styles.comboMacros}>
                        {t("macroSummaryLine", {
                          protein: summary.proteinG,
                          carbs: summary.carbsG,
                          fat: summary.fatG,
                        })}
                      </Text>
                    ) : null}
                    <Text style={styles.comboItemsPreview} numberOfLines={2}>
                      {item.items.map((sub) => sub.name).join(" · ")}
                    </Text>
                  </View>

                  <View style={styles.comboActions}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        onLogCombo(item);
                        onClose();
                      }}
                      style={({ pressed }) => [
                        styles.logBtn,
                        pressed && styles.logBtnPressed,
                      ]}
                    >
                      <Text style={styles.logBtnText}>{t("combosLogButton")}</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("combosDeleteAria", { name: item.name })}
                      onPress={() => deleteMealCombo(item.id)}
                      style={styles.deleteBtn}
                    >
                      <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />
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
    maxHeight: "82%",
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    gap: 12,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  headerTextCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: "500",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  closeBtnPressed: {
    backgroundColor: "#E5ECE8",
  },
  saveBox: {
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    gap: 8,
  },
  saveLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },
  saveRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  flex1: {
    flex: 1,
  },
  input: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  saveBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  saveBtnPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  noticeText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.accent,
  },
  list: {
    maxHeight: 340,
  },
  listContent: {
    gap: 8,
    paddingVertical: 2,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: "center",
    paddingVertical: 24,
  },
  comboCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  comboInfo: {
    flex: 1,
    gap: 2,
  },
  comboName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  comboMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.accent,
  },
  comboMacros: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  comboItemsPreview: {
    fontSize: 11,
    color: COLORS.muted,
  },
  comboActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  logBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  logBtnPressed: {
    backgroundColor: "#D5EDE0",
  },
  logBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.accent,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
});
