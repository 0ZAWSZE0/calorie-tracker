import type { ExerciseEntry, FitnessGoal, MealEntry } from "../types/tracker";
import { resolveDayGoal, sumDayCalories } from "./calendar";
import { isValidISODate, shiftISODate } from "./date";
import { sumDayExerciseCalories } from "./exercise";
import type { TranslationKey } from "./i18n";
import { filterWeightEntriesByRange, getSortedWeightEntries, round1 } from "./weight";

export type InsightTone = "positive" | "warning" | "neutral";

export interface WeeklyInsight {
  startDate: string;
  endDate: string;
  loggedMealDays: number;
  onTargetDays: number;
  avgDailyCalories: number | null;
  avgDailyGoal: number;
  avgGoalDelta: number | null;
  weeklyBudgetKcal: number;
  weeklyNetKcal: number;
  weeklyBalanceKcal: number;
  weightCount: number;
  latestWeightKg: number | null;
  weightChangeKg: number | null;
  tone: InsightTone;
  messageKey: TranslationKey;
}

function classifyInsight(
  loggedMealDays: number,
  avgGoalDelta: number | null,
  weightChangeKg: number | null,
  goalType: FitnessGoal | ""
): { tone: InsightTone; messageKey: TranslationKey } {
  if (loggedMealDays === 0 || weightChangeKg === null) {
    return { tone: "neutral", messageKey: "insightNeedMoreData" };
  }

  if (goalType === "loseFast" || goalType === "loseMild") {
    if (weightChangeKg < 0) {
      return { tone: "positive", messageKey: "insightLossOnTrack" };
    }
    if (avgGoalDelta !== null && avgGoalDelta > 0) {
      return { tone: "warning", messageKey: "insightLossOverGoal" };
    }
    return { tone: "neutral", messageKey: "insightLossPlateau" };
  }

  if (goalType === "gainMild" || goalType === "gainFast") {
    if (weightChangeKg > 0) {
      return { tone: "positive", messageKey: "insightGainOnTrack" };
    }
    return { tone: "warning", messageKey: "insightGainLow" };
  }

  if (Math.abs(weightChangeKg) <= 0.3) {
    return { tone: "positive", messageKey: "insightMaintainSteady" };
  }
  return { tone: "neutral", messageKey: "insightGenericSummary" };
}

/** Computes a 7-day rolling calorie intake vs. weight trend insight. */
export function calculateWeeklyInsight(
  entriesByDate: Record<string, MealEntry[]>,
  goalByDate: Record<string, number>,
  fallbackGoal: number,
  weightsByDate: Record<string, number>,
  referenceDate: string,
  goalType: FitnessGoal | "" = "",
  exerciseByDate: Record<string, ExerciseEntry[]> = {},
  eatBackExerciseCalories = true
): WeeklyInsight {
  const safeEnd = isValidISODate(referenceDate) ? referenceDate : "2026-01-07";
  const startDate = shiftISODate(safeEnd, -6);

  let loggedMealDays = 0;
  let onTargetDays = 0;
  let totalCalories = 0;
  let totalGoals = 0;
  let totalBurned = 0;

  for (let offset = -6; offset <= 0; offset += 1) {
    const dateKey = shiftISODate(safeEnd, offset);
    const list = entriesByDate[dateKey];
    if (!Array.isArray(list) || list.length === 0) continue;

    const consumed = sumDayCalories(list);
    const burned = eatBackExerciseCalories ? sumDayExerciseCalories(exerciseByDate[dateKey]) : 0;
    const goal = resolveDayGoal(dateKey, goalByDate, fallbackGoal);
    loggedMealDays += 1;
    totalCalories += consumed;
    totalGoals += goal;
    totalBurned += burned;
    if (consumed - burned <= goal) {
      onTargetDays += 1;
    }
  }

  const weeklyBudgetKcal = Math.round(totalGoals);
  const weeklyNetKcal = Math.round(totalCalories - totalBurned);
  const weeklyBalanceKcal = weeklyBudgetKcal - weeklyNetKcal;

  const avgDailyCalories =
    loggedMealDays > 0 ? Math.round(totalCalories / loggedMealDays) : null;
  const avgDailyGoal =
    loggedMealDays > 0 ? Math.round(totalGoals / loggedMealDays) : Math.round(fallbackGoal);
  const avgGoalDelta =
    avgDailyCalories !== null ? avgDailyCalories - avgDailyGoal : null;

  const sortedWeights = getSortedWeightEntries(weightsByDate);
  const recentWeights = filterWeightEntriesByRange(sortedWeights, "7d", safeEnd);
  const weightCount = recentWeights.length;
  const latestWeightKg =
    weightCount > 0 ? recentWeights[weightCount - 1].weight : null;
  const weightChangeKg =
    weightCount >= 2
      ? round1(recentWeights[weightCount - 1].weight - recentWeights[0].weight)
      : null;

  const { tone, messageKey } = classifyInsight(
    loggedMealDays,
    avgGoalDelta,
    weightChangeKg,
    goalType
  );

  return {
    startDate,
    endDate: safeEnd,
    loggedMealDays,
    onTargetDays,
    avgDailyCalories,
    avgDailyGoal,
    avgGoalDelta,
    weeklyBudgetKcal,
    weeklyNetKcal,
    weeklyBalanceKcal,
    weightCount,
    latestWeightKg,
    weightChangeKg,
    tone,
    messageKey,
  };
}
