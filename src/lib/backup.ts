import type { MealEntry, TrackerState } from "../types/tracker";
import { resolveDayGoal } from "./calendar";
import type { TranslationKey } from "./i18n";
import { sanitizeTrackerState } from "./storage";

export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupEnvelope {
  schemaVersion: number;
  exportedAt: string;
  app: "calorie-tracker";
  data: TrackerState;
}

export interface BackupSummary {
  dayCount: number;
  mealCount: number;
  weightCount: number;
  favoriteCount: number;
}

export interface ParseBackupResult {
  state: TrackerState | null;
  summary?: BackupSummary;
  errorKey: TranslationKey | "";
}

const KNOWN_STATE_KEYS = [
  "goal",
  "entriesByDate",
  "goalByDate",
  "weightsByDate",
  "targetWeightKg",
  "exerciseByDate",
  "eatBackExerciseCalories",
  "savedMeals",
  "customFoods",
  "measurementsByDate",
  "dayModeByDate",
  "waterMlByDate",
  "waterGoalMl",
  "fastingState",
  "favoriteFoods",
  "profile",
  "plannedGoalType",
  "unitSystem",
  "themeMode",
  "lastAdaptiveCheckInDate",
  "hasCompletedOnboarding",
];

function csvEscape(value: string | number | undefined): string {
  if (value === undefined) return "";
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function summarizeTrackerState(state: TrackerState): BackupSummary {
  const days = Object.keys(state.entriesByDate);
  let mealCount = 0;
  for (const day of days) {
    mealCount += state.entriesByDate[day]?.length ?? 0;
  }
  return {
    dayCount: days.length,
    mealCount,
    weightCount: Object.keys(state.weightsByDate).length,
    favoriteCount: state.favoriteFoods.length,
  };
}

/** Exports full tracker state inside a versioned JSON backup envelope. */
export function serializeBackupJson(
  state: TrackerState,
  exportedAt = new Date().toISOString()
): string {
  const envelope: BackupEnvelope = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    app: "calorie-tracker",
    data: sanitizeTrackerState(state),
  };
  return JSON.stringify(envelope, null, 2);
}

/**
 * Validates and sanitizes an imported backup JSON string.
 * Accepts both the versioned envelope ({ schemaVersion, data }) and a raw TrackerState object.
 */
export function parseBackupJson(rawText: string): ParseBackupResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { state: null, errorKey: "errorBackupEmpty" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { state: null, errorKey: "errorBackupInvalidJson" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { state: null, errorKey: "errorBackupInvalidFormat" };
  }

  const record = parsed as Record<string, unknown>;
  const candidate =
    record.data && typeof record.data === "object" && !Array.isArray(record.data)
      ? (record.data as Record<string, unknown>)
      : record;

  const hasRecognizedKey = KNOWN_STATE_KEYS.some((key) =>
    Object.prototype.hasOwnProperty.call(candidate, key)
  );
  if (!hasRecognizedKey) {
    return { state: null, errorKey: "errorBackupInvalidFormat" };
  }

  const sanitized = sanitizeTrackerState(candidate);
  const summary = summarizeTrackerState(sanitized);
  const isEmpty = summary.mealCount === 0 && summary.weightCount === 0 && !sanitized.profile;

  return {
    state: {
      ...sanitized,
      isSampleData: false,
      clearedByUser: isEmpty ? true : sanitized.clearedByUser,
    },
    summary,
    errorKey: "",
  };
}

/** Serializes meal entries chronologically into RFC 4180 CSV. */
export function serializeMealsCsv(
  entriesByDate: Record<string, MealEntry[]>,
  goalByDate: Record<string, number>,
  fallbackGoal: number
): string {
  const header = [
    "date",
    "category",
    "name",
    "calories_kcal",
    "protein_g",
    "carbs_g",
    "fat_g",
    "daily_goal_kcal",
    "created_at",
    "fiber_g",
    "sodium_mg",
  ].join(",");

  const rows: string[] = [header];
  const dates = Object.keys(entriesByDate).sort();

  for (const dateKey of dates) {
    const dayGoal = resolveDayGoal(dateKey, goalByDate, fallbackGoal);
    const list = entriesByDate[dateKey];
    if (!Array.isArray(list)) continue;

    for (const entry of list) {
      rows.push(
        [
          csvEscape(dateKey),
          csvEscape(entry.category),
          csvEscape(entry.name),
          csvEscape(entry.calories),
          csvEscape(entry.proteinG),
          csvEscape(entry.carbsG),
          csvEscape(entry.fatG),
          csvEscape(dayGoal),
          csvEscape(entry.createdAt),
          csvEscape(entry.fiberG),
          csvEscape(entry.sodiumMg),
        ].join(",")
      );
    }
  }

  return rows.join("\n");
}

/** Serializes weight entries chronologically into RFC 4180 CSV. */
export function serializeWeightsCsv(weightsByDate: Record<string, number>): string {
  const rows: string[] = ["date,weight_kg"];
  const dates = Object.keys(weightsByDate).sort();

  for (const dateKey of dates) {
    rows.push(`${csvEscape(dateKey)},${csvEscape(weightsByDate[dateKey])}`);
  }

  return rows.join("\n");
}
