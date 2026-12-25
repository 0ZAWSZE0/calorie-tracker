import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import { estimateAdaptiveTdee } from "../lib/adaptiveTdee";
import { getLatestWeightKg } from "../lib/weight";
import { AppCard } from "./AppCard";

interface AdaptiveTdeeCardProps {
  staticTdee: number | null;
}

export function AdaptiveTdeeCard({ staticTdee }: AdaptiveTdeeCardProps) {
  const { state, todayISO, applyAdaptiveGoal, t } = useTracker();
  const [appliedKcal, setAppliedKcal] = useState<number | null>(null);

  const currentWeightKg = useMemo(
    () => getLatestWeightKg(state.weightsByDate)?.weight ?? state.profile?.weightKg ?? null,
    [state.weightsByDate, state.profile?.weightKg]
  );

  const result = useMemo(
    () =>
      estimateAdaptiveTdee({
        entriesByDate: state.entriesByDate,
        weightsByDate: state.weightsByDate,
        referenceDate: todayISO,
        staticTdee,
        goalType: state.plannedGoalType,
        sex: state.profile?.sex ?? "male",
        targetWeightKg: state.targetWeightKg,
        currentWeightKg,
      }),
    [
      state.entriesByDate,
      state.weightsByDate,
      todayISO,
      staticTdee,
      state.plannedGoalType,
      state.profile?.sex,
      state.targetWeightKg,
      currentWeightKg,
    ]
  );

  const confidenceKey =
    result.confidence === "high"
      ? "adaptiveConfidenceHigh"
      : result.confidence === "medium"
        ? "adaptiveConfidenceMedium"
        : "adaptiveConfidenceLow";

  const confidenceStyle =
    result.confidence === "high"
      ? { bg: COLORS.accentSoft, border: COLORS.accentBorder, text: COLORS.accent }
      : result.confidence === "medium"
        ? { bg: COLORS.infoBg, border: COLORS.infoBorder, text: COLORS.infoText }
        : { bg: "#FFFBEB", border: "#FDE68A", text: COLORS.warning };

  const unitKcal = t("unitKcal");

  return (
    <AppCard>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="pulse-outline" size={18} color={COLORS.infoText} />
          <Text style={styles.heading}>{t("adaptiveHeading")}</Text>
        </View>
        {result.status === "ready" ? (
          <View
            style={[
              styles.confBadge,
              { backgroundColor: confidenceStyle.bg, borderColor: confidenceStyle.border },
            ]}
          >
            <Text style={[styles.confText, { color: confidenceStyle.text }]}>
              {t(confidenceKey)}
            </Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.intro}>{t("adaptiveSubtitle")}</Text>

      {result.status === "insufficient" ? (
        <Text style={styles.insufficientText}>
          {t("adaptiveInsufficient", {
            days: result.loggedDays,
            span: result.weightSpanDays,
          })}
        </Text>
      ) : (
        <>
          <View style={styles.metricsRow}>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>{t("adaptiveStaticLabel")}</Text>
              <Text style={styles.metricValue}>
                {result.staticTdee !== null ? `${result.staticTdee} ${unitKcal}` : "--"}
              </Text>
            </View>
            <View style={[styles.metricTile, styles.metricHighlight]}>
              <Text style={styles.metricLabel}>{t("adaptiveEstimatedLabel")}</Text>
              <Text style={[styles.metricValue, styles.highlightText]}>
                {result.adaptiveTdee} {unitKcal}
              </Text>
            </View>
            <View style={styles.metricTile}>
              <Text style={styles.metricLabel}>{t("adaptiveSuggestedLabel")}</Text>
              <Text style={styles.metricValue}>
                {result.suggestedGoalKcal} {unitKcal}
              </Text>
            </View>
          </View>

          <Text style={styles.trendMeta}>
            {t("adaptiveTrendMeta", {
              span: result.weightSpanDays,
              delta:
                (result.trendWeightDeltaKg ?? 0) > 0
                  ? `+${(result.trendWeightDeltaKg ?? 0).toFixed(1)}`
                  : (result.trendWeightDeltaKg ?? 0).toFixed(1),
              avg: result.avgIntakeKcal ?? 0,
            })}
          </Text>

          {result.suggestedGoalKcal !== null ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const target = result.suggestedGoalKcal;
                if (target === null) return;
                applyAdaptiveGoal(target);
                setAppliedKcal(target);
              }}
              style={({ pressed }) => [styles.applyBtn, pressed && styles.applyBtnPressed]}
            >
              <Text style={styles.applyBtnText}>
                {t("adaptiveApplyButton", { calories: result.suggestedGoalKcal })}
              </Text>
            </Pressable>
          ) : null}

          {appliedKcal !== null ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>
                {t("adaptiveAppliedStatus", { calories: appliedKcal })}
              </Text>
            </View>
          ) : null}
        </>
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 6,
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
  confBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  confText: {
    fontSize: 11,
    fontWeight: "700",
  },
  intro: {
    fontSize: 13,
    color: COLORS.muted,
    marginBottom: 10,
  },
  insufficientText: {
    fontSize: 13,
    color: COLORS.muted,
    fontWeight: "500",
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
  metricHighlight: {
    backgroundColor: COLORS.infoBg,
    borderColor: COLORS.infoBorder,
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
  highlightText: {
    color: COLORS.infoText,
  },
  trendMeta: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  applyBtn: {
    marginTop: 10,
    minHeight: 42,
    borderRadius: RADII.md,
    backgroundColor: COLORS.infoText,
    justifyContent: "center",
    alignItems: "center",
  },
  applyBtnPressed: {
    opacity: 0.88,
  },
  applyBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  toast: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.accentSoft,
  },
  toastText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.accent,
  },
});
