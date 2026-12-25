import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { confirmAction } from "../lib/confirm";
import {
  calculateFastingProgress,
  FASTING_PROTOCOLS,
  formatDurationHM,
} from "../lib/fasting";
import { AppCard } from "./AppCard";

const START_ADJUST_DELTAS: ReadonlyArray<{ label: string; minutes: number }> = [
  { label: "-2h", minutes: -120 },
  { label: "-1h", minutes: -60 },
  { label: "-30m", minutes: -30 },
  { label: "-15m", minutes: -15 },
  { label: "+15m", minutes: 15 },
];

function formatClock(isoStr: string | null): string {
  if (!isoStr) return "--:--";
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return "--:--";
  const hh = String(dt.getHours()).padStart(2, "0");
  const mm = String(dt.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function formatShortDate(isoStr: string): string {
  return isoStr.slice(5, 10);
}

interface FastingCardProps {
  bare?: boolean;
}

export function FastingCard({ bare = false }: FastingCardProps = {}) {
  const {
    state,
    setFastingProtocol,
    startFast,
    adjustFastStart,
    discardFast,
    endFast,
    t,
  } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isActive = Boolean(state.fastingState.startedAt);

  useEffect(() => {
    if (!isActive) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(id);
  }, [isActive]);

  const progress = useMemo(
    () => calculateFastingProgress(state.fastingState, nowMs),
    [state.fastingState, nowMs]
  );

  const recentHistory = useMemo(
    () => (Array.isArray(state.fastingState.history) ? state.fastingState.history.slice(0, 5) : []),
    [state.fastingState.history]
  );

  const barColor = progress.reached ? colors.accent : colors.purpleText;
  const Wrapper = bare ? View : AppCard;

  const handleDiscard = () => {
    if (progress.elapsedMs < 15 * 60000) {
      discardFast();
      return;
    }
    void (async () => {
      const ok = await confirmAction(
        t("fastingDiscardConfirmTitle"),
        t("fastingDiscardConfirmBody"),
        t("fastingDiscardButton"),
        t("cancelButton")
      );
      if (ok) discardFast();
    })();
  };

  return (
    <Wrapper>
      {!bare || state.fastingState.completedCount > 0 ? (
        <View style={styles.headerRow}>
          {!bare ? (
            <View style={styles.titleRow}>
              <Ionicons name="timer-outline" size={18} color={barColor} />
              <Text style={styles.heading}>{t("fastingHeading")}</Text>
            </View>
          ) : (
            <View />
          )}
          {state.fastingState.completedCount > 0 ? (
            <View style={styles.countBadge}>
              <Text style={styles.countText}>
                {t("fastingCompletedBadge", { count: state.fastingState.completedCount })}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.protocolRow}>
        {FASTING_PROTOCOLS.map((proto) => {
          const active = proto === state.fastingState.protocol;
          return (
            <Pressable
              key={proto}
              accessibilityRole="button"
              onPress={() => setFastingProtocol(proto)}
              style={[styles.protoChip, active && styles.protoChipActive]}
            >
              <Text style={[styles.protoText, active && styles.protoTextActive]}>
                {proto}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${progress.percentBar}%`,
              backgroundColor: barColor,
            },
          ]}
        />
      </View>

      {progress.isActive ? (
        <View style={styles.timerRow}>
          <View style={styles.timerTile}>
            <Text style={styles.timerLabel}>{t("fastingElapsedLabel")}</Text>
            <Text style={[styles.timerValue, { color: barColor }]}>
              {formatDurationHM(progress.elapsedMs)}
            </Text>
          </View>
          <View style={styles.timerTile}>
            <Text style={styles.timerLabel}>{t("fastingRemainingLabel")}</Text>
            <Text style={styles.timerValue}>
              {formatDurationHM(progress.remainingMs)}
            </Text>
          </View>
        </View>
      ) : (
        <Text style={styles.hintText}>{t("fastingReadyHint")}</Text>
      )}

      {progress.isActive ? (
        <>
          <Text style={styles.metaText}>
            {t("fastingStartedAt", { time: formatClock(state.fastingState.startedAt) })} ·{" "}
            {progress.reached
              ? t("fastingGoalReached")
              : `${t("fastingEndsAt", { time: formatClock(progress.endsAtISO) })} · ${progress.percentRaw}%`}
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.adjustRow}
          >
            <Text style={styles.adjustLabel}>{t("fastingAdjustStartLabel")}</Text>
            {START_ADJUST_DELTAS.map((opt) => (
              <Pressable
                key={opt.label}
                accessibilityRole="button"
                onPress={() => {
                  adjustFastStart(opt.minutes);
                  setNowMs(Date.now());
                }}
                style={({ pressed }) => [styles.adjustChip, pressed && styles.adjustPressed]}
              >
                <Text style={styles.adjustChipText}>{opt.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : null}

      {progress.isActive ? (
        <View style={styles.actionRow}>
          <Pressable
            accessibilityRole="button"
            onPress={handleDiscard}
            style={({ pressed }) => [
              styles.discardBtn,
              pressed && styles.discardPressed,
            ]}
          >
            <Text style={styles.discardText}>{t("fastingDiscardButton")}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={endFast}
            style={({ pressed }) => [
              styles.actionBtn,
              styles.flex1,
              styles.endBtn,
              pressed && styles.endPressed,
            ]}
          >
            <Text style={[styles.actionText, styles.endText]}>
              {t("fastingEndButton")}
            </Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={startFast}
          style={({ pressed }) => [
            styles.actionBtn,
            styles.startBtn,
            pressed && styles.startPressed,
          ]}
        >
          <Text style={[styles.actionText, styles.startText]}>
            {t("fastingStartButton")}
          </Text>
        </Pressable>
      )}

      {recentHistory.length > 0 ? (
        <View style={styles.historyWrap}>
          <Text style={styles.historyHeading}>{t("fastingHistoryHeading")}</Text>
          {recentHistory.map((item) => (
            <View key={item.id} style={styles.historyRow}>
              <View style={styles.historyLeft}>
                <Text style={styles.historyDate}>{formatShortDate(item.endedAt)}</Text>
                <View style={styles.historyProtoPill}>
                  <Text style={styles.historyProtoText}>{item.protocol}</Text>
                </View>
              </View>
              <View style={styles.historyRight}>
                <Text style={styles.historyDur}>
                  {formatDurationHM(item.durationMin * 60000)}
                </Text>
                <Ionicons
                  name={item.reached ? "checkmark-circle" : "ellipse-outline"}
                  size={15}
                  color={item.reached ? colors.accent : colors.muted}
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </Wrapper>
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
    countBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
      backgroundColor: colors.purpleBg,
      borderWidth: 1,
      borderColor: colors.purpleBorder,
    },
    countText: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.purpleText,
    },
    protocolRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 10,
    },
    protoChip: {
      flex: 1,
      minHeight: 34,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    protoChipActive: {
      backgroundColor: colors.purpleBg,
      borderColor: colors.purpleBorder,
    },
    protoText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.muted,
    },
    protoTextActive: {
      color: colors.purpleText,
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
    timerRow: {
      flexDirection: "row",
      gap: 8,
      marginTop: 10,
    },
    timerTile: {
      flex: 1,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.md,
      padding: 9,
      gap: 2,
      alignItems: "center",
    },
    timerLabel: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.muted,
    },
    timerValue: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.text,
    },
    hintText: {
      marginTop: 8,
      fontSize: 12,
      color: colors.muted,
    },
    metaText: {
      marginTop: 6,
      fontSize: 12,
      fontWeight: "600",
      color: colors.muted,
    },
    adjustRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 8,
    },
    adjustLabel: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.muted,
    },
    adjustChip: {
      minHeight: 28,
      paddingHorizontal: 9,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    adjustPressed: {
      backgroundColor: colors.pressedBg,
    },
    adjustChipText: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.text,
    },
    actionRow: {
      flexDirection: "row",
      gap: 8,
      marginTop: 10,
    },
    flex1: {
      flex: 1,
      marginTop: 0,
    },
    actionBtn: {
      marginTop: 10,
      minHeight: 40,
      borderRadius: RADII.md,
      justifyContent: "center",
      alignItems: "center",
    },
    discardBtn: {
      minHeight: 40,
      paddingHorizontal: 14,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    discardPressed: {
      backgroundColor: colors.pressedBg,
    },
    discardText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.muted,
    },
    startBtn: {
      backgroundColor: colors.purpleBg,
      borderWidth: 1,
      borderColor: colors.purpleBorder,
    },
    startPressed: {
      backgroundColor: colors.purplePressedBg,
    },
    endBtn: {
      backgroundColor: colors.dangerBg,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
    },
    endPressed: {
      backgroundColor: colors.dangerPressedBg,
    },
    actionText: {
      fontSize: 14,
      fontWeight: "700",
    },
    startText: {
      color: colors.purpleText,
    },
    endText: {
      color: colors.danger,
    },
    historyWrap: {
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: 6,
    },
    historyHeading: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.muted,
    },
    historyRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 5,
      paddingHorizontal: 9,
      borderRadius: RADII.sm,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
    },
    historyLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    historyDate: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.text,
    },
    historyProtoPill: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: RADII.pill,
      backgroundColor: colors.purpleBg,
      borderWidth: 1,
      borderColor: colors.purpleBorder,
    },
    historyProtoText: {
      fontSize: 10,
      fontWeight: "700",
      color: colors.purpleText,
    },
    historyRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    historyDur: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.text,
    },
  });
