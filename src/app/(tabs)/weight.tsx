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
import { WeeklyInsightCard } from "../../components/WeeklyInsightCard";
import { WeightTrendChart } from "../../components/WeightTrendChart";
import { COLORS, RADII } from "../../constants/theme";
import { useTracker } from "../../context/TrackerContext";
import { getTodayISO, isValidISODate } from "../../lib/date";
import type { TranslationKey } from "../../lib/i18n";
import {
  filterWeightEntriesByRange,
  getSortedWeightEntries,
  round1,
  summarizeWeightEntries,
  validateWeightEntry,
} from "../../lib/weight";
import type { WeightRangeKey } from "../../types/tracker";

const RANGE_OPTIONS: ReadonlyArray<{ key: WeightRangeKey; labelKey: TranslationKey }> = [
  { key: "7d", labelKey: "weightRange7d" },
  { key: "30d", labelKey: "weightRange30d" },
  { key: "all", labelKey: "weightRangeAll" },
];

export default function WeightScreen() {
  const { state, selectedDate, upsertWeight, deleteWeight, t } = useTracker();

  const [rangeKey, setRangeKey] = useState<WeightRangeKey>("30d");
  const [dateInput, setDateInput] = useState(() => selectedDate);
  const [weightInput, setWeightInput] = useState(() => {
    const existing = state.weightsByDate[selectedDate];
    return typeof existing === "number" ? existing.toFixed(1) : "";
  });
  const [errorKey, setErrorKey] = useState<TranslationKey | "">("");
  const [chartSelectedDate, setChartSelectedDate] = useState<string>("");

  useEffect(() => {
    setDateInput(selectedDate);
    const existing = state.weightsByDate[selectedDate];
    setWeightInput(typeof existing === "number" ? existing.toFixed(1) : "");
  }, [selectedDate, state.weightsByDate]);

  const sortedEntries = useMemo(
    () => getSortedWeightEntries(state.weightsByDate),
    [state.weightsByDate]
  );

  const filteredEntries = useMemo(
    () => filterWeightEntriesByRange(sortedEntries, rangeKey, getTodayISO()),
    [sortedEntries, rangeKey]
  );

  const stats = useMemo(
    () => summarizeWeightEntries(filteredEntries),
    [filteredEntries]
  );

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
    const visible = filterWeightEntriesByRange(nextSorted, rangeKey, getTodayISO());
    if (!visible.some((entry) => entry.date === trimmedDate)) {
      setRangeKey("all");
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        <AppCard>
          <View style={styles.headerRow}>
            <Text style={styles.heading}>{t("weightHeading")}</Text>
            <View style={styles.rangeGroup}>
              {RANGE_OPTIONS.map((opt) => {
                const active = opt.key === rangeKey;
                return (
                  <Pressable
                    key={opt.key}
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
                unit={unit}
                selectedDate={chartSelectedDate}
                onSelectPoint={(pt) => {
                  setChartSelectedDate(pt.date);
                  setDateInput(pt.date);
                  setWeightInput(pt.weight.toFixed(1));
                  setErrorKey("");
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

        <WeeklyInsightCard referenceDate={getTodayISO()} />

        <AppCard>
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
            onPress={handleSaveWeight}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
          >
            <Text style={styles.primaryBtnText}>{t("saveWeightButton")}</Text>
          </Pressable>

          {errorKey ? <Text style={styles.errorText}>{t(errorKey)}</Text> : null}

          {filteredEntries.length > 0 ? (
            <View style={styles.historyWrap}>
              <Text style={styles.historyHeading}>{t("weightHistoryHeading")}</Text>
              <View style={styles.historyList}>
                {[...filteredEntries].reverse().map((entry) => {
                  const delta = previousDeltaByDate.get(entry.date);
                  return (
                    <Pressable
                      key={entry.date}
                      onPress={() => {
                        setDateInput(entry.date);
                        setWeightInput(entry.weight.toFixed(1));
                        setChartSelectedDate(entry.date);
                        setErrorKey("");
                      }}
                      style={styles.historyRow}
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
                      <View style={styles.historyRight}>
                        <Text style={styles.historyWeight}>
                          {entry.weight.toFixed(1)} {unit}
                        </Text>
                        <Pressable
                          onPress={() => deleteWeight(entry.date)}
                          accessibilityLabel={t("deleteWeightAria", { date: entry.date })}
                          style={styles.deleteBtn}
                        >
                          <Ionicons name="trash-outline" size={17} color={COLORS.danger} />
                        </Pressable>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </AppCard>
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
    paddingBottom: 28,
  },
  inner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  heading: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  rangeGroup: {
    flexDirection: "row",
    gap: 6,
  },
  rangePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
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
    marginBottom: 12,
  },
  statTile: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 10,
    gap: 3,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  statValue: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.muted,
  },
  chartHint: {
    marginTop: 8,
    fontSize: 12,
    color: COLORS.muted,
  },
  formRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  field: {
    gap: 5,
  },
  flex1: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  primaryBtn: {
    minHeight: 44,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryBtnPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: COLORS.danger,
  },
  historyWrap: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 8,
  },
  historyHeading: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.muted,
  },
  historyList: {
    gap: 8,
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  historyLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  historyDate: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  historyDelta: {
    fontSize: 12,
    color: COLORS.muted,
  },
  historyRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  historyWeight: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
});
