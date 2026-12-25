import type { FitnessGoal, MacroNutrients, MacroTargets } from "../types/tracker";
import type { TranslationKey } from "./i18n";

export const MAX_MACRO_GRAMS = 1000;
export const MAX_FIBER_GRAMS = 200;
export const MAX_SODIUM_MG = 20000;
export const DEFAULT_FIBER_TARGET_G = 28;
export const WHO_SODIUM_LIMIT_MG = 2000;

export interface MacroTotals {
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sodiumMg: number;
  hasAnyMacros: boolean;
  hasAnyMicros: boolean;
}

function roundMacro(value: number): number {
  return Math.round(value * 10) / 10;
}

function isValidMacroNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= MAX_MACRO_GRAMS
  );
}

function isValidFiberNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= MAX_FIBER_GRAMS
  );
}

function isValidSodiumNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= MAX_SODIUM_MG
  );
}

/** Keeps only valid optional macro/micro values (grams to 1 decimal, sodium integer mg). */
export function sanitizeOptionalMacros(raw: MacroNutrients | null | undefined): MacroNutrients {
  if (!raw || typeof raw !== "object") return {};
  const clean: MacroNutrients = {};
  if (isValidMacroNumber(raw.proteinG)) clean.proteinG = roundMacro(raw.proteinG);
  if (isValidMacroNumber(raw.carbsG)) clean.carbsG = roundMacro(raw.carbsG);
  if (isValidMacroNumber(raw.fatG)) clean.fatG = roundMacro(raw.fatG);
  if (isValidFiberNumber(raw.fiberG)) clean.fiberG = roundMacro(raw.fiberG);
  if (isValidSodiumNumber(raw.sodiumMg)) clean.sodiumMg = Math.round(raw.sodiumMg);
  return clean;
}

/** Parses optional string inputs for protein, carbs, fat (g), fiber (g), and sodium (mg). */
export function parseMacroInputs(
  proteinInput: string,
  carbsInput: string,
  fatInput: string,
  fiberInput = "",
  sodiumInput = ""
): { macros: MacroNutrients; errorKey: TranslationKey | "" } {
  const fields: ReadonlyArray<{ key: "proteinG" | "carbsG" | "fatG"; raw: string }> = [
    { key: "proteinG", raw: proteinInput.trim() },
    { key: "carbsG", raw: carbsInput.trim() },
    { key: "fatG", raw: fatInput.trim() },
  ];

  const macros: MacroNutrients = {};
  for (const field of fields) {
    if (!field.raw) continue;
    const parsed = Number(field.raw);
    if (!isValidMacroNumber(parsed)) {
      return { macros: {}, errorKey: "errorMacroRange" };
    }
    macros[field.key] = roundMacro(parsed);
  }

  const rawFiber = fiberInput.trim();
  if (rawFiber) {
    const parsedFiber = Number(rawFiber);
    if (!isValidFiberNumber(parsedFiber)) {
      return { macros: {}, errorKey: "errorFiberRange" };
    }
    macros.fiberG = roundMacro(parsedFiber);
  }

  const rawSodium = sodiumInput.trim();
  if (rawSodium) {
    const parsedSodium = Number(rawSodium);
    if (!isValidSodiumNumber(parsedSodium)) {
      return { macros: {}, errorKey: "errorSodiumRange" };
    }
    macros.sodiumMg = Math.round(parsedSodium);
  }

  return { macros, errorKey: "" };
}

/** Returns true when at least one P/C/F macro field is provided. */
export function hasMacroValues(item: MacroNutrients | null | undefined): boolean {
  if (!item) return false;
  return (
    typeof item.proteinG === "number" ||
    typeof item.carbsG === "number" ||
    typeof item.fatG === "number"
  );
}

