import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import {
  calculateFastingProgress,
  FASTING_PROTOCOLS,
  formatDurationHM,
} from "../lib/fasting";
import { AppCard } from "./AppCard";

function formatClock(isoStr: string | null): string {
  if (!isoStr) return "--:--";
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return "--:--";
  const hh = String(dt.getHours()).padStart(2, "0");
  const mm = String(dt.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

interface FastingCardProps {
  bare?: boolean;
}

export function FastingCard({ bare = false }: FastingCardProps = {}) {
  const { state, setFastingProtocol, startFast, endFast, t } = useTracker();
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

  const barColor = progress.reached ? COLORS.accent : "#7C3AED";
  const Wrapper = bare ? View : AppCard;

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
        <Text style={styles.metaText}>
          {progress.reached
            ? t("fastingGoalReached")
            : `${t("fastingEndsAt", { time: formatClock(progress.endsAtISO) })} · ${progress.percentRaw}%`}
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={progress.isActive ? endFast : startFast}
        style={({ pressed }) => [
          styles.actionBtn,
          progress.isActive ? styles.endBtn : styles.startBtn,
          pressed && (progress.isActive ? styles.endPressed : styles.startPressed),
        ]}
      >
        <Text
          style={[
            styles.actionText,
            progress.isActive ? styles.endText : styles.startText,
          ]}
        >
          {t(progress.isActive ? "fastingEndButton" : "fastingStartButton")}
        </Text>
      </Pressable>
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
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  countText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6D28D9",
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
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  protoChipActive: {
    backgroundColor: "#F5F3FF",
    borderColor: "#C4B5FD",
  },
  protoText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.muted,
  },
  protoTextActive: {
    color: "#6D28D9",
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
  timerRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  timerTile: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 9,
    gap: 2,
    alignItems: "center",
  },
  timerLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  timerValue: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
  },
  hintText: {
    marginTop: 8,
    fontSize: 12,
    color: COLORS.muted,
  },
  metaText: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  actionBtn: {
    marginTop: 10,
    minHeight: 40,
    borderRadius: RADII.md,
    justifyContent: "center",
    alignItems: "center",
  },
  startBtn: {
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#C4B5FD",
  },
  startPressed: {
    backgroundColor: "#EDE9FE",
  },
  endBtn: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
  },
  endPressed: {
    backgroundColor: "#F9DFDC",
  },
  actionText: {
    fontSize: 14,
    fontWeight: "700",
  },
  startText: {
    color: "#6D28D9",
  },
  endText: {
    color: COLORS.danger,
  },
});
