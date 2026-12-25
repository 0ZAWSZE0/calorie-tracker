import type { ExerciseEntry, LanguageCode, MealEntry } from "../types/tracker";
import {
  formatISODate,
  getDaysInMonth,
  getFirstWeekday,
  isValidISODate,
  isValidMonthKey,
  shiftISODate,
} from "./date";
import { sumDayExerciseCalories } from "./exercise";

export type DayStatus = "empty" | "within" | "over";

export interface CalendarDayInfo {
  day: number;
  date: string;
  entryCount: number;
  consumed: number;
  goal: number;
  burned: number;
  effectiveGoal: number;
  status: DayStatus;
  isToday: boolean;
}

export interface MonthCalendarOptions {
  exerciseByDate?: Record<string, ExerciseEntry[]>;
  eatBackExerciseCalories?: boolean;
}

export interface MonthCalendarData {
  monthKey: string;
  leadingBlanks: number;
  days: CalendarDayInfo[];
  summary: {
    daysInMonth: number;
    loggedDays: number;
    onTargetDays: number;
    onTargetRate: number | null;
    withinBandDays: number;
    withinBandRate: number | null;
    averageCalories: number | null;
    streak: number;
  };
}

export function isWithinToleranceBand(
  consumed: number,
  goal: number,
  toleranceRatio = 0.1
): boolean {
  if (!Number.isFinite(goal) || goal <= 0) return false;
  const min = goal * (1 - toleranceRatio);
  const max = goal * (1 + toleranceRatio);
  return consumed >= min && consumed <= max;
}

/** True when intake exceeds the goal by up to toleranceRatio (default +10%) — calm amber band. */
export function isMinorOverage(
  consumed: number,
  goal: number,
  toleranceRatio = 0.1
): boolean {
  if (!Number.isFinite(goal) || goal <= 0) return false;
  return consumed > goal && consumed <= goal * (1 + toleranceRatio);
}

export function sanitizeGoalMap(rawMap: unknown): Record<string, number> {
  if (!rawMap || typeof rawMap !== "object") return {};
  const clean: Record<string, number> = {};
  for (const [dateKey, rawGoal] of Object.entries(rawMap)) {
    if (
      isValidISODate(dateKey) &&
      typeof rawGoal === "number" &&
      Number.isFinite(rawGoal) &&
      rawGoal >= 200 &&
      rawGoal <= 10000
    ) {
      clean[dateKey] = Math.round(rawGoal);
    }
  }
  return clean;
}

export function resolveDayGoal(
  dateKey: string,
  goalByDate: Record<string, number>,
  fallbackGoal: number
): number {
  if (
    Object.prototype.hasOwnProperty.call(goalByDate, dateKey) &&
    typeof goalByDate[dateKey] === "number"
  ) {
    return goalByDate[dateKey];
  }
  return fallbackGoal;
}

export function sumDayCalories(entries: MealEntry[] | undefined): number {
  if (!Array.isArray(entries)) return 0;
  return entries.reduce((sum, item) => sum + (Number(item?.calories) || 0), 0);
}

export function getDayStatus(consumed: number, goal: number, entryCount: number): DayStatus {
  if (entryCount === 0) return "empty";
  return consumed <= goal ? "within" : "over";
}

export function formatMonthLabel(monthKey: string, langCode: LanguageCode): string {
  const [year, month] = monthKey.split("-").map(Number);
  try {
    const locale = langCode === "zh-CN" ? "zh-CN" : "en-US";
    return new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, 1)));
  } catch {
    return monthKey;
  }
}

export function calculateLoggingStreak(
  entriesByDate: Record<string, MealEntry[]>,
  todayISO: string
): number {
  if (!isValidISODate(todayISO)) {
    return 0;
  }
  const hasLog = (dateKey: string): boolean =>
    Array.isArray(entriesByDate[dateKey]) && entriesByDate[dateKey].length > 0;

  let cursor = todayISO;
  if (!hasLog(cursor)) {
    const yesterday = shiftISODate(todayISO, -1);
    if (!hasLog(yesterday)) {
      return 0;
    }
    cursor = yesterday;
  }

  let streak = 0;
  while (hasLog(cursor)) {
    streak += 1;
    cursor = shiftISODate(cursor, -1);
  }
  return streak;
}

export function buildMonthCalendar(
  monthKey: string,
  entriesByDate: Record<string, MealEntry[]>,
  goalByDate: Record<string, number>,
  fallbackGoal: number,
  todayISO: string,
  options?: MonthCalendarOptions
): MonthCalendarData {
  const safeMonth = isValidMonthKey(monthKey)
    ? monthKey
    : isValidISODate(todayISO)
      ? todayISO.slice(0, 7)
      : "2026-01";
  const [year, month] = safeMonth.split("-").map(Number);
  const daysInMonth = getDaysInMonth(year, month);
  const leadingBlanks = getFirstWeekday(year, month);
  const eatBackExercise = Boolean(options?.eatBackExerciseCalories);
  const exerciseByDate = options?.exerciseByDate;

  const days: CalendarDayInfo[] = [];
  let loggedDays = 0;
  let onTargetDays = 0;
  let withinBandDays = 0;
  let totalCalories = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = formatISODate(year, month, day);
    const entries = Array.isArray(entriesByDate[date]) ? entriesByDate[date] : [];
    const entryCount = entries.length;
    const consumed = sumDayCalories(entries);
    const goal = resolveDayGoal(date, goalByDate, fallbackGoal);
    const burned = eatBackExercise ? sumDayExerciseCalories(exerciseByDate?.[date]) : 0;
    const effectiveGoal = goal + burned;
    const status = getDayStatus(consumed, effectiveGoal, entryCount);

    if (entryCount > 0) {
      loggedDays += 1;
      totalCalories += consumed;
      if (status === "within") {
        onTargetDays += 1;
      }
      if (isWithinToleranceBand(consumed, effectiveGoal)) {
        withinBandDays += 1;
      }
    }

    days.push({
      day,
      date,
      entryCount,
      consumed,
      goal,
      burned,
      effectiveGoal,
      status,
      isToday: date === todayISO,
    });
  }

  const averageCalories = loggedDays > 0 ? Math.round(totalCalories / loggedDays) : null;
  const onTargetRate = loggedDays > 0 ? Math.round((onTargetDays / loggedDays) * 100) : null;
  const withinBandRate = loggedDays > 0 ? Math.round((withinBandDays / loggedDays) * 100) : null;
  const streak = calculateLoggingStreak(entriesByDate, todayISO);

  return {
    monthKey: safeMonth,
    leadingBlanks,
    days,
    summary: {
      daysInMonth,
      loggedDays,
      onTargetDays,
      onTargetRate,
      withinBandDays,
      withinBandRate,
      averageCalories,
      streak,
    },
  };
}
