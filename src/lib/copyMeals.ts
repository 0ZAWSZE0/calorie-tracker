import type { MealEntry } from "../types/tracker";
import { sumDayCalories } from "./calendar";
import { isValidISODate, shiftISODate } from "./date";
import { sanitizeOptionalMacros } from "./macros";
import { normalizeFoodKey } from "./recents";

export interface PreviousDayMealsSummary {
  sourceDate: string;
  entries: MealEntry[];
  count: number;
  totalCalories: number;
}

/** Normalizes name, category, and rounded calories into a stable comparison key. */
export function getMealSignature(
  entry: Pick<MealEntry, "name" | "category" | "calories">
): string {
  return `${normalizeFoodKey(entry.name, entry.category)}|${Math.round(entry.calories)}`;
}

/** Collects the previous day's meal entries and total calories for copy shortcuts. */
export function getPreviousDayMealsSummary(
  entriesByDate: Record<string, MealEntry[]>,
  targetDate: string
): PreviousDayMealsSummary {
  if (!isValidISODate(targetDate)) {
    return { sourceDate: "", entries: [], count: 0, totalCalories: 0 };
  }

  const sourceDate = shiftISODate(targetDate, -1);
  const raw = entriesByDate[sourceDate];
  const entries = Array.isArray(raw) ? raw : [];

  return {
    sourceDate,
    entries,
    count: entries.length,
    totalCalories: sumDayCalories(entries),
  };
}

/** Clones selected meal entries with fresh IDs and timestamps for independent storage. */
export function cloneMealEntries(
  sourceEntries: ReadonlyArray<MealEntry>,
  selectedIds: ReadonlySet<string> | null,
  createId: () => string,
  createdAt = new Date().toISOString()
): MealEntry[] {
  const chosen = selectedIds
    ? sourceEntries.filter((entry) => selectedIds.has(entry.id))
    : sourceEntries;

  return chosen.map((entry) => ({
    id: createId(),
    name: entry.name.trim(),
    calories: Math.round(entry.calories),
    category: entry.category,
    createdAt,
    ...sanitizeOptionalMacros(entry),
  }));
}

/** Checks whether every source meal is already logged on the target day. */
export function hasAllCopiedMeals(
  sourceEntries: ReadonlyArray<MealEntry>,
  targetEntries: ReadonlyArray<MealEntry>
): boolean {
  if (sourceEntries.length === 0) return false;

  const targetCounts = new Map<string, number>();
  for (const item of targetEntries) {
    const sig = getMealSignature(item);
    targetCounts.set(sig, (targetCounts.get(sig) ?? 0) + 1);
  }

  const sourceCounts = new Map<string, number>();
  for (const item of sourceEntries) {
    const sig = getMealSignature(item);
    sourceCounts.set(sig, (sourceCounts.get(sig) ?? 0) + 1);
  }

  for (const [sig, needed] of sourceCounts.entries()) {
    if ((targetCounts.get(sig) ?? 0) < needed) {
      return false;
    }
  }
  return true;
}

/** Returns a set of signatures present in targetEntries for duplicate badge hints. */
export function buildTargetMealSignatureSet(
  targetEntries: ReadonlyArray<MealEntry>
): Set<string> {
  return new Set(targetEntries.map((item) => getMealSignature(item)));
}
