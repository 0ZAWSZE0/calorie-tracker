import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { AppCard } from "../../components/AppCard";
import { MeasurementsView } from "../../components/MeasurementsView";
import { WeeklyInsightCard } from "../../components/WeeklyInsightCard";
import { WeightTrendChart } from "../../components/WeightTrendChart";
import { COLORS, RADII } from "../../constants/theme";
import { useTracker } from "../../context/TrackerContext";
import { confirmAction } from "../../lib/confirm";
import { isValidISODate } from "../../lib/date";
import type { TranslationKey } from "../../lib/i18n";
import {
  calculateGoalProjection,
  computeObservedDailyWeightRate,
  computeTrendWeight,
  filterWeightEntriesByRange,
  getSortedWeightEntries,
  round1,
  summarizeWeightEntries,
  validateWeightEntry,
  WEIGHT_LIMITS,
} from "../../lib/weight";
import type { WeightRangeKey } from "../../types/tracker";

type WeightSubTab = "trend" | "body" | "log";

const RANGE_OPTIONS: ReadonlyArray<{ key: WeightRangeKey; labelKey: TranslationKey }> = [
  { key: "7d", labelKey: "weightRange7d" },
  { key: "30d", labelKey: "weightRange30d" },
  { key: "all", labelKey: "weightRangeAll" },
];

