(function (root) {
  const SEX_OFFSETS = {
    male: 5,
    female: -161,
  };

  const ACTIVITY_LEVELS = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    extra: 1.9,
  };

  const GOAL_PLANS = {
    loseFast: -500,
    loseMild: -300,
    maintain: 0,
    gainMild: 250,
    gainFast: 450,
  };

  const SAFETY_FLOORS = {
    male: 1500,
    female: 1200,
  };

  const LIMITS = {
    age: { min: 15, max: 100 },
    heightCm: { min: 100, max: 250 },
    weightKg: { min: 30, max: 250 },
  };

  function isFiniteInRange(value, min, max) {
    return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
  }

  function validateProfile(profile) {
    if (!profile || typeof profile !== "object") {
      return "errorPlanProfileInvalid";
    }
    if (!Object.prototype.hasOwnProperty.call(SEX_OFFSETS, profile.sex)) {
      return "errorPlanSexInvalid";
    }
    if (!isFiniteInRange(profile.age, LIMITS.age.min, LIMITS.age.max) || !Number.isInteger(profile.age)) {
      return "errorPlanAgeRange";
    }
    if (!isFiniteInRange(profile.heightCm, LIMITS.heightCm.min, LIMITS.heightCm.max)) {
      return "errorPlanHeightRange";
    }
    if (!isFiniteInRange(profile.weightKg, LIMITS.weightKg.min, LIMITS.weightKg.max)) {
      return "errorPlanWeightRange";
    }
    if (!Object.prototype.hasOwnProperty.call(ACTIVITY_LEVELS, profile.activity)) {
      return "errorPlanActivityInvalid";
    }
    if (!Object.prototype.hasOwnProperty.call(GOAL_PLANS, profile.goal)) {
      return "errorPlanGoalInvalid";
    }
    return "";
  }

  /**
   * Computes BMR (Mifflin-St Jeor), maintenance TDEE, and daily calorie limit for a goal.
   */
  function calculateCaloriePlan(profile) {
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
    };
  }

  root.CaloriePlanner = {
    ACTIVITY_LEVELS,
    GOAL_PLANS,
    LIMITS,
    SAFETY_FLOORS,
    validateProfile,
    calculateCaloriePlan,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