/** Aggregates optional macros, fiber, and sodium across a list of meal entries. */
export function sumDayMacros(entries: ReadonlyArray<MacroNutrients> | undefined): MacroTotals {
  if (!Array.isArray(entries) || entries.length === 0) {
    return {
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
      fiberG: 0,
      sodiumMg: 0,
      hasAnyMacros: false,
      hasAnyMicros: false,
    };
  }

  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fiber = 0;
  let sodium = 0;
  let hasAnyMacros = false;
  let hasAnyMicros = false;

  for (const entry of entries) {
    if (typeof entry.proteinG === "number" && Number.isFinite(entry.proteinG)) {
      protein += entry.proteinG;
      hasAnyMacros = true;
    }
    if (typeof entry.carbsG === "number" && Number.isFinite(entry.carbsG)) {
      carbs += entry.carbsG;
      hasAnyMacros = true;
    }
    if (typeof entry.fatG === "number" && Number.isFinite(entry.fatG)) {
      fat += entry.fatG;
      hasAnyMacros = true;
    }
    if (typeof entry.fiberG === "number" && Number.isFinite(entry.fiberG)) {
      fiber += entry.fiberG;
      hasAnyMicros = true;
    }
    if (typeof entry.sodiumMg === "number" && Number.isFinite(entry.sodiumMg)) {
      sodium += entry.sodiumMg;
      hasAnyMicros = true;
    }
  }

  return {
    proteinG: roundMacro(protein),
    carbsG: roundMacro(carbs),
    fatG: roundMacro(fat),
    fiberG: roundMacro(fiber),
    sodiumMg: Math.round(sodium),
    hasAnyMacros,
    hasAnyMicros,
  };
}

/**
 * Estimates daily protein, carb, and fat gram targets from calorie target,
 * optional body weight, and fitness goal (protein/carbs = 4 kcal/g, fat = 9 kcal/g).
 */
export function calculateMacroTargets(
  targetCalories: number,
  weightKg?: number,
  goal?: FitnessGoal | ""
): MacroTargets {
  const safeCalories = Math.max(200, Math.min(10000, Math.round(targetCalories)));

  let proteinG: number;
  if (typeof weightKg === "number" && Number.isFinite(weightKg) && weightKg > 0) {
    const perKg =
      goal === "loseFast" || goal === "loseMild" || goal === "gainMild" || goal === "gainFast"
        ? 1.8
        : 1.5;
    const minProtein = Math.round((safeCalories * 0.15) / 4);
    const maxProtein = Math.round((safeCalories * 0.4) / 4);
    proteinG = Math.max(minProtein, Math.min(maxProtein, Math.round(weightKg * perKg)));
  } else {
    proteinG = Math.round((safeCalories * 0.25) / 4);
  }

  const fatG = Math.max(20, Math.round((safeCalories * 0.25) / 9));
  const remainingCalories = safeCalories - proteinG * 4 - fatG * 9;
  const carbsG = Math.max(0, Math.round(remainingCalories / 4));

  return { proteinG, carbsG, fatG };
}

export type ProteinDensityRating = "high" | "good" | "low";

export interface NutritionLabelCheck {
  macroCalories: number;
  diffKcal: number;
  isMismatch: boolean;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  proteinDensity: number | null;
  proteinRating: ProteinDensityRating | null;
}

/** Grams of protein per 100 kcal (rounded to 1 decimal place). */
export function calculateProteinDensity(
  proteinG: number | undefined,
  calories: number
): number | null {
  if (
    typeof proteinG !== "number" ||
    !Number.isFinite(proteinG) ||
    proteinG < 0 ||
    !Number.isFinite(calories) ||
    calories <= 0
  ) {
    return null;
  }
  return roundMacro((proteinG / calories) * 100);
}

/** Classifies protein efficiency: ≥10 g/100kcal high, ≥5 good, <5 low. */
export function classifyProteinDensity(density: number): ProteinDensityRating {
  if (density >= 10) return "high";
  if (density >= 5) return "good";
  return "low";
}

