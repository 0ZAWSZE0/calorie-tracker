import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import {
  getWaterDoubleStepMl,
  getWaterStepMl,
  getWaterUnitLabel,
  mlToDisplayWater,
} from "../lib/units";
import { getWaterSummary } from "../lib/water";
import { AppCard } from "./AppCard";

interface WaterTrackerCardProps {
  date: string;
  bare?: boolean;
}

export function WaterTrackerCard({ date, bare = false }: WaterTrackerCardProps) {
  const { state, adjustWater, resetWater, t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const currentMl = state.waterMlByDate[date] ?? 0;
  const summary = getWaterSummary(currentMl, state.waterGoalMl);
  const unitSystem = state.unitSystem;
  const stepMl = getWaterStepMl(unitSystem);
  const doubleStepMl = getWaterDoubleStepMl(unitSystem);
  const isImperial = unitSystem === "imperial";
  const waterUnit = getWaterUnitLabel(unitSystem);
  const displayCurrent = mlToDisplayWater(summary.currentMl, unitSystem);
  const displayGoal = mlToDisplayWater(summary.goalMl, unitSystem);

  const barColor = summary.reached ? colors.accent : theme.waterColors.primary;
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
          {displayCurrent} / {displayGoal} {waterUnit}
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
          onPress={() => adjustWater(date, -stepMl)}
          style={({ pressed }) => [
            styles.btn,
            styles.secondaryBtn,
            summary.currentMl <= 0 && styles.btnDisabled,
            pressed && summary.currentMl > 0 && styles.secondaryPressed,
          ]}
        >
          <Text style={styles.secondaryText}>
            {isImperial ? "-8 oz" : t("waterMinus250")}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => adjustWater(date, stepMl)}
          style={({ pressed }) => [
            styles.btn,
            styles.primaryBtn,
            pressed && styles.primaryPressed,
          ]}
        >
          <Text style={styles.primaryText}>
            {isImperial ? "+8 oz" : t("waterPlus250")}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => adjustWater(date, doubleStepMl)}
          style={({ pressed }) => [
            styles.btn,
            styles.primaryBtn,
            pressed && styles.primaryPressed,
          ]}
        >
          <Text style={styles.primaryText}>
            {isImperial ? "+16 oz" : t("waterPlus500")}
          </Text>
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

const createStyles = ({ colors, waterColors }: AppTheme) =>
  StyleSheet.create({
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
      color: colors.text,
    },
    ratioText: {
      fontSize: 14,
      fontWeight: "700",
    },
    progressTrack: {
      width: "100%",
      height: 10,
      borderRadius: RADII.pill,
      backgroundColor: colors.trackBg,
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
      color: colors.muted,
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
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    secondaryPressed: {
      backgroundColor: colors.pressedBg,
    },
    secondaryText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
    },
    primaryBtn: {
      borderWidth: 1,
      borderColor: waterColors.border,
      backgroundColor: waterColors.bg,
    },
    primaryPressed: {
      backgroundColor: colors.waterPressedBg,
    },
    primaryText: {
      fontSize: 13,
      fontWeight: "700",
      color: waterColors.primary,
    },
    resetBtn: {
      flex: 0,
      minWidth: 58,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    resetPressed: {
      backgroundColor: colors.pressedBg,
    },
    resetText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.muted,
    },
  });
