import type {
  DayMacroMode,
  FitnessGoal,
  TrackerState,
  UserProfile,
} from "../types/tracker";
import { isValidISODate } from "./date";
import { calculateCaloriePlan } from "./planner";
import { sanitizeWaterGoal } from "./water";
import { round1, sanitizeTargetWeight } from "./weight";

export type GoalDirection = "lose" | "maintain" | "gain";
export type TargetWeightHint = "ok" | "shouldGain" | "shouldLose" | "equal";

export interface OnboardingCommitPayload {
  profile: UserProfile;
  targetWeightKg: number | null;
  waterGoalMl: number;
  todayISO: string;
  startAsTrainingDay?: boolean;
}

export function defaultGoalForDirection(direction: GoalDirection): FitnessGoal {
  if (direction === "lose") return "loseFast";
  if (direction === "gain") return "gainMild";
  return "maintain";
}

export function directionForGoal(goal: FitnessGoal): GoalDirection {
  if (goal === "loseFast" || goal === "loseMild") return "lose";
  if (goal === "gainMild" || goal === "gainFast") return "gain";
  return "maintain";
}

/** Suggests ~30 ml/kg rounded to 250 ml steps, clamped within 1500..3500 ml. */
export function suggestWaterGoalMl(weightKg: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return 2000;
  const raw = Math.round((weightKg * 30) / 250) * 250;
  return Math.max(1500, Math.min(3500, raw));
}

/** Returns true if an existing user upgrading from an earlier version already has real data. */
export function shouldInferOnboardingComplete(
  state: Pick<
    TrackerState,
    "isSampleData" | "profile" | "entriesByDate" | "weightsByDate" | "clearedByUser"
  >
): boolean {
  if (state.isSampleData) return false;
  return (
    state.clearedByUser ||
    state.profile !== null ||
    Object.keys(state.entriesByDate).length > 0 ||
    Object.keys(state.weightsByDate).length > 0
  );
}

/** Checks target weight alignment against the selected goal direction (non-blocking UX hint). */
export function checkTargetWeightDirection(
  direction: GoalDirection,
  currentWeightKg: number,
  targetWeightKg: number | null
): TargetWeightHint {
  if (
    direction === "maintain" ||
    targetWeightKg === null ||
    !Number.isFinite(currentWeightKg) ||
    !Number.isFinite(targetWeightKg)
  ) {
    return "ok";
  }
  const diff = round1(targetWeightKg - currentWeightKg);
  if (diff === 0) return "equal";
  if (direction === "lose" && diff > 0) return "shouldGain";
  if (direction === "gain" && diff < 0) return "shouldLose";
  return "ok";
}

/** Atomically applies onboarding profile, targets, today's weight, water goal, and completion flag. */
export function buildOnboardingCommitState(
  prev: TrackerState,
  payload: OnboardingCommitPayload
): TrackerState {
  const plan = calculateCaloriePlan(payload.profile);
  const nextGoal = plan.targetCalories ?? prev.goal;
  const nextPlannedGoalType = plan.goal ?? prev.plannedGoalType;
  const nextWaterGoal = sanitizeWaterGoal(payload.waterGoalMl);
  const nextTargetWeight =
    payload.targetWeightKg === null
      ? null
      : sanitizeTargetWeight(payload.targetWeightKg);

  const dateKey = isValidISODate(payload.todayISO) ? payload.todayISO : null;
  const nextGoalByDate = dateKey
    ? { ...prev.goalByDate, [dateKey]: nextGoal }
    : prev.goalByDate;
  const nextWeightsByDate = dateKey
    ? { ...prev.weightsByDate, [dateKey]: round1(payload.profile.weightKg) }
    : prev.weightsByDate;
  const nextDayModeByDate: Record<string, DayMacroMode> =
    dateKey && payload.startAsTrainingDay
      ? { ...prev.dayModeByDate, [dateKey]: "training" }
      : prev.dayModeByDate;

  return {
    ...prev,
    goal: nextGoal,
    plannedGoalType: nextPlannedGoalType,
    profile: payload.profile,
    goalByDate: nextGoalByDate,
    weightsByDate: nextWeightsByDate,
    targetWeightKg: nextTargetWeight,
    waterGoalMl: nextWaterGoal,
    dayModeByDate: nextDayModeByDate,
    hasCompletedOnboarding: true,
    isSampleData: false,
    clearedByUser: true,
  };
}
