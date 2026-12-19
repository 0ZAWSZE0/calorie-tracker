import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import { calculateWeeklyInsight } from "../lib/insights";
import { AppCard } from "./AppCard";

interface WeeklyInsightCardProps {
  referenceDate: string;
}

export function WeeklyInsightCard({ referenceDate }: WeeklyInsightCardProps) {
  const { state, t } = useTracker();

  const insight = useMemo(
    () =>
      calculateWeeklyInsight(
        state.entriesByDate,
        state.goalByDate,
        state.goal,
        state.weightsByDate,
        referenceDate,
        state.plannedGoalType
      ),
    [
      state.entriesByDate,
      state.goalByDate,
      state.goal,
      state.weightsByDate,
      referenceDate,
      state.plannedGoalType,
    ]
  );

  const unitKcal = t("unitKcal");
  const unitKg = t("unitKg");

  const deltaNote =
    insight.avgGoalDelta === null
      ? "--"
      : insight.avgGoalDelta < 0
        ? t("insightVsGoalUnder", { delta: Math.abs(insight.avgGoalDelta) })
        : insight.avgGoalDelta > 0
          ? t("insightVsGoalOver", { delta: insight.avgGoalDelta })
          : t("insightVsGoalExact");

  const toneColors =
    insight.tone === "positive"
      ? { bg: COLORS.accentSoft, border: COLORS.accentBorder, text: COLORS.accent, icon: "checkmark-circle-outline" as const }
      : insight.tone === "warning"
        ? { bg: "#FFFBEB", border: "#FDE68A", text: COLORS.warning, icon: "alert-circle-outline" as const }
        : { bg: COLORS.infoBg, border: COLORS.infoBorder, text: COLORS.infoText, icon: "analytics-outline" as const };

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
            {insight.weightChangeKg === null
              ? "--"
              : `${insight.weightChangeKg > 0 ? "+" : ""}${insight.weightChangeKg.toFixed(1)} ${unitKg}`}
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

const styles = StyleSheet.create({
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
    color: COLORS.text,
  },
  period: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  metricsRow: {
    flexDirection: "row",
    gap: 8,
  },
  metricTile: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 9,
    gap: 3,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  deltaNote: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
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
