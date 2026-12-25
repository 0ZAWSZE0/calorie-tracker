import type { FitnessGoal, MealEntry, Sex } from "../types/tracker";
import { sumDayCalories } from "./calendar";
import { isValidISODate, parseUtcDayNumber, shiftISODate } from "./date";
import { GOAL_PLANS, SAFETY_FLOORS } from "./planner";
import { computeTrendWeight, getSortedWeightEntries, round1 } from "./weight";

const KCAL_PER_KG = 7700;
const MIN_LOGGED_DAYS = 7;
const MIN_WEIGHT_SPAN_DAYS = 7;

export type AdaptiveConfidence = "low" | "medium" | "high";

export interface AdaptiveTdeeResult {
  status: "ready" | "insufficient";
  loggedDays: number;
  weightSpanDays: number;
  avgIntakeKcal: number | null;
  trendWeightDeltaKg: number | null;
  rawEstimatedTdee: number | null;
  adaptiveTdee: number | null;
  staticTdee: number | null;
  deltaVsStatic: number | null;
  suggestedGoalKcal: number | null;
  confidence: AdaptiveConfidence;
}

/**
 * Estimates adaptive TDEE (inspired by MacroFactor's expenditure coaching):
 * cross-references average logged intake against the smoothed, linearly
 * interpolated weight trend, then blends conservatively with static TDEE
 * to filter out short-term water noise.
 */
export function estimateAdaptiveTdee(params: {
  entriesByDate: Record<string, MealEntry[]>;
  weightsByDate: Record<string, number>;
  referenceDate: string;
  staticTdee: number | null;
  goalType: FitnessGoal | "";
  sex?: Sex;
  windowDays?: number;
  targetWeightKg?: number | null;
  currentWeightKg?: number | null;
}): AdaptiveTdeeResult {
  const {
    entriesByDate,
    weightsByDate,
    referenceDate,
    staticTdee,
    goalType,
    sex = "male",
    windowDays = 21,
    targetWeightKg = null,
    currentWeightKg = null,
  } = params;

  const safeEnd = isValidISODate(referenceDate) ? referenceDate : "2026-01-21";
  const safeWindow = Math.max(14, Math.min(42, Math.round(windowDays)));
  const startDate = shiftISODate(safeEnd, -(safeWindow - 1));

  let loggedDays = 0;
  let totalIntake = 0;
  for (let offset = -(safeWindow - 1); offset <= 0; offset += 1) {
    const dateKey = shiftISODate(safeEnd, offset);
    const list = entriesByDate[dateKey];
    if (!Array.isArray(list) || list.length === 0) continue;
    loggedDays += 1;
    totalIntake += sumDayCalories(list);
  }

  const avgIntakeKcal = loggedDays > 0 ? Math.round(totalIntake / loggedDays) : null;

  const sortedWeights = getSortedWeightEntries(weightsByDate);
  const trendSeries = computeTrendWeight(sortedWeights);
  const windowTrend = trendSeries.filter(
    (entry) => entry.date >= startDate && entry.date <= safeEnd
  );

  const weightSpanDays =
    windowTrend.length >= 2
      ? parseUtcDayNumber(windowTrend[windowTrend.length - 1].date) -
        parseUtcDayNumber(windowTrend[0].date)
      : 0;

  if (
    loggedDays < MIN_LOGGED_DAYS ||
    windowTrend.length < 2 ||
    weightSpanDays < MIN_WEIGHT_SPAN_DAYS ||
    avgIntakeKcal === null
  ) {
    return {
      status: "insufficient",
      loggedDays,
      weightSpanDays,
      avgIntakeKcal,
      trendWeightDeltaKg: null,
      rawEstimatedTdee: null,
      adaptiveTdee: null,
      staticTdee,
      deltaVsStatic: null,
      suggestedGoalKcal: null,
      confidence: "low",
    };
  }

  const firstTrend = windowTrend[0].weight;
  const lastTrend = windowTrend[windowTrend.length - 1].weight;
  const trendWeightDeltaKg = round1(lastTrend - firstTrend);

  // If trend weight dropped by 1.0 kg over 14 days (-550 kcal/day), true TDEE exceeds intake by +550.
  const actualDailyBalance = ((lastTrend - firstTrend) * KCAL_PER_KG) / weightSpanDays;
  const rawEstimatedTdee = Math.max(
    1200,
    Math.min(4500, Math.round(avgIntakeKcal - actualDailyBalance))
  );

  let confidence: AdaptiveConfidence = "low";
  if (loggedDays >= 14 && weightSpanDays >= 14) {
    confidence = "high";
  } else if (loggedDays >= 10 && weightSpanDays >= 10) {
    confidence = "medium";
  }

  const blendWeight =
    confidence === "high" ? 0.7 : confidence === "medium" ? 0.5 : 0.35;

  const blended =
    typeof staticTdee === "number" && Number.isFinite(staticTdee)
      ? Math.round(rawEstimatedTdee * blendWeight + staticTdee * (1 - blendWeight))
      : rawEstimatedTdee;

  const adaptiveTdee = Math.max(1200, Math.min(4500, blended));
  const deltaVsStatic =
    typeof staticTdee === "number" && Number.isFinite(staticTdee)
      ? adaptiveTdee - Math.round(staticTdee)
      : null;

  let goalOffset = goalType ? GOAL_PLANS[goalType] : 0;
  if (
    !goalType &&
    typeof targetWeightKg === "number" &&
    Number.isFinite(targetWeightKg) &&
    typeof currentWeightKg === "number" &&
    Number.isFinite(currentWeightKg) &&
    Math.abs(targetWeightKg - currentWeightKg) >= 0.5
  ) {
    goalOffset = targetWeightKg < currentWeightKg ? -300 : 250;
  }
  const floor = SAFETY_FLOORS[sex];
  let suggestedGoalKcal = adaptiveTdee + goalOffset;
  if (goalOffset < 0 && suggestedGoalKcal < floor) {
    suggestedGoalKcal = Math.min(adaptiveTdee, floor);
  }
  suggestedGoalKcal = Math.max(1200, Math.min(10000, Math.round(suggestedGoalKcal)));

  return {
    status: "ready",
    loggedDays,
    weightSpanDays,
    avgIntakeKcal,
    trendWeightDeltaKg,
    rawEstimatedTdee,
    adaptiveTdee,
    staticTdee: staticTdee !== null ? Math.round(staticTdee) : null,
    deltaVsStatic,
    suggestedGoalKcal,
    confidence,
  };
}

/**
 * Determines whether the weekly Adaptive TDEE check-in prompt should appear on Today.
 */
export function shouldShowAdaptiveCheckInPrompt(params: {
  result: AdaptiveTdeeResult;
  currentGoalKcal: number;
  todayISO: string;
  lastCheckInDate: string | null;
  minDeltaKcal?: number;
  cooldownDays?: number;
}): boolean {
  const {
    result,
    currentGoalKcal,
    todayISO,
    lastCheckInDate,
    minDeltaKcal = 40,
    cooldownDays = 7,
  } = params;

  if (result.status !== "ready" || result.suggestedGoalKcal === null) {
    return false;
  }
  if (!Number.isFinite(currentGoalKcal) || Math.abs(result.suggestedGoalKcal - currentGoalKcal) < minDeltaKcal) {
    return false;
  }
  if (lastCheckInDate && isValidISODate(lastCheckInDate) && isValidISODate(todayISO)) {
    const elapsedDays = parseUtcDayNumber(todayISO) - parseUtcDayNumber(lastCheckInDate);
    if (elapsedDays < cooldownDays) {
      return false;
    }
  }
  return true;
}
