import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS, RADII, WATER_COLORS } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import { getWaterSummary, WATER_STEP_ML } from "../lib/water";
import { AppCard } from "./AppCard";

interface WaterTrackerCardProps {
  date: string;
  bare?: boolean;
}

export function WaterTrackerCard({ date, bare = false }: WaterTrackerCardProps) {
  const { state, adjustWater, resetWater, t } = useTracker();
  const currentMl = state.waterMlByDate[date] ?? 0;
  const summary = getWaterSummary(currentMl, state.waterGoalMl);

  const barColor = summary.reached ? COLORS.accent : WATER_COLORS.primary;
  const Wrapper = bare ? View : AppCard;

  return (
    <Wrapper>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons
            name={summary.reached ? "water" : "water-outline"}
            size={18}
            color={barColor}
          />
          {!bare ? <Text style={styles.heading}>{t("waterHeading")}</Text> : null}
        </View>
        <Text style={[styles.ratioText, { color: barColor }]}>
          {t("waterRatio", { current: summary.currentMl, goal: summary.goalMl })}
        </Text>
      </View>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${summary.percentBar}%`,
              backgroundColor: barColor,
            },
          ]}
        />
      </View>

      <Text style={styles.metaText}>
        {summary.reached
          ? t("waterGoalReached")
          : t("waterCupsProgress", {
              current: summary.cupsCurrent,
              goal: summary.cupsGoal,
              percent: summary.percentRaw,
            })}
      </Text>

      <View style={styles.btnRow}>
        <Pressable
          accessibilityRole="button"
          disabled={summary.currentMl <= 0}
          onPress={() => adjustWater(date, -WATER_STEP_ML)}
          style={({ pressed }) => [
            styles.btn,
            styles.secondaryBtn,
            summary.currentMl <= 0 && styles.btnDisabled,
            pressed && summary.currentMl > 0 && styles.secondaryPressed,
          ]}
        >
          <Text style={styles.secondaryText}>{t("waterMinus250")}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => adjustWater(date, WATER_STEP_ML)}
          style={({ pressed }) => [
            styles.btn,
            styles.primaryBtn,
            pressed && styles.primaryPressed,
          ]}
        >
          <Text style={styles.primaryText}>{t("waterPlus250")}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => adjustWater(date, WATER_STEP_ML * 2)}
          style={({ pressed }) => [
            styles.btn,
            styles.primaryBtn,
            pressed && styles.primaryPressed,
          ]}
        >
          <Text style={styles.primaryText}>{t("waterPlus500")}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={summary.currentMl <= 0}
          onPress={() => resetWater(date)}
          style={({ pressed }) => [
            styles.btn,
            styles.resetBtn,
            summary.currentMl <= 0 && styles.btnDisabled,
            pressed && summary.currentMl > 0 && styles.resetPressed,
          ]}
        >
          <Text style={styles.resetText}>{t("waterResetButton")}</Text>
        </Pressable>
      </View>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heading: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  ratioText: {
    fontSize: 14,
    fontWeight: "700",
  },
  progressTrack: {
    width: "100%",
    height: 10,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.trackBg,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: RADII.pill,
  },
  metaText: {
    marginTop: 7,
    marginBottom: 10,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  btnRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  btn: {
    flex: 1,
    minWidth: 72,
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    justifyContent: "center",
    alignItems: "center",
  },
  btnDisabled: {
    opacity: 0.4,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  secondaryPressed: {
    backgroundColor: "#E5ECE8",
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  primaryBtn: {
    borderWidth: 1,
    borderColor: WATER_COLORS.border,
    backgroundColor: WATER_COLORS.bg,
  },
  primaryPressed: {
    backgroundColor: "#E0F2FE",
  },
  primaryText: {
    fontSize: 13,
    fontWeight: "700",
    color: WATER_COLORS.primary,
  },
  resetBtn: {
    flex: 0,
    minWidth: 58,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  resetPressed: {
    backgroundColor: "#E5ECE8",
  },
  resetText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
});
