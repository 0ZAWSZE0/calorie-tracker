import type { MealCategory } from "../types/tracker";

export function suggestMealCategoryByHour(hour: number): MealCategory {
  const normalized = ((Math.floor(Number.isFinite(hour) ? hour : 12) % 24) + 24) % 24;
  if (normalized >= 5 && normalized < 11) return "Breakfast";
  if (normalized >= 11 && normalized < 15) return "Lunch";
  if (normalized >= 15 && normalized < 17) return "Snack";
  if (normalized >= 17 && normalized < 22) return "Dinner";
  return "Snack";
}

export function getTodayISO(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidISODate(dateStr: unknown): dateStr is string {
  if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function isFutureISODate(
  dateStr: string,
  todayISO: string = getTodayISO()
): boolean {
  return dateStr > todayISO;
}

export function clampDateToToday(
  dateStr: string,
  todayISO: string = getTodayISO()
): string {
  return dateStr > todayISO ? todayISO : dateStr;
}

export function isValidMonthKey(monthKey: unknown): monthKey is string {
  if (typeof monthKey !== "string" || !/^\d{4}-\d{2}$/.test(monthKey)) {
    return false;
  }
  const [year, month] = monthKey.split("-").map(Number);
  return year >= 1970 && year <= 9999 && month >= 1 && month <= 12;
}

export function formatMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function formatISODate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function shiftISODate(dateStr: string, deltaDays: number): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatISODate(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate()
  );
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return formatMonthKey(nextYear, nextMonth);
}

export function parseUtcDayNumber(dateStr: string): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getFirstWeekday(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}
