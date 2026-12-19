import type {
  ActivityLevel,
  FitnessGoal,
  MacroTargets,
  Sex,
  UserProfile,
} from "../types/tracker";
import type { TranslationKey } from "./i18n";
import { calculateMacroTargets } from "./macros";

export const SEX_OFFSETS: Record<Sex, number> = {
  male: 5,
  female: -161,
};

export const ACTIVITY_LEVELS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  extra: 1.9,
};

export const GOAL_PLANS: Record<FitnessGoal, number> = {
  loseFast: -500,
  loseMild: -300,
  maintain: 0,
  gainMild: 250,
  gainFast: 450,
};

export const SAFETY_FLOORS: Record<Sex, number> = {
  male: 1500,
  female: 1200,
};

export const PLANNER_LIMITS = {
  age: { min: 15, max: 100 },
  heightCm: { min: 100, max: 250 },
  weightKg: { min: 30, max: 250 },
} as const;

export interface CaloriePlanResult {
  errorKey: TranslationKey | "";
  bmr?: number;
  tdee?: number;
  targetCalories?: number;
  requestedOffset?: number;
  actualOffset?: number;
  safetyFloor?: number;
  safetyFloorApplied?: boolean;
  goal?: FitnessGoal;
  macroTargets?: MacroTargets;
}

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

export function validateProfile(profile: unknown): TranslationKey | "" {
  if (!profile || typeof profile !== "object") {
    return "errorPlanProfileInvalid";
  }
  const p = profile as Partial<UserProfile>;
  if (!p.sex || !Object.prototype.hasOwnProperty.call(SEX_OFFSETS, p.sex)) {
    return "errorPlanSexInvalid";
  }
  if (
    !isFiniteInRange(p.age, PLANNER_LIMITS.age.min, PLANNER_LIMITS.age.max) ||
    !Number.isInteger(p.age)
  ) {
    return "errorPlanAgeRange";
  }
  if (!isFiniteInRange(p.heightCm, PLANNER_LIMITS.heightCm.min, PLANNER_LIMITS.heightCm.max)) {
    return "errorPlanHeightRange";
  }
  if (!isFiniteInRange(p.weightKg, PLANNER_LIMITS.weightKg.min, PLANNER_LIMITS.weightKg.max)) {
    return "errorPlanWeightRange";
  }
  if (!p.activity || !Object.prototype.hasOwnProperty.call(ACTIVITY_LEVELS, p.activity)) {
    return "errorPlanActivityInvalid";
  }
  if (!p.goal || !Object.prototype.hasOwnProperty.call(GOAL_PLANS, p.goal)) {
    return "errorPlanGoalInvalid";
  }
  return "";
}

/**
 * Computes BMR (Mifflin-St Jeor), maintenance TDEE, and daily calorie limit for a goal.
 */
export function calculateCaloriePlan(profile: UserProfile): CaloriePlanResult {
  const errorKey = validateProfile(profile);
  if (errorKey) {
    return { errorKey };
  }

  const bmrRaw =
    10 * profile.weightKg +
    6.25 * profile.heightCm -
    5 * profile.age +
    SEX_OFFSETS[profile.sex];
  const bmr = Math.round(bmrRaw);
  const tdee = Math.round(bmrRaw * ACTIVITY_LEVELS[profile.activity]);
  const requestedOffset = GOAL_PLANS[profile.goal];
  const rawTarget = tdee + requestedOffset;
  const safetyFloor = SAFETY_FLOORS[profile.sex];

  let targetCalories = rawTarget;
  let safetyFloorApplied = false;

  if (requestedOffset < 0 && rawTarget < safetyFloor) {
    // Never raise a weight-loss target above maintenance when TDEE is already low.
    const clamped = Math.min(tdee, safetyFloor);
    if (clamped > rawTarget) {
      targetCalories = clamped;
      safetyFloorApplied = true;
    }
  }

  targetCalories = Math.max(200, Math.min(10000, Math.round(targetCalories)));

  return {
    errorKey: "",
    bmr,
    tdee,
    targetCalories,
    requestedOffset,
    actualOffset: targetCalories - tdee,
    safetyFloor,
    safetyFloorApplied,
    goal: profile.goal,
    macroTargets: calculateMacroTargets(targetCalories, profile.weightKg, profile.goal),
  };
}
