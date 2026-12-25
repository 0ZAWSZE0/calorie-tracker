import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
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
import { confirmAction } from "../lib/confirm";
import { summarizeComboNutrition } from "../lib/mealTemplates";
import { MEAL_CATEGORIES, type MealCategory, type MealEntry, type SavedMealCombo } from "../types/tracker";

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
  const { state, getCategoryLabel, saveMealCombo, updateMealCombo, deleteMealCombo, t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [comboName, setComboName] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [saveCategoryFilter, setSaveCategoryFilter] = useState<MealCategory | "All">("All");
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<string>>(() => new Set());
  const [editingComboId, setEditingComboId] = useState<string | null>(null);
  const [editingComboName, setEditingComboName] = useState("");

  useEffect(() => {
    if (!visible) return;
    setComboName("");
    setSavedNotice("");
    setSaveCategoryFilter("All");
    setSelectedEntryIds(new Set(currentEntries.map((item) => item.id)));
    setEditingComboId(null);
    setEditingComboName("");
  }, [visible, currentEntries]);

  const availableCategories = useMemo(
    () => MEAL_CATEGORIES.filter((cat) => currentEntries.some((e) => e.category === cat)),
    [currentEntries]
  );

  const selectedForSave = useMemo(
    () => currentEntries.filter((e) => selectedEntryIds.has(e.id)),
    [currentEntries, selectedEntryIds]
  );

  if (!visible) {
    return null;
  }

  const handleSelectCategoryForSave = (cat: MealCategory | "All") => {
    setSaveCategoryFilter(cat);
    if (cat === "All") {
      setSelectedEntryIds(new Set(currentEntries.map((e) => e.id)));
    } else {
      setSelectedEntryIds(
        new Set(currentEntries.filter((e) => e.category === cat).map((e) => e.id))
      );
    }
  };

  const toggleSaveEntry = (id: string) => {
    setSelectedEntryIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSaveCurrent = () => {
    const trimmed = comboName.trim();
    if (!trimmed || selectedForSave.length === 0) return;
    const saved = saveMealCombo(trimmed, selectedForSave);
    if (!saved) return;
    setComboName("");
    setSavedNotice(t("combosSavedStatus", { name: saved.name }));
  };

  const handleConfirmRename = (comboId: string) => {
    const trimmed = editingComboName.trim();
    if (!trimmed) return;
    updateMealCombo(comboId, { name: trimmed });
    setEditingComboId(null);
    setEditingComboName("");
  };

  const bottomPad = Math.max(insets.bottom, 20) + 8;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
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
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
          </View>

          {currentEntries.length > 0 ? (
            <View style={styles.saveBox}>
              <Text style={styles.saveLabel}>
                {t("combosSaveSelectedLabel", { count: selectedForSave.length })}
              </Text>
              {availableCategories.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterChipsRow}
                >
                  {(["All", ...availableCategories] as const).map((cat) => {
                    const active = saveCategoryFilter === cat;
                    return (
                      <Pressable
                        key={cat}
                        accessibilityRole="button"
                        onPress={() => handleSelectCategoryForSave(cat)}
                        style={[styles.filterChip, active && styles.filterChipActive]}
                      >
                        <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                          {cat === "All" ? t("copyAllCategories") : getCategoryLabel(cat)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRow}
              >
                {currentEntries.map((entry) => {
                  const checked = selectedEntryIds.has(entry.id);
                  return (
                    <Pressable
                      key={entry.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      onPress={() => toggleSaveEntry(entry.id)}
                      style={[styles.entrySelectChip, checked && styles.entrySelectChipActive]}
                    >
                      <Ionicons
                        name={checked ? "checkmark-circle" : "ellipse-outline"}
                        size={13}
                        color={checked ? colors.accent : colors.muted}
                      />
                      <Text
                        style={[styles.entrySelectText, checked && styles.entrySelectTextActive]}
                        numberOfLines={1}
                      >
                        {entry.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View style={styles.saveRow}>
                <TextInput
                  value={comboName}
                  onChangeText={(val) => {
                    setComboName(val);
                    if (savedNotice) setSavedNotice("");
                  }}
                  placeholder={t("combosNamePlaceholder")}
                  placeholderTextColor={colors.muted}
                  style={[styles.input, styles.flex1]}
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={!comboName.trim() || selectedForSave.length === 0}
                  onPress={handleSaveCurrent}
                  style={({ pressed }) => [
                    styles.saveBtn,
                    (!comboName.trim() || selectedForSave.length === 0) && styles.disabledBtn,
                    pressed && Boolean(comboName.trim()) && selectedForSave.length > 0 && styles.saveBtnPressed,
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
              const isEditing = editingComboId === item.id;
              return (
                <View style={styles.comboCard}>
                  <View style={styles.comboInfo}>
                    {isEditing ? (
                      <View style={styles.renameRow}>
                        <TextInput
                          value={editingComboName}
                          onChangeText={setEditingComboName}
                          placeholder={t("combosNamePlaceholder")}
                          placeholderTextColor={colors.muted}
                          style={[styles.renameInput, styles.flex1]}
                          autoFocus
                        />
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => handleConfirmRename(item.id)}
                          style={styles.renameSaveBtn}
                        >
                          <Ionicons name="checkmark" size={16} color={colors.onAccent} />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setEditingComboId(null);
                            setEditingComboName("");
                          }}
                          style={styles.renameCancelBtn}
                        >
                          <Ionicons name="close" size={16} color={colors.muted} />
                        </Pressable>
                      </View>
                    ) : (
                      <Text style={styles.comboName}>{item.name}</Text>
                    )}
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

                  {!isEditing ? (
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
                        accessibilityLabel={t("combosEditAria", { name: item.name })}
                        onPress={() => {
                          setEditingComboId(item.id);
                          setEditingComboName(item.name);
                        }}
                        style={styles.editBtn}
                      >
                        <Ionicons name="create-outline" size={15} color={colors.accent} />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t("combosDeleteAria", { name: item.name })}
                        onPress={() => {
                          void (async () => {
                            const ok = await confirmAction(
                              t("confirmDeleteTitle"),
                              t("confirmDeleteItemBody", { name: item.name }),
                              t("deleteEntryButton"),
                              t("cancelButton")
                            );
                            if (ok) deleteMealCombo(item.id);
                          })();
                        }}
                        style={styles.deleteBtn}
                      >
                        <Ionicons name="trash-outline" size={16} color={colors.danger} />
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            }}
          />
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
    maxHeight: "82%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    gap: 12,
    borderTopWidth: 1,
    borderColor: colors.border,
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
    color: colors.text,
  },
  subtitle: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: "500",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  closeBtnPressed: {
    backgroundColor: colors.pressedBg,
  },
  saveBox: {
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    gap: 8,
  },
  saveLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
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
    borderColor: colors.border,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  saveBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  saveBtnPressed: {
    backgroundColor: colors.accentPressed,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.onAccent,
  },
  noticeText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.accent,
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
    color: colors.muted,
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
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  comboInfo: {
    flex: 1,
    gap: 2,
  },
  comboName: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  comboMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.accent,
  },
  comboMacros: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  comboItemsPreview: {
    fontSize: 11,
    color: colors.muted,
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
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  logBtnPressed: {
    backgroundColor: colors.accentPressedBg,
  },
  logBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.accent,
  },
  filterChipsRow: {
    gap: 6,
    paddingVertical: 1,
  },
  filterChip: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  filterChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  filterChipTextActive: {
    color: colors.onAccent,
    fontWeight: "700",
  },
  entrySelectChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 28,
    paddingHorizontal: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 150,
  },
  entrySelectChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  entrySelectText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  entrySelectTextActive: {
    color: colors.accent,
  },
  renameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  renameInput: {
    minHeight: 34,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: RADII.sm,
    paddingHorizontal: 8,
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    backgroundColor: colors.surface,
  },
  renameSaveBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.sm,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  renameCancelBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
});
