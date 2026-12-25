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
import { MEAL_CATEGORIES, type CustomFoodItem, type MealCategory } from "../types/tracker";
import { customFoodToStarterItem } from "../lib/customFoods";
import {
  FOOD_GROUPS,
  scaleFoodByGrams,
  scaleStarterFood,
  searchFoodLibrary,
  SERVING_MULTIPLIERS,
  STARTER_FOOD_LIBRARY,
  type FoodDataSource,
  type FoodGroup,
  type FoodState,
  type StarterFoodItem,
} from "../lib/foodLibrary";
import { getFoodGiInfo } from "../lib/foodMeta";
import type { TranslationKey } from "../lib/i18n";
import { calculateProteinDensity, classifyProteinDensity } from "../lib/macros";
import { CustomFoodModal } from "./CustomFoodModal";

type PortionMode = "multiplier" | "per100" | "custom";
type LibraryGroupFilter = FoodGroup | "All" | "custom";

const GROUP_LABEL_KEYS: Record<FoodGroup, TranslationKey> = {
  grains: "foodLibraryGroupGrains",
  protein: "foodLibraryGroupProtein",
  vegetables: "foodLibraryGroupVegetables",
  fruits: "foodLibraryGroupFruits",
  dishes: "foodLibraryGroupDishes",
  snacks: "foodLibraryGroupSnacks",
};

const STATE_LABEL_KEYS: Partial<Record<FoodState, TranslationKey>> = {
  raw: "foodStateRaw",
  cooked: "foodStateCooked",
  dish: "foodStateDish",
  drink: "foodStateDrink",
};

const SOURCE_LABEL_KEYS: Record<FoodDataSource, TranslationKey> = {
  "CFCT-6": "foodSourceCfct",
  USDA: "foodSourceUsda",
  "EST-DISH": "foodSourceEst",
};

interface FoodLibraryModalProps {
  visible: boolean;
  initialCategory?: MealCategory | null;
  onClose: () => void;
  onSelectFood: (
    item: StarterFoodItem,
    multiplier: number,
    customGrams?: number,
    categoryOverride?: MealCategory
  ) => void;
  onQuickAddFood: (
    item: StarterFoodItem,
    multiplier: number,
    customGrams?: number,
    categoryOverride?: MealCategory
  ) => void;
}

