import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppCard } from "../../components/AppCard";
import { RADII, type AppTheme } from "../../constants/theme";
import { useTheme } from "../../context/ThemeContext";
import { useTracker } from "../../context/TrackerContext";
import {
  buildMonthCalendar,
  formatMonthLabel,
  getDayStatus,
  isMinorOverage,
  sumDayCalories,
  type DayStatus,
} from "../../lib/calendar";
import { shiftMonthKey } from "../../lib/date";
import { sumDayExerciseCalories } from "../../lib/exercise";
import { sumDayMacros } from "../../lib/macros";
import { formatWaterCompact } from "../../lib/units";
import { MEAL_CATEGORIES, type MealCategory } from "../../types/tracker";

const WEEKDAY_KEYS = [
  "weekdaySun",
  "weekdayMon",
  "weekdayTue",
  "weekdayWed",
  "weekdayThu",
  "weekdayFri",
  "weekdaySat",
] as const;

export default function CalendarScreen() {
  const router = useRouter();
  const {
    state,
    todayISO,
    selectedDate,
    setSelectedDate,
    getGoalForDate,
    getCategoryLabel,
    language,
    t,
  } = useTracker();

  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [monthKey, setMonthKey] = useState(() => selectedDate.slice(0, 7));
  const [calendarDate, setCalendarDate] = useState(() => selectedDate);

  useEffect(() => {
    setMonthKey(selectedDate.slice(0, 7));
    setCalendarDate(selectedDate);
  }, [selectedDate]);

  const currentMonthKey = todayISO.slice(0, 7);

  const monthData = useMemo(
    () =>
      buildMonthCalendar(
        monthKey,
        state.entriesByDate,
        state.goalByDate,
        state.goal,
        todayISO,
        {
          exerciseByDate: state.exerciseByDate,
          eatBackExerciseCalories: state.eatBackExerciseCalories,
        }
      ),
    [
      monthKey,
      state.entriesByDate,
      state.goalByDate,
      state.goal,
      todayISO,
      state.exerciseByDate,
      state.eatBackExerciseCalories,
    ]
  );

  const isAtMaxMonth = monthData.monthKey >= currentMonthKey;

  const activeCalendarDate = useMemo(() => {
    const resolved = calendarDate.startsWith(monthData.monthKey)
      ? calendarDate
      : todayISO.startsWith(monthData.monthKey)
        ? todayISO
        : `${monthData.monthKey}-01`;
    return resolved > todayISO ? todayISO : resolved;
  }, [calendarDate, monthData.monthKey, todayISO]);

  const selectedEntries = state.entriesByDate[activeCalendarDate] ?? [];
  const selectedConsumed = sumDayCalories(selectedEntries);
  const selectedDayGoal = getGoalForDate(activeCalendarDate);
  const selectedBurned = useMemo(
    () => sumDayExerciseCalories(state.exerciseByDate[activeCalendarDate] ?? []),
    [state.exerciseByDate, activeCalendarDate]
  );
  const selectedEffectiveGoal = state.eatBackExerciseCalories
    ? selectedDayGoal + selectedBurned
    : selectedDayGoal;
  const selectedStatus = getDayStatus(
    selectedConsumed,
    selectedEffectiveGoal,
    selectedEntries.length
  );
  const selectedMinorOver =
    selectedStatus === "over" && isMinorOverage(selectedConsumed, selectedEffectiveGoal);
  const selectedMacros = useMemo(() => sumDayMacros(selectedEntries), [selectedEntries]);
  const selectedWaterMl = state.waterMlByDate[activeCalendarDate] ?? 0;

  const getStatusLabel = (status: DayStatus, minorOver = false) => {
    if (status === "within") return t("calendarStatusWithin");
    if (minorOver) return t("calendarStatusClose");
    if (status === "over") return t("calendarStatusOver");
    return t("calendarStatusEmpty");
  };

  const selectedByCategory = useMemo(() => {
    const totals: Record<MealCategory, number> = {
      Breakfast: 0,
      Lunch: 0,
      Dinner: 0,
      Snack: 0,
    };
    for (const item of selectedEntries) {
      totals[item.category] += item.calories;
    }
    return totals;
  }, [selectedEntries]);

  const calendarCells = useMemo(() => {
    const blanks = Array.from({ length: monthData.leadingBlanks }, (_, idx) => ({
      type: "blank" as const,
      key: `blank-${idx}`,
    }));
    const days = monthData.days.map((day) => ({
      type: "day" as const,
      key: day.date,
      day,
    }));
    return [...blanks, ...days];
  }, [monthData]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.inner}>
        <AppCard style={styles.topCard}>
          <View style={styles.monthRow}>
            <View style={styles.monthBar}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
                accessibilityLabel={t("prevMonthAria")}
                style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
              >
                <Text style={styles.iconText}>‹</Text>
              </Pressable>
              <Text style={styles.monthLabel} numberOfLines={1}>
                {formatMonthLabel(monthData.monthKey, language)}
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={isAtMaxMonth}
                onPress={() => {
                  if (!isAtMaxMonth) {
                    setMonthKey((prev) => shiftMonthKey(prev, 1));
                  }
                }}
                accessibilityLabel={t("nextMonthAria")}
                style={({ pressed }) => [
                  styles.iconBtn,
                  isAtMaxMonth && styles.iconBtnDisabled,
                  pressed && !isAtMaxMonth && styles.pressed,
                ]}
              >
                <Text style={styles.iconText}>›</Text>
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMonthKey(todayISO.slice(0, 7));
                setCalendarDate(todayISO);
              }}
              style={({ pressed }) => [styles.thisMonthBtn, pressed && styles.pressed]}
            >
              <Text style={styles.thisMonthText}>{t("thisMonthButton")}</Text>
            </Pressable>
          </View>

          <View style={styles.statStrip}>
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1}>
                {t("calendarSummaryCompactLogged")}
              </Text>
              <Text style={styles.statVal} numberOfLines={1}>
                {monthData.summary.loggedDays}/{monthData.summary.daysInMonth}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1}>
                {t("calendarOnTargetLabel")}
              </Text>
              <Text style={styles.statVal} numberOfLines={1}>
                {monthData.summary.onTargetRate !== null
                  ? `${monthData.summary.onTargetRate}%`
                  : "--"}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1}>
                {t("calendarSummaryCompactAvg")}
              </Text>
              <Text style={styles.statVal} numberOfLines={1}>
                {monthData.summary.averageCalories !== null
                  ? `${monthData.summary.averageCalories}`
                  : "--"}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statLabel} numberOfLines={1}>
                {t("calendarSummaryCompactStreak")}
              </Text>
              <Text style={styles.statVal} numberOfLines={1}>
                {t("calendarStreakValue", { days: monthData.summary.streak })}
              </Text>
            </View>
          </View>

          {monthData.summary.withinBandRate !== null ? (
            <Text style={styles.bandNote}>
              {t("calendarWithinBandNote", {
                days: monthData.summary.withinBandDays,
                logged: monthData.summary.loggedDays,
                rate: monthData.summary.withinBandRate,
              })}
            </Text>
          ) : null}
        </AppCard>

        <AppCard style={styles.gridCard}>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: colors.accent }]} />
              <Text style={styles.legendText}>{t("calendarStatusWithin")}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: colors.warning }]} />
              <Text style={styles.legendText}>{t("calendarStatusClose")}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: colors.danger }]} />
              <Text style={styles.legendText}>{t("calendarStatusOver")}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: colors.dotEmpty }]} />
              <Text style={styles.legendText}>{t("calendarStatusEmpty")}</Text>
            </View>
          </View>

          <View style={styles.weekdaysRow}>
            {WEEKDAY_KEYS.map((key) => (
              <Text key={key} style={styles.weekdayText}>
                {t(key)}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {calendarCells.map((cell) => {
              if (cell.type === "blank") {
                return <View key={cell.key} style={styles.cellSlot} />;
              }
              const { day } = cell;
              const isSelected = day.date === activeCalendarDate;
              const isFuture = day.date > todayISO;
              const minorOver = day.status === "over" && isMinorOverage(day.consumed, day.effectiveGoal);
              return (
                <View key={cell.key} style={styles.cellSlot}>
                  <Pressable
                    disabled={isFuture}
                    onPress={() => {
                      if (!isFuture) setCalendarDate(day.date);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      day.entryCount > 0
                        ? t("calendarDayLoggedAria", {
                            date: day.date,
                            consumed: day.consumed,
                            goal: day.effectiveGoal,
                            status: minorOver
                              ? t("calendarStatusClose")
                              : getStatusLabel(day.status),
                          })
                        : t("calendarDayEmptyAria", { date: day.date })
                    }
                    style={[
                      styles.dayCell,
                      day.status === "within" && styles.dayWithin,
                      minorOver && styles.dayMinorOver,
                      day.status === "over" && !minorOver && styles.dayOver,
                      isFuture && styles.dayFuture,
                      isSelected && styles.daySelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        day.status === "within" && styles.dayNumWithin,
                        minorOver && styles.dayNumMinorOver,
                        day.status === "over" && !minorOver && styles.dayNumOver,
                        day.isToday && styles.dayNumToday,
                      ]}
                    >
                      {day.day}
                    </Text>
                    <Text
                      style={[
                        styles.dayKcal,
                        day.status === "within" && styles.dayNumWithin,
                        minorOver && styles.dayNumMinorOver,
                        day.status === "over" && !minorOver && styles.dayNumOver,
                      ]}
                      numberOfLines={1}
                    >
                      {day.entryCount > 0 ? String(day.consumed) : "·"}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </AppCard>

        <AppCard style={styles.detailCard}>
          <View style={styles.detailHeader}>
            <View style={styles.detailTitleRow}>
              <Text style={styles.headingNoMargin}>{activeCalendarDate}</Text>
              <View
                style={[
                  styles.statusPill,
                  selectedStatus === "within" && styles.statusPillWithin,
                  selectedMinorOver && styles.statusPillMinorOver,
                  selectedStatus === "over" && !selectedMinorOver && styles.statusPillOver,
                ]}
              >
                <Text
                  style={[
                    styles.statusPillText,
                    selectedStatus === "within" && styles.dayNumWithin,
                    selectedMinorOver && styles.dayNumMinorOver,
                    selectedStatus === "over" && !selectedMinorOver && styles.dayNumOver,
                  ]}
                >
                  {getStatusLabel(selectedStatus, selectedMinorOver)}
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSelectedDate(activeCalendarDate);
                router.navigate("/");
              }}
              style={({ pressed }) => [styles.openBtn, pressed && styles.pressed]}
            >
              <Text style={styles.openBtnText}>{t("calendarOpenDayButton")}</Text>
            </Pressable>
          </View>

          <Text style={styles.detailSummary}>
            {selectedEntries.length === 0
              ? t("calendarDetailEmpty", { date: activeCalendarDate })
              : t("calendarDetailSummary", {
                  consumed: selectedConsumed,
                  goal: selectedDayGoal,
                  count: selectedEntries.length,
                })}
          </Text>

          {selectedEntries.length > 0 ? (
            <View style={styles.chipsRow}>
              {MEAL_CATEGORIES.filter((cat) => selectedByCategory[cat] > 0).map((cat) => (
                <View key={cat} style={styles.detailChip}>
                  <Text style={styles.detailChipText}>
                    {getCategoryLabel(cat)}: {selectedByCategory[cat]} {t("unitKcal")}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {selectedMacros.hasAnyMacros || selectedWaterMl > 0 || selectedBurned > 0 ? (
            <View style={styles.chipsRow}>
              {selectedMacros.hasAnyMacros ? (
                <View style={styles.detailChipAccent}>
                  <Text style={styles.detailChipAccentText}>
                    {t("macroSummaryLine", {
                      protein: selectedMacros.proteinG,
                      carbs: selectedMacros.carbsG,
                      fat: selectedMacros.fatG,
                    })}
                  </Text>
                </View>
              ) : null}
              {selectedWaterMl > 0 ? (
                <View style={styles.detailChip}>
                  <Text style={styles.detailChipText}>
                    {t("calendarDetailWaterChipFormatted", {
                      amount: formatWaterCompact(selectedWaterMl, state.unitSystem),
                    })}
                  </Text>
                </View>
              ) : null}
              {selectedBurned > 0 ? (
                <View style={styles.detailChip}>
                  <Text style={styles.detailChipText}>
                    {t("calendarDetailExerciseChip", { kcal: selectedBurned })}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </AppCard>
      </View>
    </ScrollView>
  );
}

const createStyles = ({ colors, macroColors, waterColors }: AppTheme) => StyleSheet.create({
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
  topCard: {
    paddingVertical: 10,
    gap: 10,
  },
  monthRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  monthBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.md,
    padding: 4,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  iconBtnDisabled: {
    opacity: 0.35,
  },
  iconText: {
    fontSize: 20,
    lineHeight: 22,
    fontWeight: "600",
    color: colors.text,
  },
  monthLabel: {
    flex: 1,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  thisMonthBtn: {
    minHeight: 42,
    paddingHorizontal: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  thisMonthText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
  },
  statStrip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.md,
    paddingVertical: 7,
    paddingHorizontal: 4,
  },
  statCol: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.border,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.muted,
  },
  statVal: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.text,
  },
  bandNote: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.accent,
    textAlign: "center",
  },
  gridCard: {
    paddingVertical: 10,
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 6,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: RADII.pill,
  },
  legendText: {
    fontSize: 11,
    color: colors.muted,
  },
  weekdaysRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  weekdayText: {
    width: "14.285%",
    textAlign: "center",
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  cellSlot: {
    width: "14.285%",
    padding: 2,
  },
  dayCell: {
    minHeight: 40,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
    paddingHorizontal: 1,
    gap: 1,
  },
  dayWithin: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  dayOver: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
  },
  dayMinorOver: {
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
  },
  dayFuture: {
    opacity: 0.4,
  },
  daySelected: {
    borderWidth: 2,
    borderColor: colors.accent,
  },
  dayNum: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
  },
  dayNumWithin: {
    color: colors.accentStrongText,
  },
  dayNumMinorOver: {
    color: colors.warningText,
  },
  dayNumOver: {
    color: colors.danger,
  },
  dayNumToday: {
    textDecorationLine: "underline",
  },
  dayKcal: {
    fontSize: 9,
    fontWeight: "600",
    color: colors.muted,
  },
  detailCard: {
    paddingVertical: 11,
    gap: 7,
  },
  detailHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  detailTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  headingNoMargin: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: colors.surfaceMuted,
  },
  statusPillWithin: {
    backgroundColor: colors.accentSoft,
  },
  statusPillMinorOver: {
    backgroundColor: colors.warningBg,
  },
  statusPillOver: {
    backgroundColor: colors.dangerBg,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  detailSummary: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  detailChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  detailChipText: {
    fontSize: 11,
    color: colors.text,
  },
  detailChipAccent: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  detailChipAccentText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.accent,
  },
  openBtn: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  openBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.accent,
  },
  pressed: {
    backgroundColor: colors.pressedBg,
  },
});