/** Computes macro kcal split, mismatch warning (>20% & >40 kcal), and protein efficiency. */
export function analyzeNutritionLabel(
  calories: number,
  macros: MacroNutrients
): NutritionLabelCheck {
  const proteinG = typeof macros.proteinG === "number" && macros.proteinG >= 0 ? macros.proteinG : 0;
  const carbsG = typeof macros.carbsG === "number" && macros.carbsG >= 0 ? macros.carbsG : 0;
  const fatG = typeof macros.fatG === "number" && macros.fatG >= 0 ? macros.fatG : 0;

  const pCal = proteinG * 4;
  const cCal = carbsG * 4;
  const fCal = fatG * 9;
  const macroCalories = Math.round(pCal + cCal + fCal);

  const safeCalories = Number.isFinite(calories) && calories > 0 ? Math.round(calories) : 0;
  const diffKcal = safeCalories > 0 ? macroCalories - safeCalories : 0;
  const isMismatch =
    macroCalories > 0 &&
    safeCalories > 0 &&
    Math.abs(diffKcal) > Math.max(40, safeCalories * 0.2);

  const totalBasis = macroCalories > 0 ? macroCalories : 1;
  const proteinPct = macroCalories > 0 ? Math.round((pCal / totalBasis) * 100) : 0;
  const carbsPct = macroCalories > 0 ? Math.round((cCal / totalBasis) * 100) : 0;
  const fatPct = macroCalories > 0 ? Math.round((fCal / totalBasis) * 100) : 0;

  const proteinDensity = calculateProteinDensity(macros.proteinG, safeCalories);
  const proteinRating = proteinDensity !== null ? classifyProteinDensity(proteinDensity) : null;

  return {
    macroCalories,
    diffKcal,
    isMismatch,
    proteinPct,
    carbsPct,
    fatPct,
    proteinDensity,
    proteinRating,
  };
}

/** Shifts macro distribution on training days (higher carbs, lower fat; calories unchanged). */
export function applyMacroCycling(
  baseTargets: MacroTargets,
  mode: "rest" | "training"
): MacroTargets {
  if (mode !== "training") return baseTargets;
  const baseCalories = baseTargets.proteinG * 4 + baseTargets.carbsG * 4 + baseTargets.fatG * 9;
  const shiftKcal = Math.round(Math.min(baseCalories * 0.12, Math.max(0, baseTargets.fatG - 25) * 9));
  if (shiftKcal <= 0) return baseTargets;
  const fatReductionG = Math.round(shiftKcal / 9);
  const carbsBoostG = Math.round((fatReductionG * 9) / 4);
  return {
    proteinG: baseTargets.proteinG,
    carbsG: Math.max(0, baseTargets.carbsG + carbsBoostG),
    fatG: Math.max(20, baseTargets.fatG - fatReductionG),
  };
}

export interface MealDraftNumericStrings {
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  sodium: string;
}

/** Scales numeric draft strings by a portion factor while preserving empty/unparseable fields. */
export function scaleMealDraftValues(
  draft: MealDraftNumericStrings,
  factor: number
): MealDraftNumericStrings {
  if (!Number.isFinite(factor) || factor <= 0) return draft;

  const scaleField = (
    raw: string,
    opts: { min: number; max: number; round: "int" | "1dec"; strictPositive?: boolean }
  ): string => {
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return raw;
    if (opts.strictPositive ? n <= 0 : n < 0) return raw;
    const scaled =
      opts.round === "int" ? Math.round(n * factor) : Math.round(n * factor * 10) / 10;
    return String(Math.max(opts.min, Math.min(opts.max, scaled)));
  };

  return {
    calories: scaleField(draft.calories, { min: 1, max: 5000, round: "int", strictPositive: true }),
    protein: scaleField(draft.protein, { min: 0, max: MAX_MACRO_GRAMS, round: "1dec" }),
    carbs: scaleField(draft.carbs, { min: 0, max: MAX_MACRO_GRAMS, round: "1dec" }),
    fat: scaleField(draft.fat, { min: 0, max: MAX_MACRO_GRAMS, round: "1dec" }),
    fiber: scaleField(draft.fiber, { min: 0, max: MAX_FIBER_GRAMS, round: "1dec" }),
    sodium: scaleField(draft.sodium, { min: 0, max: MAX_SODIUM_MG, round: "int" }),
  };
}
