import { isValidISODate } from "./date";

export const DEFAULT_WATER_GOAL_ML = 2000;
export const WATER_STEP_ML = 250;
export const MIN_WATER_GOAL_ML = 500;
export const MAX_WATER_GOAL_ML = 6000;
export const MAX_DAILY_WATER_ML = 10000;

export interface WaterSummary {
  currentMl: number;
  goalMl: number;
  cupsCurrent: number;
  cupsGoal: number;
  percentRaw: number;
  percentBar: number;
  remainingMl: number;
  reached: boolean;
}

/** Sanitizes a daily water intake map, keeping only valid dates and positive ml totals. */
export function sanitizeWaterMap(rawMap: unknown): Record<string, number> {
  if (!rawMap || typeof rawMap !== "object") return {};
  const clean: Record<string, number> = {};
  for (const [dateKey, rawMl] of Object.entries(rawMap)) {
    if (
      isValidISODate(dateKey) &&
      typeof rawMl === "number" &&
      Number.isFinite(rawMl) &&
      rawMl > 0
    ) {
      clean[dateKey] = Math.min(MAX_DAILY_WATER_ML, Math.round(rawMl));
    }
  }
  return clean;
}

/** Sanitizes the daily hydration target into safe bounds. */
export function sanitizeWaterGoal(rawGoal: unknown): number {
  if (typeof rawGoal !== "number" || !Number.isFinite(rawGoal)) {
    return DEFAULT_WATER_GOAL_ML;
  }
  const rounded = Math.round(rawGoal);
  if (rounded < MIN_WATER_GOAL_ML || rounded > MAX_WATER_GOAL_ML) {
    return DEFAULT_WATER_GOAL_ML;
  }
  return rounded;
}

/** Clamps an adjusted daily water intake value within 0..MAX_DAILY_WATER_ML. */
export function clampDailyWater(valueMl: number): number {
  if (!Number.isFinite(valueMl)) return 0;
  return Math.max(0, Math.min(MAX_DAILY_WATER_ML, Math.round(valueMl)));
}

/** Computes cup counts, percentage progress, and goal status for a single day. */
export function getWaterSummary(currentMlRaw: number, goalMlRaw: number): WaterSummary {
  const currentMl = clampDailyWater(currentMlRaw);
  const goalMl = sanitizeWaterGoal(goalMlRaw);
  const cupsCurrent = Math.round((currentMl / WATER_STEP_ML) * 10) / 10;
  const cupsGoal = Math.round((goalMl / WATER_STEP_ML) * 10) / 10;
  const percentRaw = Math.round((currentMl / goalMl) * 100);
  const percentBar = Math.min(100, percentRaw);
  const remainingMl = Math.max(0, goalMl - currentMl);

  return {
    currentMl,
    goalMl,
    cupsCurrent,
    cupsGoal,
    percentRaw,
    percentBar,
    remainingMl,
    reached: currentMl >= goalMl,
  };
}
