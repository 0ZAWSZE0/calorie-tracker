import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { isMinorOverage } from "../lib/calendar";
import { calculateWeeklyInsight } from "../lib/insights";
import { getWeightUnitLabel, kgToDisplayWeight } from "../lib/units";
import { AppCard } from "./AppCard";

interface WeeklyInsightCardProps {
  referenceDate: string;
}

export function WeeklyInsightCard({ referenceDate }: WeeklyInsightCardProps) {
  const { state, t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const insight = useMemo(
    () =>
      calculateWeeklyInsight(
        state.entriesByDate,
        state.goalByDate,
        state.goal,
        state.weightsByDate,
        referenceDate,
        state.plannedGoalType,
        state.exerciseByDate,
        state.eatBackExerciseCalories
      ),
    [
      state.entriesByDate,
      state.goalByDate,
      state.goal,
      state.weightsByDate,
      referenceDate,
      state.plannedGoalType,
      state.exerciseByDate,
      state.eatBackExerciseCalories,
    ]
  );

  const unitKcal = t("unitKcal");
  const weightUnit = getWeightUnitLabel(state.unitSystem, t("unitKg"));
  const displayWeightChange =
    insight.weightChangeKg === null
      ? null
      : kgToDisplayWeight(insight.weightChangeKg, state.unitSystem);

  const deltaNote =
    insight.avgGoalDelta === null
      ? "--"
      : insight.avgGoalDelta < 0
        ? t("insightVsGoalUnder", { delta: Math.abs(insight.avgGoalDelta) })
        : insight.avgGoalDelta > 0
          ? t("insightVsGoalOver", { delta: insight.avgGoalDelta })
          : t("insightVsGoalExact");

  const isWeeklyMinorOver =
    insight.weeklyBalanceKcal < 0 &&
    isMinorOverage(insight.weeklyNetKcal, insight.weeklyBudgetKcal);

  const toneColors =
    insight.tone === "positive"
      ? {
          bg: colors.accentSoft,
          border: colors.accentBorder,
          text: colors.accent,
          icon: "checkmark-circle-outline" as const,
        }
      : insight.tone === "warning"
        ? {
            bg: colors.warningBg,
            border: colors.warningBorder,
            text: colors.warningText,
            icon: "alert-circle-outline" as const,
          }
        : {
            bg: colors.infoBg,
            border: colors.infoBorder,
            text: colors.infoText,
            icon: "analytics-outline" as const,
          };

  return (
    <AppCard>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>{t("insightHeading")}</Text>
        <Text style={styles.period}>
          {t("insightPeriod", {
            start: insight.startDate.slice(5),
            end: insight.endDate.slice(5),
          })}
        </Text>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>{t("insightAvgCaloriesLabel")}</Text>
          <Text style={styles.metricValue} numberOfLines={1}>
            {insight.avgDailyCalories !== null
              ? `${insight.avgDailyCalories} ${unitKcal}`
              : "--"}
          </Text>
        </View>

        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>{t("insightWeightChangeLabel")}</Text>
          <Text style={styles.metricValue} numberOfLines={1}>
            {displayWeightChange === null
              ? "--"
              : `${displayWeightChange > 0 ? "+" : ""}${displayWeightChange.toFixed(1)} ${weightUnit}`}
          </Text>
        </View>

        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>{t("insightOnTargetLabel")}</Text>
          <Text style={styles.metricValue} numberOfLines={1}>
            {insight.loggedMealDays > 0
              ? t("insightOnTargetValue", {
                  onTarget: insight.onTargetDays,
                  logged: insight.loggedMealDays,
                })
              : "--"}
          </Text>
        </View>
      </View>

      {insight.avgGoalDelta !== null ? (
        <Text style={styles.deltaNote}>{deltaNote}</Text>
      ) : null}

      {insight.loggedMealDays > 0 ? (
        <View style={styles.budgetBox}>
          <View style={styles.budgetTopRow}>
            <Text style={styles.budgetTitle}>{t("weeklyBudgetTitle")}</Text>
            <Text
              style={[
                styles.budgetBadge,
                insight.weeklyBalanceKcal >= 0
                  ? styles.budgetUnder
                  : isWeeklyMinorOver
                    ? styles.budgetMinorOver
                    : styles.budgetOver,
              ]}
            >
              {insight.weeklyBalanceKcal >= 0
                ? t("weeklyBudgetUnder", { balance: insight.weeklyBalanceKcal })
                : t("weeklyBudgetOver", { balance: Math.abs(insight.weeklyBalanceKcal) })}
            </Text>
          </View>
          <View style={styles.budgetTrack}>
            <View
              style={[
                styles.budgetFill,
                {
                  width: `${
                    insight.weeklyBudgetKcal > 0
                      ? Math.min(
                          100,
                          Math.max(
                            0,
                            Math.round(
                              (insight.weeklyNetKcal / insight.weeklyBudgetKcal) * 100
                            )
                          )
                        )
                      : 0
                  }%`,
                  backgroundColor:
                    insight.weeklyBalanceKcal >= 0
                      ? colors.accent
                      : isWeeklyMinorOver
                        ? colors.warning
                        : colors.danger,
                },
              ]}
            />
          </View>
          <Text style={styles.budgetMeta}>
            {t("weeklyBudgetRatio", {
              net: insight.weeklyNetKcal,
              budget: insight.weeklyBudgetKcal,
              days: insight.loggedMealDays,
            })}
          </Text>
        </View>
      ) : null}

      <View
        style={[
          styles.callout,
          { backgroundColor: toneColors.bg, borderColor: toneColors.border },
        ]}
      >
        <Ionicons name={toneColors.icon} size={18} color={toneColors.text} />
        <Text style={[styles.calloutText, { color: toneColors.text }]}>
          {t(insight.messageKey)}
        </Text>
      </View>
    </AppCard>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
      marginBottom: 10,
    },
    heading: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    period: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.muted,
    },
    metricsRow: {
      flexDirection: "row",
      gap: 8,
    },
    metricTile: {
      flex: 1,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.md,
      padding: 9,
      gap: 3,
    },
    metricLabel: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.muted,
    },
    metricValue: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    deltaNote: {
      marginTop: 8,
      fontSize: 12,
      fontWeight: "600",
      color: colors.muted,
    },
    budgetBox: {
      marginTop: 10,
      padding: 10,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      gap: 6,
    },
    budgetTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 6,
    },
    budgetTitle: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.text,
    },
    budgetBadge: {
      fontSize: 11,
      fontWeight: "700",
    },
    budgetUnder: {
      color: colors.accent,
    },
    budgetMinorOver: {
      color: colors.warningText,
    },
    budgetOver: {
      color: colors.danger,
    },
    budgetTrack: {
      width: "100%",
      height: 7,
      borderRadius: RADII.pill,
      backgroundColor: colors.trackBg,
      overflow: "hidden",
    },
    budgetFill: {
      height: "100%",
      borderRadius: RADII.pill,
    },
    budgetMeta: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.muted,
    },
    callout: {
      marginTop: 10,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: RADII.md,
      borderWidth: 1,
    },
    calloutText: {
      flex: 1,
      fontSize: 13,
      fontWeight: "600",
      lineHeight: 18,
    },
  });
