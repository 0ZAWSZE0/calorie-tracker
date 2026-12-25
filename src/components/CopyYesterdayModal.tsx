import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { sumDayCalories } from "../lib/calendar";
import { buildTargetMealSignatureSet, getMealSignature } from "../lib/copyMeals";
import { MEAL_CATEGORIES, type MealCategory, type MealEntry } from "../types/tracker";

interface CopyYesterdayModalProps {
  visible: boolean;
  sourceDate: string;
  sourceEntries: MealEntry[];
  targetEntries: MealEntry[];
  onClose: () => void;
  onConfirmCopy: (selectedEntries: MealEntry[]) => void;
}

function getInitialSelectedIds(
  sourceEntries: ReadonlyArray<MealEntry>,
  existingSignatures: ReadonlySet<string>
): Set<string> {
  const unseen = sourceEntries
    .filter((entry) => !existingSignatures.has(getMealSignature(entry)))
    .map((entry) => entry.id);

  if (unseen.length > 0) {
    return new Set(unseen);
  }
  return new Set(sourceEntries.map((entry) => entry.id));
}

export function CopyYesterdayModal({
  visible,
  sourceDate,
  sourceEntries,
  targetEntries,
  onClose,
  onConfirmCopy,
}: CopyYesterdayModalProps) {
  const { getCategoryLabel, t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [categoryFilter, setCategoryFilter] = useState<MealCategory | "All">("All");

  const existingSignatures = useMemo(
    () => buildTargetMealSignatureSet(targetEntries),
    [targetEntries]
  );

  useEffect(() => {
    if (!visible) return;
    setCategoryFilter("All");
    setSelectedIds(getInitialSelectedIds(sourceEntries, existingSignatures));
  }, [visible, sourceDate, sourceEntries, existingSignatures]);

  const availableCategories = useMemo(
    () =>
      MEAL_CATEGORIES.filter((cat) => sourceEntries.some((item) => item.category === cat)),
    [sourceEntries]
  );

  const visibleEntries = useMemo(
    () =>
      categoryFilter === "All"
        ? sourceEntries
        : sourceEntries.filter((item) => item.category === categoryFilter),
    [categoryFilter, sourceEntries]
  );

  const selectedEntries = useMemo(
    () => sourceEntries.filter((entry) => selectedIds.has(entry.id)),
    [selectedIds, sourceEntries]
  );

  const selectedCalories = useMemo(
    () => sumDayCalories(selectedEntries),
    [selectedEntries]
  );

  const totalSourceCalories = useMemo(
    () => sumDayCalories(sourceEntries),
    [sourceEntries]
  );

  if (!visible) {
    return null;
  }

  const allVisibleSelected =
    visibleEntries.length > 0 && visibleEntries.every((item) => selectedIds.has(item.id));

  const toggleEntry = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleToggleAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const item of visibleEntries) {
          next.delete(item.id);
        }
      } else {
        for (const item of visibleEntries) {
          next.add(item.id);
        }
      }
      return next;
    });
  };

  const subtitle = t(
    sourceEntries.length === 1 ? "copyYesterdaySummaryOne" : "copyYesterdaySummaryMany",
    {
      date: sourceDate,
      count: sourceEntries.length,
      calories: totalSourceCalories,
    }
  );

  const bottomPad = Math.max(insets.bottom, 20) + 8;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessible={false}
        />
        <View style={[styles.sheet, { paddingBottom: bottomPad }]}>
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <Text style={styles.title}>{t("copyYesterdayModalTitle")}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>
            <Pressable
              onPress={handleToggleAllVisible}
              accessibilityRole="button"
              style={({ pressed }) => [styles.toggleAllBtn, pressed && styles.toggleAllPressed]}
            >
              <Text style={styles.toggleAllText}>
                {allVisibleSelected ? t("copyDeselectAllButton") : t("copySelectAllButton")}
              </Text>
            </Pressable>
          </View>

          {availableCategories.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {(["All", ...availableCategories] as const).map((cat) => {
                const selected = cat === categoryFilter;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategoryFilter(cat)}
                    accessibilityRole="button"
                    style={[styles.filterChip, selected && styles.filterChipActive]}
                  >
                    <Text
                      style={[styles.filterChipText, selected && styles.filterChipTextActive]}
                    >
                      {cat === "All" ? t("copyAllCategories") : getCategoryLabel(cat)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          <ScrollView style={styles.listScroll} contentContainerStyle={styles.listContent}>
            {visibleEntries.map((entry) => {
              const checked = selectedIds.has(entry.id);
              const catColor = theme.categoryColors[entry.category];
              const alreadyLogged = existingSignatures.has(getMealSignature(entry));

              return (
                <Pressable
                  key={entry.id}
                  onPress={() => toggleEntry(entry.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  style={({ pressed }) => [
                    styles.itemRow,
                    checked && styles.itemRowSelected,
                    pressed && styles.itemRowPressed,
                  ]}
                >
                  <Ionicons
                    name={checked ? "checkbox" : "square-outline"}
                    size={22}
                    color={checked ? colors.accent : colors.muted}
                  />
                  <View style={[styles.badge, { backgroundColor: catColor.bg }]}>
                    <Text style={[styles.badgeText, { color: catColor.text }]}>
                      {getCategoryLabel(entry.category)}
                    </Text>
                  </View>
                  <View style={styles.itemTextCol}>
                    <Text style={styles.itemName} numberOfLines={2}>
                      {entry.name}
                    </Text>
                    <View style={styles.itemMetaRow}>
                      <Text style={styles.itemCalories}>
                        {entry.calories} {t("unitKcal")}
                      </Text>
                      {alreadyLogged ? (
                        <View style={styles.loggedTag}>
                          <Text style={styles.loggedTagText}>{t("copyAlreadyLoggedTag")}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.btn,
                styles.cancelBtn,
                pressed && styles.cancelPressed,
              ]}
            >
              <Text style={styles.cancelText}>{t("cancelButton")}</Text>
            </Pressable>
            <Pressable
              disabled={selectedEntries.length === 0}
              onPress={() => {
                onConfirmCopy(selectedEntries);
                onClose();
              }}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.btn,
                styles.confirmBtn,
                selectedEntries.length === 0 && styles.confirmBtnDisabled,
                pressed && selectedEntries.length > 0 && styles.confirmPressed,
              ]}
            >
              <Text style={styles.confirmText} numberOfLines={1}>
                {t("copySelectedButton", {
                  count: selectedEntries.length,
                  calories: selectedCalories,
                })}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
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
    maxHeight: "80%",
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
    fontSize: 13,
    color: colors.muted,
    fontWeight: "500",
  },
  toggleAllBtn: {
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  toggleAllPressed: {
    backgroundColor: colors.pressedBg,
  },
  toggleAllText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.text,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  filterChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
  },
  filterChipTextActive: {
    color: colors.accent,
  },
  listScroll: {
    maxHeight: 320,
  },
  listContent: {
    gap: 8,
    paddingVertical: 2,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  itemRowSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  itemRowPressed: {
    backgroundColor: colors.accentSoft,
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
  itemTextCol: {
    flex: 1,
    gap: 3,
  },
  itemName: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  itemMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  itemCalories: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  loggedTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADII.pill,
    backgroundColor: colors.infoBg,
  },
  loggedTagText: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.infoText,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 2,
  },
  btn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    justifyContent: "center",
    alignItems: "center",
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
  confirmBtn: {
    flex: 1,
    backgroundColor: colors.accent,
  },
  confirmBtnDisabled: {
    opacity: 0.45,
  },
  confirmPressed: {
    backgroundColor: colors.accentPressed,
  },
  confirmText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.onAccent,
  },
});
