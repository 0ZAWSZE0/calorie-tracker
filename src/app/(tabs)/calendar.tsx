import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppCard } from "../../components/AppCard";
import { COLORS, RADII } from "../../constants/theme";
import { useTracker } from "../../context/TrackerContext";
import {
  buildMonthCalendar,
  formatMonthLabel,
  getDayStatus,
  sumDayCalories,
  type DayStatus,
} from "../../lib/calendar";
import { getTodayISO, shiftMonthKey } from "../../lib/date";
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
    selectedDate,
    setSelectedDate,
    getGoalForDate,
    getCategoryLabel,
    language,
    t,
  } = useTracker();

  const [monthKey, setMonthKey] = useState(() => selectedDate.slice(0, 7));
  const [calendarDate, setCalendarDate] = useState(() => selectedDate);

  useEffect(() => {
    setMonthKey(selectedDate.slice(0, 7));
    setCalendarDate(selectedDate);
  }, [selectedDate]);

  const todayISO = getTodayISO();

  const monthData = useMemo(
    () =>
      buildMonthCalendar(
        monthKey,
        state.entriesByDate,
        state.goalByDate,
        state.goal,
        todayISO
      ),
    [monthKey, state.entriesByDate, state.goalByDate, state.goal, todayISO]
  );

  const activeCalendarDate = useMemo(() => {
    if (calendarDate.startsWith(monthData.monthKey)) {
      return calendarDate;
    }
    return todayISO.startsWith(monthData.monthKey)
      ? todayISO
      : `${monthData.monthKey}-01`;
  }, [calendarDate, monthData.monthKey, todayISO]);

  const selectedEntries = state.entriesByDate[activeCalendarDate] ?? [];
  const selectedConsumed = sumDayCalories(selectedEntries);
  const selectedDayGoal = getGoalForDate(activeCalendarDate);
  const selectedStatus = getDayStatus(selectedConsumed, selectedDayGoal, selectedEntries.length);

  const getStatusLabel = (status: DayStatus) => {
    if (status === "within") return t("calendarStatusWithin");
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
        <AppCard>
          <View style={styles.headerRow}>
            <Text style={styles.heading}>{t("calendarHeading")}</Text>
            <Pressable
              onPress={() => {
                const nowISO = getTodayISO();
                setMonthKey(nowISO.slice(0, 7));
                setCalendarDate(nowISO);
              }}
              style={({ pressed }) => [styles.thisMonthBtn, pressed && styles.pressed]}
            >
              <Text style={styles.thisMonthText}>{t("thisMonthButton")}</Text>
            </Pressable>
          </View>

          <View style={styles.monthBar}>
            <Pressable
              onPress={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
              accessibilityLabel={t("prevMonthAria")}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            >
              <Text style={styles.iconText}>‹</Text>
            </Pressable>
            <Text style={styles.monthLabel}>
              {formatMonthLabel(monthData.monthKey, language)}
            </Text>
            <Pressable
              onPress={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
              accessibilityLabel={t("nextMonthAria")}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            >
              <Text style={styles.iconText}>›</Text>
            </Pressable>
          </View>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryTile}>
              <Text style={styles.summaryLabel}>{t("calendarDaysLoggedLabel")}</Text>
              <Text style={styles.summaryVal}>
                {monthData.summary.loggedDays}/{monthData.summary.daysInMonth}
              </Text>
            </View>
            <View style={styles.summaryTile}>
              <Text style={styles.summaryLabel}>{t("calendarOnTargetLabel")}</Text>
              <Text style={styles.summaryVal}>
                {monthData.summary.onTargetRate !== null
                  ? `${monthData.summary.onTargetDays}/${monthData.summary.loggedDays} (${monthData.summary.onTargetRate}%)`
                  : "--"}
              </Text>
            </View>
            <View style={styles.summaryTile}>
              <Text style={styles.summaryLabel}>{t("calendarDailyAvgLabel")}</Text>
              <Text style={styles.summaryVal}>
                {monthData.summary.averageCalories !== null
                  ? `${monthData.summary.averageCalories} ${t("unitKcal")}`
                  : "--"}
              </Text>
            </View>
            <View style={styles.summaryTile}>
              <Text style={styles.summaryLabel}>{t("calendarStreakLabel")}</Text>
              <Text style={styles.summaryVal}>
                {t("calendarStreakValue", { days: monthData.summary.streak })}
              </Text>
            </View>
          </View>
        </AppCard>

        <AppCard>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: COLORS.accent }]} />
              <Text style={styles.legendText}>{t("calendarStatusWithin")}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: COLORS.danger }]} />
              <Text style={styles.legendText}>{t("calendarStatusOver")}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: "#CDD6D1" }]} />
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
              return (
                <View key={cell.key} style={styles.cellSlot}>
                  <Pressable
                    onPress={() => setCalendarDate(day.date)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      day.entryCount > 0
                        ? t("calendarDayLoggedAria", {
                            date: day.date,
                            consumed: day.consumed,
                            goal: day.goal,
                            status: getStatusLabel(day.status),
                          })
                        : t("calendarDayEmptyAria", { date: day.date })
                    }
                    style={[
                      styles.dayCell,
                      day.status === "within" && styles.dayWithin,
                      day.status === "over" && styles.dayOver,
                      isSelected && styles.daySelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        day.status === "within" && styles.dayNumWithin,
                        day.status === "over" && styles.dayNumOver,
                        day.isToday && styles.dayNumToday,
                      ]}
                    >
                      {day.day}
                    </Text>
                    <Text
                      style={[
                        styles.dayKcal,
                        day.status === "within" && styles.dayNumWithin,
                        day.status === "over" && styles.dayNumOver,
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

        <AppCard>
          <View style={styles.detailHeader}>
            <View>
              <Text style={styles.headingNoMargin}>{t("calendarDetailHeading")}</Text>
              <Text style={styles.detailDate}>{activeCalendarDate}</Text>
            </View>
            <View
              style={[
                styles.statusPill,
                selectedStatus === "within" && styles.statusPillWithin,
                selectedStatus === "over" && styles.statusPillOver,
              ]}
            >
              <Text
                style={[
                  styles.statusPillText,
                  selectedStatus === "within" && styles.dayNumWithin,
                  selectedStatus === "over" && styles.dayNumOver,
                ]}
              >
                {getStatusLabel(selectedStatus)}
              </Text>
            </View>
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

          <Pressable
            onPress={() => {
              setSelectedDate(activeCalendarDate);
              router.navigate("/");
            }}
            style={({ pressed }) => [styles.openBtn, pressed && styles.pressed]}
          >
            <Text style={styles.openBtnText}>{t("calendarOpenDayButton")}</Text>
          </Pressable>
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
    marginBottom: 10,
  },
  heading: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  headingNoMargin: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  thisMonthBtn: {
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
  },
  thisMonthText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
  },
  monthBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 6,
    marginBottom: 12,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  iconText: {
    fontSize: 21,
    lineHeight: 23,
    fontWeight: "600",
    color: COLORS.text,
  },
  monthLabel: {
    flex: 1,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  summaryTile: {
    width: "48.5%",
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 10,
    gap: 3,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.muted,
  },
  summaryVal: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: RADII.pill,
  },
  legendText: {
    fontSize: 12,
    color: COLORS.muted,
  },
  weekdaysRow: {
    flexDirection: "row",
    marginBottom: 6,
  },
  weekdayText: {
    width: "14.285%",
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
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
    minHeight: 48,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
    paddingHorizontal: 2,
    gap: 2,
  },
  dayWithin: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  dayOver: {
    backgroundColor: COLORS.dangerBg,
    borderColor: "#EFC1BC",
  },
  daySelected: {
    borderWidth: 2,
    borderColor: COLORS.accent,
  },
  dayNum: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  dayNumWithin: {
    color: "#155C3F",
  },
  dayNumOver: {
    color: COLORS.danger,
  },
  dayNumToday: {
    textDecorationLine: "underline",
  },
  dayKcal: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.muted,
  },
  detailHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  detailDate: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceMuted,
  },
  statusPillWithin: {
    backgroundColor: COLORS.accentSoft,
  },
  statusPillOver: {
    backgroundColor: COLORS.dangerBg,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  detailSummary: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 10,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  detailChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  detailChipText: {
    fontSize: 12,
    color: COLORS.text,
  },
  openBtn: {
    minHeight: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  openBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  pressed: {
    backgroundColor: "#E5ECE8",
  },
});
