import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { estimateAdaptiveTdee } from "../lib/adaptiveTdee";
import { getWeightUnitLabel, kgToDisplayWeight } from "../lib/units";
import { getLatestWeightKg } from "../lib/weight";
import { AppCard } from "./AppCard";

interface AdaptiveTdeeCardProps {
  staticTdee: number | null;
}

export function AdaptiveTdeeCard({ staticTdee }: AdaptiveTdeeCardProps) {
  const { state, todayISO, applyAdaptiveGoal, t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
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
      ? { bg: colors.accentSoft, border: colors.accentBorder, text: colors.accent }
      : result.confidence === "medium"
        ? { bg: colors.infoBg, border: colors.infoBorder, text: colors.infoText }
        : { bg: colors.warningBg, border: colors.warningBorder, text: colors.warningText };

  const unitKcal = t("unitKcal");
  const weightUnit = getWeightUnitLabel(state.unitSystem, t("unitKg"));
  const displayDelta = kgToDisplayWeight(result.trendWeightDeltaKg ?? 0, state.unitSystem);
  const mealPct = Math.min(100, Math.round((Math.min(7, result.loggedDays) / 7) * 100));
  const weightPct = Math.min(100, Math.round((Math.min(7, result.weightSpanDays) / 7) * 100));

  return (
    <AppCard>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="pulse-outline" size={18} color={colors.infoText} />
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
        <View style={styles.progressWrap}>
          <Text style={styles.insufficientText}>
            {t("adaptiveInsufficient", {
              days: result.loggedDays,
              span: result.weightSpanDays,
            })}
          </Text>
          <View style={styles.progressItem}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>{t("adaptiveProgressMeals")}</Text>
              <Text style={styles.progressVal}>{Math.min(7, result.loggedDays)}/7</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${mealPct}%` }]} />
            </View>
          </View>
          <View style={styles.progressItem}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>{t("adaptiveProgressWeightSpan")}</Text>
              <Text style={styles.progressVal}>{Math.min(7, result.weightSpanDays)}/7</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${weightPct}%` }]} />
            </View>
          </View>
        </View>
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
            {t("adaptiveTrendMetaUnit", {
              span: result.weightSpanDays,
              delta: displayDelta > 0 ? `+${displayDelta.toFixed(1)}` : displayDelta.toFixed(1),
              unit: weightUnit,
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

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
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
      color: colors.text,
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
      color: colors.muted,
      marginBottom: 10,
    },
    progressWrap: {
      gap: 8,
    },
    insufficientText: {
      fontSize: 13,
      color: colors.muted,
      fontWeight: "500",
    },
    progressItem: {
      gap: 4,
    },
    progressLabelRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    progressLabel: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.muted,
    },
    progressVal: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.text,
    },
    progressTrack: {
      width: "100%",
      height: 7,
      borderRadius: RADII.pill,
      backgroundColor: colors.trackBg,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      borderRadius: RADII.pill,
      backgroundColor: colors.infoText,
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
    metricHighlight: {
      backgroundColor: colors.infoBg,
      borderColor: colors.infoBorder,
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
    highlightText: {
      color: colors.infoText,
    },
    trendMeta: {
      marginTop: 8,
      fontSize: 12,
      fontWeight: "600",
      color: colors.muted,
    },
    applyBtn: {
      marginTop: 10,
      minHeight: 42,
      borderRadius: RADII.md,
      backgroundColor: colors.infoText,
      justifyContent: "center",
      alignItems: "center",
    },
    applyBtnPressed: {
      opacity: 0.88,
    },
    applyBtnText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.onAccent,
    },
    toast: {
      marginTop: 8,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: RADII.sm,
      backgroundColor: colors.accentSoft,
    },
    toastText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.accent,
    },
  });