export function FoodLibraryModal({
  visible,
  initialCategory = null,
  onClose,
  onSelectFood,
  onQuickAddFood,
}: FoodLibraryModalProps) {
  const { language, state, deleteCustomFood, getCategoryLabel, t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<LibraryGroupFilter>("All");
  const [targetCategory, setTargetCategory] = useState<MealCategory | "auto">(
    initialCategory ?? "auto"
  );
  const [portionMode, setPortionMode] = useState<PortionMode>("multiplier");
  const [multiplier, setMultiplier] = useState<number>(1);
  const [customGramsInput, setCustomGramsInput] = useState("100");
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [editingCustomFood, setEditingCustomFood] = useState<CustomFoodItem | null>(null);

  useEffect(() => {
    if (!visible) return;
    setQuery("");
    setGroupFilter("All");
    setTargetCategory(initialCategory ?? "auto");
    setPortionMode("multiplier");
    setMultiplier(1);
    setCustomGramsInput("100");
    setShowCustomModal(false);
    setEditingCustomFood(null);
  }, [visible, initialCategory]);

  const customStarterItems = useMemo(
    () => state.customFoods.map(customFoodToStarterItem),
    [state.customFoods]
  );

  const customFoodsById = useMemo(
    () => new Map(state.customFoods.map((item) => [item.id, item])),
    [state.customFoods]
  );

  const results = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    const matchingCustom = qLower
      ? customStarterItems.filter((item) =>
          item.name[language].toLowerCase().includes(qLower)
        )
      : customStarterItems;

    if (groupFilter === "custom") {
      return matchingCustom;
    }
    const base = searchFoodLibrary(query, "All", language, groupFilter);
    if (groupFilter === "All") {
      return [...matchingCustom, ...base];
    }
    return base;
  }, [query, groupFilter, language, customStarterItems]);

  const parsedCustomGrams = useMemo(() => {
    const num = Number.parseFloat(customGramsInput.trim());
    return Number.isFinite(num) && num > 0 ? Math.min(3000, Math.round(num)) : 100;
  }, [customGramsInput]);

  if (!visible) {
    return null;
  }

  const bottomPad = Math.max(insets.bottom, 20) + 8;

  const resolveScaled = (item: StarterFoodItem) => {
    if (portionMode === "per100") {
      return { scaled: scaleFoodByGrams(item, 100, language), gramsArg: 100 };
    }
    if (portionMode === "custom") {
      return {
        scaled: scaleFoodByGrams(item, parsedCustomGrams, language),
        gramsArg: parsedCustomGrams,
      };
    }
    return {
      scaled: scaleStarterFood(item, multiplier, language),
      gramsArg: undefined,
    };
  };

  return (
    <>
      <Modal
        visible={visible && !showCustomModal}
        transparent
        animationType="slide"
        onRequestClose={onClose}
      >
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
                <Text style={styles.title}>{t("foodLibraryTitle")}</Text>
                <Text style={styles.subtitle}>
                  {t("foodLibrarySubtitleCount", { count: results.length })}
                </Text>
              </View>
              <View style={styles.headerActions}>
                <Pressable
                  onPress={() => {
                    setEditingCustomFood(null);
                    setShowCustomModal(true);
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.newCustomBtn, pressed && styles.addBtnPressed]}
                >
                  <Text style={styles.newCustomBtnText} numberOfLines={1}>
                    {t("foodLibraryNewCustomBtn")}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel={t("cancelButton")}
                  style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
                >
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>
            </View>

            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={18} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t("foodLibrarySearchPlaceholderCn", {
                  count: STARTER_FOOD_LIBRARY.length + state.customFoods.length,
                })}
                placeholderTextColor={colors.muted}
                autoCorrect={false}
                style={styles.searchInput}
              />
              {query.length > 0 ? (
                <Pressable onPress={() => setQuery("")} accessibilityRole="button">
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
              style={styles.filterScroll}
            >
              {(["All", "custom", ...FOOD_GROUPS] as const).map((grp) => {
                const selected = grp === groupFilter;
                return (
                  <Pressable
                    key={grp}
                    onPress={() => setGroupFilter(grp)}
                    accessibilityRole="button"
                    style={[styles.filterChip, selected && styles.filterChipActive]}
                  >
                    <Text
                      style={[styles.filterChipText, selected && styles.filterChipTextActive]}
                    >
                      {grp === "All"
                        ? t("copyAllCategories")
                        : grp === "custom"
                          ? t("foodLibraryGroupCustom")
                          : t(GROUP_LABEL_KEYS[grp])}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.targetCatRow}
              style={styles.filterScroll}
            >
              <Text style={styles.targetCatLabel}>{t("foodLibraryLogToLabel")}</Text>
              {(["auto", ...MEAL_CATEGORIES] as const).map((cat) => {
                const selected = targetCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    accessibilityRole="button"
                    onPress={() => setTargetCategory(cat)}
                    style={[styles.targetCatChip, selected && styles.targetCatChipActive]}
                  >
                    <Text
                      style={[
                        styles.targetCatChipText,
                        selected && styles.targetCatChipTextActive,
                      ]}
                    >
                      {cat === "auto" ? t("foodLibraryTargetAuto") : getCategoryLabel(cat)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

          <View style={styles.portionRow}>
            <View style={styles.portionGroup}>
              {SERVING_MULTIPLIERS.map((mult) => {
                const active = portionMode === "multiplier" && multiplier === mult;
                return (
                  <Pressable
                    key={mult}
                    accessibilityRole="button"
                    onPress={() => {
                      setPortionMode("multiplier");
                      setMultiplier(mult);
                    }}
                    style={[styles.portionChip, active && styles.portionChipActive]}
                  >
                    <Text
                      style={[
                        styles.portionChipText,
                        active && styles.portionChipTextActive,
                      ]}
                    >
                      {mult}×
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                accessibilityRole="button"
                onPress={() => setPortionMode("per100")}
                style={[styles.portionChip, portionMode === "per100" && styles.portionChipActive]}
              >
                <Text
                  style={[
                    styles.portionChipText,
                    portionMode === "per100" && styles.portionChipTextActive,
                  ]}
                >
                  100g
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPortionMode("custom")}
                style={[styles.portionChip, portionMode === "custom" && styles.portionChipActive]}
              >
                <Text
                  style={[
                    styles.portionChipText,
                    portionMode === "custom" && styles.portionChipTextActive,
                  ]}
                >
                  g
                </Text>
              </Pressable>
            </View>
            {portionMode === "custom" ? (
              <View style={styles.customGramWrap}>
                <TextInput
                  value={customGramsInput}
                  onChangeText={setCustomGramsInput}
                  keyboardType="numeric"
                  placeholder="100"
                  placeholderTextColor={colors.muted}
                  accessibilityLabel={t("foodPortionCustomLabel")}
                  style={styles.customGramInput}
                />
                <Text style={styles.customGramUnit}>g</Text>
              </View>
            ) : null}
          </View>

          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            contentContainerStyle={styles.listContent}
            initialNumToRender={16}
            ListEmptyComponent={<Text style={styles.emptyText}>{t("foodLibraryEmpty")}</Text>}
            renderItem={({ item }) => {
              const { scaled, gramsArg } = resolveScaled(item);
              const catOverride = targetCategory === "auto" ? undefined : targetCategory;
              const unitLabel = item.state === "drink" ? "ml" : "g";
              const portionText =
                portionMode === "per100"
                  ? `100 ${unitLabel}`
                  : portionMode === "custom"
                    ? `${parsedCustomGrams} ${unitLabel}`
                    : `${item.serving[language]}${multiplier !== 1 ? ` ×${multiplier}` : ""}`;
              const proteinDensity = calculateProteinDensity(scaled.proteinG, scaled.calories);
              const densityRating =
                proteinDensity !== null ? classifyProteinDensity(proteinDensity) : null;
              const stateKey = STATE_LABEL_KEYS[item.state];
              const customRecord = customFoodsById.get(item.id) ?? null;
              const isCustom = customRecord !== null;
              const giInfo = isCustom ? null : getFoodGiInfo(item.id);

              return (
                <View style={styles.rowCard}>
                  <Pressable
                    onPress={() => {
                      onSelectFood(item, multiplier, gramsArg, catOverride);
                      onClose();
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.rowMain, pressed && styles.rowMainPressed]}
                  >
                    <View style={styles.rowTop}>
                      <Text style={styles.itemName} numberOfLines={1}>
                        {item.name[language]}
                      </Text>
                      {stateKey ? (
                        <View style={styles.stateBadge}>
                          <Text style={styles.stateBadgeText}>{t(stateKey)}</Text>
                        </View>
                      ) : null}
                      <View
                        style={[
                          styles.sourceBadge,
                          isCustom && styles.sourceCustom,
                          !isCustom && item.source === "CFCT-6" && styles.sourceCfct,
                          !isCustom && item.source === "USDA" && styles.sourceUsda,
                        ]}
                      >
                        <Text
                          style={[
                            styles.sourceBadgeText,
                            isCustom && styles.sourceCustomText,
                            !isCustom && item.source === "CFCT-6" && styles.sourceCfctText,
                            !isCustom && item.source === "USDA" && styles.sourceUsdaText,
                          ]}
                        >
                          {isCustom
                            ? t("foodLibraryGroupCustom")
                            : t(SOURCE_LABEL_KEYS[item.source])}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.itemMeta} numberOfLines={1}>
                      {portionText} · {scaled.calories} {t("unitKcal")}
                    </Text>

                    <View style={styles.macroBadgeRow}>
                      <Text style={styles.itemMacros}>
                        {t("macroSummaryLine", {
                          protein: scaled.proteinG,
                          carbs: scaled.carbsG,
                          fat: scaled.fatG,
                        })}
                      </Text>
                      {giInfo ? (
                        <View
                          style={[
                            styles.giPill,
                            giInfo.level === "low" && styles.giLow,
                            giInfo.level === "medium" && styles.giMedium,
                            giInfo.level === "high" && styles.giHigh,
                          ]}
                        >
                          <Text
                            style={[
                              styles.giText,
                              giInfo.level === "low" && styles.giLowText,
                              giInfo.level === "medium" && styles.giMediumText,
                              giInfo.level === "high" && styles.giHighText,
                            ]}
                          >
                            {t(
                              giInfo.level === "low"
                                ? "foodGiLow"
                                : giInfo.level === "medium"
                                  ? "foodGiMedium"
                                  : "foodGiHigh",
                              { gi: giInfo.gi }
                            )}
                          </Text>
                        </View>
                      ) : null}
                      {proteinDensity !== null && densityRating ? (
                        <View
                          style={[
                            styles.densityPill,
                            densityRating === "high" && styles.densityHigh,
                            densityRating === "good" && styles.densityGood,
                          ]}
                        >
                          <Text
                            style={[
                              styles.densityText,
                              densityRating === "high" && styles.densityHighText,
                              densityRating === "good" && styles.densityGoodText,
                            ]}
                          >
                            {t("proteinDensityBadge", { density: proteinDensity })}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </Pressable>

                  <View style={styles.rowActions}>
                    {customRecord ? (
                      <>
                        <Pressable
                          onPress={() => {
                            setEditingCustomFood(customRecord);
                            setShowCustomModal(true);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={t("customFoodEditAria", {
                            name: item.name[language],
                          })}
                          style={styles.editBtn}
                        >
                          <Ionicons name="create-outline" size={16} color={colors.accent} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            void (async () => {
                              const ok = await confirmAction(
                                t("confirmDeleteTitle"),
                                t("confirmDeleteItemBody", { name: item.name[language] }),
                                t("deleteEntryButton"),
                                t("cancelButton")
                              );
                              if (ok) deleteCustomFood(item.id);
                            })();
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={t("customFoodDeleteAria", {
                            name: item.name[language],
                          })}
                          style={styles.deleteBtn}
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
                        </Pressable>
                      </>
                    ) : null}
                    <Pressable
                      onPress={() => {
                        onQuickAddFood(item, multiplier, gramsArg, catOverride);
                        onClose();
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={t("foodLibraryQuickAddAria", { name: scaled.name })}
                      style={({ pressed }) => [styles.addBtn, pressed && styles.addBtnPressed]}
                    >
                      <Ionicons name="add" size={22} color={colors.accent} />
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />

          <Text style={styles.sourceFooter}>{t("foodLibrarySourceFooter")}</Text>
        </View>
      </KeyboardAvoidingView>
      </Modal>
      <CustomFoodModal
        visible={showCustomModal}
        editingFood={editingCustomFood}
        onClose={() => {
          setShowCustomModal(false);
          setEditingCustomFood(null);
        }}
      />
    </>
  );
}

const createStyles = ({ colors, macroColors, waterColors }: AppTheme) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: "flex-end",
  },
  sheet: {
    height: "88%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    gap: 8,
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
    gap: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  newCustomBtn: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  newCustomBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.accent,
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
    width: 34,
    height: 34,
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
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    paddingVertical: 6,
  },
  filterScroll: {
    flexGrow: 0,
  },
  filterRow: {
    gap: 6,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 32,
    paddingHorizontal: 11,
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
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  filterChipTextActive: {
    color: colors.accent,
  },
  targetCatRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 1,
  },
  targetCatLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
    marginRight: 2,
  },
  targetCatChip: {
    minHeight: 28,
    paddingHorizontal: 9,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  targetCatChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  targetCatChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  targetCatChipTextActive: {
    color: colors.onAccent,
    fontWeight: "700",
  },
  portionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  portionGroup: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  portionChip: {
    minWidth: 40,
    minHeight: 30,
    paddingHorizontal: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  portionChipActive: {
    backgroundColor: colors.infoBg,
    borderColor: colors.infoBorder,
  },
  portionChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.muted,
  },
  portionChipTextActive: {
    color: colors.infoText,
  },
  customGramWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    backgroundColor: colors.infoBg,
    borderRadius: RADII.md,
    paddingHorizontal: 8,
    minHeight: 30,
  },
  customGramInput: {
    width: 48,
    fontSize: 12,
    fontWeight: "700",
    color: colors.infoText,
    paddingVertical: 2,
    textAlign: "right",
  },
  customGramUnit: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.infoText,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: 7,
    paddingVertical: 4,
  },
  emptyText: {
    fontSize: 14,
    color: colors.muted,
    textAlign: "center",
    paddingVertical: 28,
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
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
    backgroundColor: colors.accentSoft,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  stateBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: RADII.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stateBadgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: colors.muted,
  },
  sourceBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: RADII.sm,
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  sourceCfct: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  sourceUsda: {
    backgroundColor: colors.infoBg,
    borderColor: colors.infoBorder,
  },
  sourceCustom: {
    backgroundColor: colors.purpleBg,
    borderColor: colors.purpleBorder,
  },
  sourceBadgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: colors.warningStrongText,
  },
  sourceCfctText: {
    color: colors.accent,
  },
  sourceUsdaText: {
    color: colors.infoText,
  },
  sourceCustomText: {
    color: colors.purpleText,
  },
  giPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  giLow: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  giMedium: {
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
  },
  giHigh: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
  },
  giText: {
    fontSize: 10,
    fontWeight: "700",
  },
  giLowText: {
    color: colors.accent,
  },
  giMediumText: {
    color: colors.warningText,
  },
  giHighText: {
    color: colors.danger,
  },
  rowActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  itemMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.text,
  },
  itemMacros: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  macroBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  densityPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADII.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  densityHigh: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  densityGood: {
    backgroundColor: macroColors.protein.bg,
    borderColor: colors.infoBorder,
  },
  densityText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.muted,
  },
  densityHighText: {
    color: colors.accent,
  },
  densityGoodText: {
    color: macroColors.protein.text,
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  addBtnPressed: {
    backgroundColor: colors.accentPressedBg,
  },
  sourceFooter: {
    fontSize: 10,
    color: colors.muted,
    textAlign: "center",
    paddingTop: 2,
  },
});