export default function WeightScreen() {
  const { state, todayISO, selectedDate, upsertWeight, deleteWeight, setTargetWeight, t } = useTracker();

  const [subTab, setSubTab] = useState<WeightSubTab>("trend");
  const [rangeKey, setRangeKey] = useState<WeightRangeKey>("30d");
  const [dateInput, setDateInput] = useState(() => selectedDate);
  const [weightInput, setWeightInput] = useState(() => {
    const existing = state.weightsByDate[selectedDate];
    return typeof existing === "number" ? existing.toFixed(1) : "";
  });
  const [targetInput, setTargetInput] = useState(() =>
    state.targetWeightKg !== null ? state.targetWeightKg.toFixed(1) : ""
  );
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetErrorKey, setTargetErrorKey] = useState<TranslationKey | "">("");
  const [errorKey, setErrorKey] = useState<TranslationKey | "">("");
  const [chartSelectedDate, setChartSelectedDate] = useState<string>("");

  useEffect(() => {
    setDateInput(selectedDate);
    const existing = state.weightsByDate[selectedDate];
    setWeightInput(typeof existing === "number" ? existing.toFixed(1) : "");
  }, [selectedDate, state.weightsByDate]);

  useEffect(() => {
    setTargetInput(state.targetWeightKg !== null ? state.targetWeightKg.toFixed(1) : "");
  }, [state.targetWeightKg]);

  const sortedEntries = useMemo(
    () => getSortedWeightEntries(state.weightsByDate),
    [state.weightsByDate]
  );

  const filteredEntries = useMemo(
    () => filterWeightEntriesByRange(sortedEntries, rangeKey, todayISO),
    [sortedEntries, rangeKey, todayISO]
  );

  const stats = useMemo(
    () => summarizeWeightEntries(filteredEntries),
    [filteredEntries]
  );

  const movingAverage = useMemo(
    () => computeTrendWeight(sortedEntries),
    [sortedEntries]
  );

  const observedDailyRate = useMemo(
    () => computeObservedDailyWeightRate(sortedEntries),
    [sortedEntries]
  );

  const latestOverallWeight =
    sortedEntries.length > 0 ? sortedEntries[sortedEntries.length - 1].weight : null;

  const projection = useMemo(
    () =>
      calculateGoalProjection(
        latestOverallWeight,
        state.targetWeightKg,
        state.plannedGoalType,
        todayISO,
        { observedDailyKgChange: observedDailyRate }
      ),
    [latestOverallWeight, state.targetWeightKg, state.plannedGoalType, todayISO, observedDailyRate]
  );

  const handleSaveTarget = () => {
    const parsed = targetInput.trim() === "" ? Number.NaN : Number(targetInput.trim());
    if (
      !Number.isFinite(parsed) ||
      parsed < WEIGHT_LIMITS.min ||
      parsed > WEIGHT_LIMITS.max
    ) {
      setTargetErrorKey("errorWeightRange");
      return;
    }
    setTargetErrorKey("");
    setTargetWeight(round1(parsed));
    setEditingTarget(false);
  };

  const previousDeltaByDate = useMemo(() => {
    const deltas = new Map<string, number>();
    for (let i = 1; i < sortedEntries.length; i += 1) {
      deltas.set(
        sortedEntries[i].date,
        round1(sortedEntries[i].weight - sortedEntries[i - 1].weight)
      );
    }
    return deltas;
  }, [sortedEntries]);

  const unit = t("unitKg");

  const handleSaveWeight = () => {
    const trimmedDate = dateInput.trim();
    const trimmedWeight = weightInput.trim();
    const parsedWeight = trimmedWeight === "" ? Number.NaN : Number(trimmedWeight);
    const validationError = validateWeightEntry(trimmedDate, parsedWeight);

    if (validationError) {
      setErrorKey(validationError);
      return;
    }

    setErrorKey("");
    const rounded = round1(parsedWeight);
    upsertWeight(trimmedDate, rounded);
    setWeightInput(rounded.toFixed(1));
    setChartSelectedDate(trimmedDate);

    const nextSorted = getSortedWeightEntries({
      ...state.weightsByDate,
      [trimmedDate]: rounded,
    });
    const visible = filterWeightEntriesByRange(nextSorted, rangeKey, todayISO);
    if (!visible.some((entry) => entry.date === trimmedDate)) {
      setRangeKey("all");
    }
  };

  const projectionLine =
    projection.status === "reached"
      ? t("targetWeightReached")
      : projection.status === "onTrack" &&
          projection.estimatedDays !== null &&
          projection.projectedDate
        ? t("targetWeightEta", {
            days: projection.estimatedDays,
            date: projection.projectedDate,
          })
        : projection.status === "wrongDirection"
          ? t("targetWeightWrongDirection")
          : projection.status !== "unset"
            ? t("targetWeightMaintainNote")
            : "";

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        <View style={styles.segmentBar}>
          {(
            [
              { key: "trend" as const, labelKey: "weightTabTrend" as const },
              { key: "body" as const, labelKey: "weightTabBody" as const },
              { key: "log" as const, labelKey: "weightTabLog" as const },
            ] as const
          ).map((item) => {
            const active = subTab === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                onPress={() => setSubTab(item.key)}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {t(item.labelKey)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {subTab === "trend" ? (
          <>
            <AppCard style={styles.compactCard}>
              <View style={styles.headerRow}>
                <Text style={styles.heading}>{t("weightHeading")}</Text>
                <View style={styles.rangeGroup}>
                  {RANGE_OPTIONS.map((opt) => {
                    const active = opt.key === rangeKey;
                    return (
                      <Pressable
                        key={opt.key}
                        accessibilityRole="button"
                        onPress={() => setRangeKey(opt.key)}
                        style={[styles.rangePill, active && styles.rangePillActive]}
                      >
                        <Text style={[styles.rangeText, active && styles.rangeTextActive]}>
                          {t(opt.labelKey)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.statsRow}>
                <View style={styles.statTile}>
                  <Text style={styles.statLabel}>{t("weightLatestLabel")}</Text>
                  <Text style={styles.statValue}>
                    {stats.latest !== null ? `${stats.latest.toFixed(1)} ${unit}` : "--"}
                  </Text>
                </View>
                <View style={styles.statTile}>
                  <Text style={styles.statLabel}>{t("weightChangeLabel")}</Text>
                  <Text style={styles.statValue}>
                    {stats.change === null
                      ? "--"
                      : `${stats.change > 0 ? "+" : ""}${stats.change.toFixed(1)} ${unit}`}
                  </Text>
                </View>
                <View style={styles.statTile}>
                  <Text style={styles.statLabel}>{t("weightAverageLabel")}</Text>
                  <Text style={styles.statValue}>
                    {stats.average !== null ? `${stats.average.toFixed(1)} ${unit}` : "--"}
                  </Text>
                </View>
              </View>

              {filteredEntries.length === 0 ? (
                <Text style={styles.emptyText}>{t("weightChartEmpty")}</Text>
              ) : (
                <>
                  <WeightTrendChart
                    entries={filteredEntries}
                    movingAverage={movingAverage}
                    targetWeightKg={state.targetWeightKg}
                    unit={unit}
                    selectedDate={chartSelectedDate}
                    onSelectPoint={(pt) => {
                      setChartSelectedDate(pt.date);
                      setDateInput(pt.date);
                      setWeightInput(pt.weight.toFixed(1));
                      setErrorKey("");
                      setSubTab("log");
                    }}
                  />
                  <Text style={styles.chartHint}>
                    {filteredEntries.length === 1
                      ? t("weightChartSingleHint")
                      : t("weightChartTip")}
                  </Text>
                </>
              )}
            </AppCard>

            <AppCard style={styles.compactCard}>
              <View style={styles.targetSummaryRow}>
                <View style={styles.targetSummaryTextCol}>
                  <Text style={styles.targetSummaryLabel}>{t("targetWeightHeading")}</Text>
                  <Text style={styles.targetSummaryValue}>
                    {state.targetWeightKg !== null
                      ? `${state.targetWeightKg.toFixed(1)} ${unit}`
                      : t("targetWeightUnset")}
                    {projection.status !== "unset" && projection.status !== "reached"
                      ? ` · ${t("targetWeightRemaining", {
                          remaining: Math.abs(projection.remainingKg ?? 0).toFixed(1),
                        })}`
                      : ""}
                  </Text>
                  {projectionLine ? (
                    <Text style={styles.projectionMeta}>{projectionLine}</Text>
                  ) : null}
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setTargetErrorKey("");
                    setEditingTarget((prev) => !prev);
                  }}
                  style={({ pressed }) => [styles.editPillBtn, pressed && styles.editPillPressed]}
                >
                  <Text style={styles.editPillText}>
                    {t(editingTarget ? "planHideProfileButton" : "targetWeightEditButton")}
                  </Text>
                </Pressable>
              </View>

              {editingTarget ? (
                <View style={styles.targetEditWrap}>
                  <View style={styles.targetRow}>
                    <TextInput
                      value={targetInput}
                      onChangeText={(val) => {
                        setTargetInput(val);
                        if (targetErrorKey) setTargetErrorKey("");
                      }}
                      keyboardType="decimal-pad"
                      placeholder={t("targetWeightPlaceholder")}
                      placeholderTextColor={COLORS.muted}
                      style={[styles.input, styles.flex1]}
                    />
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleSaveTarget}
                      style={({ pressed }) => [
                        styles.targetSaveBtn,
                        pressed && styles.targetSavePressed,
                      ]}
                    >
                      <Text style={styles.targetSaveText}>{t("targetWeightSaveButton")}</Text>
                    </Pressable>
                    {state.targetWeightKg !== null ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setTargetErrorKey("");
                          setTargetWeight(null);
                          setEditingTarget(false);
                        }}
                        style={({ pressed }) => [
                          styles.targetClearBtn,
                          pressed && styles.targetClearPressed,
                        ]}
                      >
                        <Text style={styles.targetClearText}>{t("targetWeightClearButton")}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  {targetErrorKey ? (
                    <Text style={styles.errorText}>{t(targetErrorKey)}</Text>
                  ) : null}
                </View>
              ) : null}
            </AppCard>

            <WeeklyInsightCard referenceDate={todayISO} />
          </>
        ) : subTab === "body" ? (
          <MeasurementsView />
        ) : (
          <>
            <AppCard style={styles.compactCard}>
              <Text style={styles.headingMargin}>{t("saveWeightButton")}</Text>
              <View style={styles.formRow}>
                <View style={[styles.field, styles.flex1]}>
                  <Text style={styles.label}>{t("weightDateLabel")}</Text>
                  <TextInput
                    value={dateInput}
                    onChangeText={(val) => {
                      setDateInput(val);
                      if (errorKey) setErrorKey("");
                      if (isValidISODate(val.trim())) {
                        const saved = state.weightsByDate[val.trim()];
                        if (typeof saved === "number") {
                          setWeightInput(saved.toFixed(1));
                        }
                      }
                    }}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={COLORS.muted}
                    autoCapitalize="none"
                    style={styles.input}
                  />
                </View>

                <View style={[styles.field, styles.flex1]}>
                  <Text style={styles.label}>{t("weightInputLabel")}</Text>
                  <TextInput
                    value={weightInput}
                    onChangeText={(val) => {
                      setWeightInput(val);
                      if (errorKey) setErrorKey("");
                    }}
                    keyboardType="decimal-pad"
                    placeholder={t("weightLogPlaceholder")}
                    placeholderTextColor={COLORS.muted}
                    style={styles.input}
                  />
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={handleSaveWeight}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
              >
                <Text style={styles.primaryBtnText}>{t("saveWeightButton")}</Text>
              </Pressable>

              {errorKey ? <Text style={styles.errorText}>{t(errorKey)}</Text> : null}
            </AppCard>

            <AppCard style={styles.compactCard}>
              <View style={styles.headerRow}>
                <Text style={styles.heading}>{t("weightHistoryHeading")}</Text>
                <View style={styles.rangeGroup}>
                  {RANGE_OPTIONS.map((opt) => {
                    const active = opt.key === rangeKey;
                    return (
                      <Pressable
                        key={opt.key}
                        accessibilityRole="button"
                        onPress={() => setRangeKey(opt.key)}
                        style={[styles.rangePill, active && styles.rangePillActive]}
                      >
                        <Text style={[styles.rangeText, active && styles.rangeTextActive]}>
                          {t(opt.labelKey)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {filteredEntries.length === 0 ? (
                <Text style={styles.emptyText}>{t("weightChartEmpty")}</Text>
              ) : (
                <View style={styles.historyList}>
                  {[...filteredEntries].reverse().map((entry) => {
                    const delta = previousDeltaByDate.get(entry.date);
                    return (
                      <View key={entry.date} style={styles.historyRow}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setDateInput(entry.date);
                            setWeightInput(entry.weight.toFixed(1));
                            setChartSelectedDate(entry.date);
                            setErrorKey("");
                          }}
                          style={styles.historyMainBtn}
                        >
                          <View style={styles.historyLeft}>
                            <Text style={styles.historyDate}>{entry.date}</Text>
                            {typeof delta === "number" ? (
                              <Text style={styles.historyDelta}>
                                ({delta > 0 ? "+" : ""}
                                {delta.toFixed(1)} {unit})
                              </Text>
                            ) : null}
                          </View>
                          <Text style={styles.historyWeight}>
                            {entry.weight.toFixed(1)} {unit}
                          </Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            void (async () => {
                              const ok = await confirmAction(
                                t("confirmDeleteTitle"),
                                t("confirmDeleteItemBody", { name: `${entry.date} (${entry.weight.toFixed(1)} ${unit})` }),
                                t("deleteEntryButton"),
                                t("cancelButton")
                              );
                              if (ok) deleteWeight(entry.date);
                            })();
                          }}
                          accessibilityLabel={t("deleteWeightAria", { date: entry.date })}
                          style={styles.deleteBtn}
                        >
                          <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}
            </AppCard>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 12,
    paddingBottom: 24,
  },
  inner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: 10,
  },
  segmentBar: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 34,
    borderRadius: RADII.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  segmentBtnActive: {
    backgroundColor: COLORS.accent,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.muted,
  },
  segmentTextActive: {
    color: "#FFFFFF",
  },
  compactCard: {
    paddingVertical: 11,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  heading: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  headingMargin: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 10,
  },
  rangeGroup: {
    flexDirection: "row",
    gap: 6,
  },
  rangePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  rangePillActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  rangeText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  rangeTextActive: {
    color: COLORS.accent,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  statTile: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingVertical: 7,
    paddingHorizontal: 9,
    gap: 2,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.muted,
  },
  statValue: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.muted,
  },
  chartHint: {
    marginTop: 6,
    fontSize: 11,
    color: COLORS.muted,
  },
  targetSummaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  targetSummaryTextCol: {
    flex: 1,
    gap: 2,
  },
  targetSummaryLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  targetSummaryValue: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  projectionMeta: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.warning,
  },
  editPillBtn: {
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  editPillPressed: {
    backgroundColor: "#D5EDE0",
  },
  editPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.accent,
  },
  targetEditWrap: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  targetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  targetSaveBtn: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  targetSavePressed: {
    backgroundColor: "#D5EDE0",
  },
  targetSaveText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.accent,
  },
  targetClearBtn: {
    minHeight: 42,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  targetClearPressed: {
    backgroundColor: "#E5ECE8",
  },
  targetClearText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  formRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  field: {
    gap: 4,
  },
  flex1: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  primaryBtn: {
    minHeight: 42,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryBtnPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  errorText: {
    marginTop: 6,
    fontSize: 12,
    color: COLORS.danger,
  },
  historyList: {
    gap: 6,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 10,
    paddingRight: 7,
    paddingVertical: 7,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  historyMainBtn: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  historyLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  historyDate: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  historyDelta: {
    fontSize: 12,
    color: COLORS.muted,
  },
  historyWeight: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
});
