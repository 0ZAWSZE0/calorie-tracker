import type { FitnessGoal, MacroNutrients, MacroTargets } from "../types/tracker";
import type { TranslationKey } from "./i18n";

export const MAX_MACRO_GRAMS = 1000;

export interface MacroTotals {
  proteinG: number;
  carbsG: number;
  fatG: number;
  hasAnyMacros: boolean;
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

/** Keeps only valid optional macro gram values rounded to 1 decimal place. */
export function sanitizeOptionalMacros(raw: MacroNutrients | null | undefined): MacroNutrients {
  if (!raw || typeof raw !== "object") return {};
  const clean: MacroNutrients = {};
  if (isValidMacroNumber(raw.proteinG)) clean.proteinG = roundMacro(raw.proteinG);
  if (isValidMacroNumber(raw.carbsG)) clean.carbsG = roundMacro(raw.carbsG);
  if (isValidMacroNumber(raw.fatG)) clean.fatG = roundMacro(raw.fatG);
  return clean;
}

/** Parses optional string inputs for protein, carbs, and fat grams. */
export function parseMacroInputs(
  proteinInput: string,
  carbsInput: string,
  fatInput: string
): { macros: MacroNutrients; errorKey: TranslationKey | "" } {
  const fields: ReadonlyArray<{ key: keyof MacroNutrients; raw: string }> = [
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
  return { macros, errorKey: "" };
}

/** Returns true when at least one macro field is provided. */
export function hasMacroValues(item: MacroNutrients | null | undefined): boolean {
  if (!item) return false;
  return (
    typeof item.proteinG === "number" ||
    typeof item.carbsG === "number" ||
    typeof item.fatG === "number"
  );
}

/** Aggregates optional macros across a list of meal entries. */
export function sumDayMacros(entries: ReadonlyArray<MacroNutrients> | undefined): MacroTotals {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { proteinG: 0, carbsG: 0, fatG: 0, hasAnyMacros: false };
  }

  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let hasAnyMacros = false;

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
  }

  return {
    proteinG: roundMacro(protein),
    carbsG: roundMacro(carbs),
    fatG: roundMacro(fat),
    hasAnyMacros,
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
