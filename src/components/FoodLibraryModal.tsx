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
import { CATEGORY_COLORS, COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import { searchFoodLibrary, type StarterFoodItem } from "../lib/foodLibrary";
import { MEAL_CATEGORIES, type MealCategory } from "../types/tracker";

interface FoodLibraryModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectFood: (item: StarterFoodItem) => void;
  onQuickAddFood: (item: StarterFoodItem) => void;
}

export function FoodLibraryModal({
  visible,
  onClose,
  onSelectFood,
  onQuickAddFood,
}: FoodLibraryModalProps) {
  const { language, getCategoryLabel, t } = useTracker();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<MealCategory | "All">("All");

  useEffect(() => {
    if (!visible) return;
    setQuery("");
    setCategoryFilter("All");
  }, [visible]);

  const results = useMemo(
    () => searchFoodLibrary(query, categoryFilter, language),
    [query, categoryFilter, language]
  );

  if (!visible) {
    return null;
  }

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
              <Text style={styles.title}>{t("foodLibraryTitle")}</Text>
              <Text style={styles.subtitle}>{t("foodLibrarySubtitle")}</Text>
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

          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color={COLORS.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("foodLibrarySearchPlaceholder")}
              placeholderTextColor={COLORS.muted}
              autoCorrect={false}
              style={styles.searchInput}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery("")} accessibilityRole="button">
                <Ionicons name="close-circle" size={18} color={COLORS.muted} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
            style={styles.filterScroll}
          >
            {(["All", ...MEAL_CATEGORIES] as const).map((cat) => {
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

          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={<Text style={styles.emptyText}>{t("foodLibraryEmpty")}</Text>}
            renderItem={({ item }) => {
              const catColor = CATEGORY_COLORS[item.category];
              const foodName = item.name[language];
              const serving = item.serving[language];
              return (
                <View style={styles.rowCard}>
                  <Pressable
                    onPress={() => {
                      onSelectFood(item);
                      onClose();
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.rowMain, pressed && styles.rowMainPressed]}
                  >
                    <View style={styles.rowTop}>
                      <Text style={styles.itemName} numberOfLines={1}>
                        {foodName}
                      </Text>
                      <View style={[styles.badge, { backgroundColor: catColor.bg }]}>
                        <Text style={[styles.badgeText, { color: catColor.text }]}>
                          {getCategoryLabel(item.category)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.itemMeta} numberOfLines={1}>
                      {serving} · {item.calories} {t("unitKcal")}
                    </Text>
                    <Text style={styles.itemMacros}>
                      {t("macroSummaryLine", {
                        protein: item.proteinG,
                        carbs: item.carbsG,
                        fat: item.fatG,
                      })}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      onQuickAddFood(item);
                      onClose();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={t("foodLibraryQuickAddAria", { name: foodName })}
                    style={({ pressed }) => [styles.addBtn, pressed && styles.addBtnPressed]}
                  >
                    <Ionicons name="add" size={22} color={COLORS.accent} />
                  </Pressable>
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
    height: "84%",
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    gap: 10,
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
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    paddingVertical: 8,
  },
  filterScroll: {
    flexGrow: 0,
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
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  filterChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  filterChipTextActive: {
    color: COLORS.accent,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 8,
    paddingVertical: 4,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.muted,
    textAlign: "center",
    paddingVertical: 28,
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    padding: 8,
  },
  rowMain: {
    flex: 1,
    gap: 3,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: RADII.sm,
  },
  rowMainPressed: {
    backgroundColor: COLORS.accentSoft,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
  },
  itemMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
  },
  itemMacros: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  addBtnPressed: {
    backgroundColor: "#D5EDE0",
  },
});
