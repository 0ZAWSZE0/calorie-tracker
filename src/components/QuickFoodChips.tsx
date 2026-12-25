import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import type { QuickFoodSuggestion } from "../types/tracker";

interface QuickFoodChipsProps {
  suggestions: QuickFoodSuggestion[];
  onQuickAdd: (item: QuickFoodSuggestion) => void;
}

export function QuickFoodChips({ suggestions, onQuickAdd }: QuickFoodChipsProps) {
  const { getCategoryLabel, t } = useTracker();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>{t("quickAddHeading")}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {suggestions.map((item) => {
          const catColor = theme.categoryColors[item.category];
          return (
            <Pressable
              key={item.key}
              onPress={() => onQuickAdd(item)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.chip,
                item.isFavorite && styles.favoriteChip,
                pressed && styles.chipPressed,
              ]}
            >
              {item.isFavorite ? <Text style={styles.star}>★</Text> : null}
              <Text style={styles.name} numberOfLines={1}>
                {item.name}
              </Text>
              <View style={[styles.catBadge, { backgroundColor: catColor.bg }]}>
                <Text style={[styles.catText, { color: catColor.text }]}>
                  {getCategoryLabel(item.category)}
                </Text>
              </View>
              <Text style={styles.kcal}>
                +{item.calories} {t("unitKcal")}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    container: {
      marginTop: 2,
      paddingBottom: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 6,
    },
    heading: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.muted,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    row: {
      gap: 8,
      paddingRight: 4,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: 36,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    favoriteChip: {
      backgroundColor: colors.favoriteChipBg,
      borderColor: colors.favoriteChipBorder,
    },
    chipPressed: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accentBorder,
    },
    star: {
      fontSize: 13,
      color: colors.starActive,
    },
    name: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
      maxWidth: 135,
    },
    catBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: RADII.pill,
    },
    catText: {
      fontSize: 10,
      fontWeight: "700",
    },
    kcal: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.accent,
    },
  });
