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
import { DatePickerModal } from "../../components/DatePickerModal";
import { MeasurementsView } from "../../components/MeasurementsView";
import { SheetModal } from "../../components/SheetModal";
import { WeeklyInsightCard } from "../../components/WeeklyInsightCard";
import { WeightTrendChart } from "../../components/WeightTrendChart";
import { RADII, type AppTheme } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { useTracker } from "../../context/TrackerContext";
import { confirmAction } from "../../lib/confirm";
import type { TranslationKey } from "../../lib/i18n";
import {
  displayWeightToKg,
  getWeightUnitLabel,
  kgToDisplayWeight,
} from "../../lib/units";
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
  const { state, todayISO, selectedDate, upsertWeight, deleteWeight, setTargetWeight, t } =
    useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const unitSystem = state.unitSystem;
  const isImperial = unitSystem === "imperial";
  const unit = getWeightUnitLabel(unitSystem, t("unitKg"));

  const [subTab, setSubTab] = useState<WeightSubTab>("trend");
  const [rangeKey, setRangeKey] = useState<WeightRangeKey>("30d");
  const [dateInput, setDateInput] = useState(() => selectedDate);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [weightInput, setWeightInput] = useState(() => {
    const existing = state.weightsByDate[selectedDate];
    return typeof existing === "number"
      ? kgToDisplayWeight(existing, unitSystem).toFixed(1)
      : "";
  });
  const [targetInput, setTargetInput] = useState(() =>
    state.targetWeightKg !== null
      ? kgToDisplayWeight(state.targetWeightKg, unitSystem).toFixed(1)
      : ""
  );
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetErrorKey, setTargetErrorKey] = useState<TranslationKey | "">("");
  const [errorKey, setErrorKey] = useState<TranslationKey | "">("");
  const [chartSelectedDate, setChartSelectedDate] = useState<string>("");

  useEffect(() => {
    setDateInput(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    const existing = state.weightsByDate[dateInput];
    setWeightInput(
      typeof existing === "number"
        ? kgToDisplayWeight(existing, unitSystem).toFixed(1)
        : ""
    );
  }, [dateInput, state.weightsByDate, unitSystem]);

  useEffect(() => {
    setTargetInput(
      state.targetWeightKg !== null
        ? kgToDisplayWeight(state.targetWeightKg, unitSystem).toFixed(1)
        : ""
    );
  }, [state.targetWeightKg, unitSystem]);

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

  const displayFilteredEntries = useMemo(
    () =>
      isImperial
        ? filteredEntries.map((e) => ({
            date: e.date,
            weight: kgToDisplayWeight(e.weight, "imperial"),
          }))
        : filteredEntries,
    [filteredEntries, isImperial]
  );

  const displayMovingAverage = useMemo(
    () =>
      isImperial
        ? movingAverage.map((e) => ({
            date: e.date,
            weight: kgToDisplayWeight(e.weight, "imperial"),
          }))
        : movingAverage,
    [movingAverage, isImperial]
  );

  const displayTargetWeight =
    state.targetWeightKg !== null
      ? kgToDisplayWeight(state.targetWeightKg, unitSystem)
      : null;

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

  const displayLatest =
    stats.latest !== null ? kgToDisplayWeight(stats.latest, unitSystem) : null;
  const displayChange =
    stats.change !== null ? kgToDisplayWeight(stats.change, unitSystem) : null;
  const displayAvg =
    stats.average !== null ? kgToDisplayWeight(stats.average, unitSystem) : null;

  const handleSaveTarget = () => {
    const parsedDisplay = targetInput.trim() === "" ? Number.NaN : Number(targetInput.trim());
    const parsedKg = displayWeightToKg(parsedDisplay, unitSystem);
    if (
      !Number.isFinite(parsedKg) ||
      parsedKg < WEIGHT_LIMITS.min ||
      parsedKg > WEIGHT_LIMITS.max
    ) {
      setTargetErrorKey("errorWeightRange");
      return;
    }
    setTargetErrorKey("");
    setTargetWeight(round1(parsedKg));
    setEditingTarget(false);
  };

  const previousDeltaByDate = useMemo(() => {
    const deltas = new Map<string, number>();
    for (let i = 1; i < sortedEntries.length; i += 1) {
      deltas.set(
        sortedEntries[i].date,
        round1(
          kgToDisplayWeight(sortedEntries[i].weight, unitSystem) -
            kgToDisplayWeight(sortedEntries[i - 1].weight, unitSystem)
        )
      );
    }
    return deltas;
  }, [sortedEntries, unitSystem]);

  const handleSaveWeight = (): boolean => {
    const trimmedDate = dateInput.trim();
    const trimmedWeight = weightInput.trim();
    const parsedDisplay = trimmedWeight === "" ? Number.NaN : Number(trimmedWeight);
    const parsedKg = displayWeightToKg(parsedDisplay, unitSystem);
    const validationError = validateWeightEntry(trimmedDate, parsedKg);

    if (validationError) {
      setErrorKey(validationError);
      return false;
    }

    setErrorKey("");
    const roundedKg = round1(parsedKg);
    upsertWeight(trimmedDate, roundedKg);
    setWeightInput(kgToDisplayWeight(roundedKg, unitSystem).toFixed(1));
    setChartSelectedDate(trimmedDate);

    const nextSorted = getSortedWeightEntries({
      ...state.weightsByDate,
      [trimmedDate]: roundedKg,
    });
    const visible = filterWeightEntriesByRange(nextSorted, rangeKey, todayISO);
    if (!visible.some((entry) => entry.date === trimmedDate)) {
      setRangeKey("all");
    }
    return true;
  };

  const remainingDisplay =
    projection.remainingKg !== null
      ? Math.abs(kgToDisplayWeight(projection.remainingKg, unitSystem)).toFixed(1)
      : "0.0";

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
                <View style={styles.headerRight}>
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
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setDateInput(todayISO);
                      setErrorKey("");
                      setQuickLogOpen(true);
                    }}
                    style={({ pressed }) => [styles.quickLogBtn, pressed && styles.primaryBtnPressed]}
                  >
                    <Ionicons name="add" size={14} color={colors.onAccent} />
                    <Text style={styles.quickLogText}>{t("weightQuickLogButton")}</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.statsRow}>
                <View style={styles.statTile}>
                  <Text style={styles.statLabel}>{t("weightLatestLabel")}</Text>
                  <Text style={styles.statValue}>
                    {displayLatest !== null ? `${displayLatest.toFixed(1)} ${unit}` : "--"}
                  </Text>
                </View>
                <View style={styles.statTile}>
                  <Text style={styles.statLabel}>{t("weightChangeLabel")}</Text>
                  <Text style={styles.statValue}>
                    {displayChange === null
                      ? "--"
                      : `${displayChange > 0 ? "+" : ""}${displayChange.toFixed(1)} ${unit}`}
                  </Text>
                </View>
                <View style={styles.statTile}>
                  <Text style={styles.statLabel}>{t("weightAverageLabel")}</Text>
                  <Text style={styles.statValue}>
                    {displayAvg !== null ? `${displayAvg.toFixed(1)} ${unit}` : "--"}
                  </Text>
                </View>
              </View>

              {displayFilteredEntries.length === 0 ? (
                <Text style={styles.emptyText}>{t("weightChartEmpty")}</Text>
              ) : (
                <>
                  <WeightTrendChart
                    entries={displayFilteredEntries}
                    movingAverage={displayMovingAverage}
                    targetWeightKg={displayTargetWeight}
                    maxTargetSpread={isImperial ? 22 : 10}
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
                    {displayFilteredEntries.length === 1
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
                    {displayTargetWeight !== null
                      ? `${displayTargetWeight.toFixed(1)} ${unit}`
                      : t("targetWeightUnset")}
                    {projection.status !== "unset" && projection.status !== "reached"
                      ? ` · ${remainingDisplay} ${unit}`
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
                      placeholder={isImperial ? "e.g., 145.0" : t("targetWeightPlaceholder")}
                      placeholderTextColor={colors.muted}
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
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setPickerOpen(true)}
                    style={({ pressed }) => [styles.dateBtn, pressed && styles.dateBtnPressed]}
                  >
                    <Ionicons name="calendar-outline" size={16} color={colors.accent} />
                    <Text style={styles.dateBtnText}>{dateInput}</Text>
                  </Pressable>
                </View>

                <View style={[styles.field, styles.flex1]}>
                  <Text style={styles.label}>
                    {isImperial ? `${t("weightInputLabel").replace(/\(.*\)|（.*）/g, "").trim()} (lb)` : t("weightInputLabel")}
                  </Text>
                  <TextInput
                    value={weightInput}
                    onChangeText={(val) => {
                      setWeightInput(val);
                      if (errorKey) setErrorKey("");
                    }}
                    keyboardType="decimal-pad"
                    placeholder={isImperial ? "150.0" : t("weightLogPlaceholder")}
                    placeholderTextColor={colors.muted}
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
                    const shownWeight = kgToDisplayWeight(entry.weight, unitSystem);
                    const delta = previousDeltaByDate.get(entry.date);
                    return (
                      <View key={entry.date} style={styles.historyRow}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setDateInput(entry.date);
                            setWeightInput(shownWeight.toFixed(1));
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
                            {shownWeight.toFixed(1)} {unit}
                          </Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            void (async () => {
                              const ok = await confirmAction(
                                t("confirmDeleteTitle"),
                                t("confirmDeleteItemBody", {
                                  name: `${entry.date} (${shownWeight.toFixed(1)} ${unit})`,
                                }),
                                t("deleteEntryButton"),
                                t("cancelButton")
                              );
                              if (ok) deleteWeight(entry.date);
                            })();
                          }}
                          accessibilityLabel={t("deleteWeightAria", { date: entry.date })}
                          style={styles.deleteBtn}
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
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

      <SheetModal
        visible={quickLogOpen}
        title={t("saveWeightButton")}
        closeLabel={t("cancelButton")}
        onClose={() => setQuickLogOpen(false)}
      >
        <View style={styles.formRow}>
          <View style={[styles.field, styles.flex1]}>
            <Text style={styles.label}>{t("weightDateLabel")}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setPickerOpen(true)}
              style={({ pressed }) => [styles.dateBtn, pressed && styles.dateBtnPressed]}
            >
              <Ionicons name="calendar-outline" size={16} color={colors.accent} />
              <Text style={styles.dateBtnText}>{dateInput}</Text>
            </Pressable>
          </View>
          <View style={[styles.field, styles.flex1]}>
            <Text style={styles.label}>{unit}</Text>
            <TextInput
              value={weightInput}
              onChangeText={(val) => {
                setWeightInput(val);
                if (errorKey) setErrorKey("");
              }}
              keyboardType="decimal-pad"
              placeholder={isImperial ? "150.0" : t("weightLogPlaceholder")}
              placeholderTextColor={colors.muted}
              style={styles.input}
              autoFocus
            />
          </View>
        </View>
        {errorKey ? <Text style={styles.errorText}>{t(errorKey)}</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (handleSaveWeight()) {
              setQuickLogOpen(false);
            }
          }}
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
        >
          <Text style={styles.primaryBtnText}>{t("saveWeightButton")}</Text>
        </Pressable>
      </SheetModal>

      <DatePickerModal
        visible={pickerOpen}
        selectedDate={dateInput}
        maxDate={todayISO}
        title={t("weightDateLabel")}
        onSelect={(d) => {
          setDateInput(d);
          setErrorKey("");
        }}
        onClose={() => setPickerOpen(false)}
      />
    </ScrollView>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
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
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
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
      backgroundColor: colors.accent,
    },
    segmentText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.muted,
    },
    segmentTextActive: {
      color: colors.onAccent,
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
    headerRight: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 6,
    },
    heading: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    headingMargin: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 10,
    },
    rangeGroup: {
      flexDirection: "row",
      gap: 5,
    },
    rangePill: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    rangePillActive: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accentBorder,
    },
    rangeText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.muted,
    },
    rangeTextActive: {
      color: colors.accent,
    },
    quickLogBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      backgroundColor: colors.accent,
    },
    quickLogText: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.onAccent,
    },
    statsRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 10,
    },
    statTile: {
      flex: 1,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.md,
      paddingVertical: 7,
      paddingHorizontal: 9,
      gap: 2,
    },
    statLabel: {
      fontSize: 10,
      fontWeight: "600",
      color: colors.muted,
    },
    statValue: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    emptyText: {
      fontSize: 13,
      color: colors.muted,
    },
    chartHint: {
      marginTop: 6,
      fontSize: 11,
      color: colors.muted,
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
      color: colors.muted,
    },
    targetSummaryValue: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    projectionMeta: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.warningText,
    },
    editPillBtn: {
      minHeight: 32,
      paddingHorizontal: 12,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.accentBorder,
      backgroundColor: colors.accentSoft,
      justifyContent: "center",
      alignItems: "center",
    },
    editPillPressed: {
      backgroundColor: colors.accentPressedBg,
    },
    editPillText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.accent,
    },
    targetEditWrap: {
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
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
      borderColor: colors.accentBorder,
      backgroundColor: colors.accentSoft,
      justifyContent: "center",
      alignItems: "center",
    },
    targetSavePressed: {
      backgroundColor: colors.accentPressedBg,
    },
    targetSaveText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.accent,
    },
    targetClearBtn: {
      minHeight: 42,
      paddingHorizontal: 10,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    targetClearPressed: {
      backgroundColor: colors.pressedBg,
    },
    targetClearText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.muted,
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
      color: colors.muted,
    },
    dateBtn: {
      minHeight: 42,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.md,
      paddingHorizontal: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.surfaceMuted,
    },
    dateBtnPressed: {
      backgroundColor: colors.pressedBg,
    },
    dateBtnText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    input: {
      minHeight: 42,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.md,
      paddingHorizontal: 12,
      fontSize: 15,
      color: colors.text,
      backgroundColor: colors.surface,
    },
    primaryBtn: {
      minHeight: 42,
      borderRadius: RADII.md,
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
    },
    primaryBtnPressed: {
      backgroundColor: colors.accentPressed,
    },
    primaryBtnText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.onAccent,
    },
    errorText: {
      marginTop: 6,
      fontSize: 12,
      color: colors.danger,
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
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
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
      color: colors.text,
    },
    historyDelta: {
      fontSize: 12,
      color: colors.muted,
    },
    historyWeight: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    deleteBtn: {
      width: 32,
      height: 32,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      justifyContent: "center",
      alignItems: "center",
    },
  });
