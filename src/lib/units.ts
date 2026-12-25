import type { UnitSystem } from "../types/tracker";

export const KG_TO_LB = 2.2046226218;
export const CM_TO_IN = 0.3937007874;
export const ML_PER_FL_OZ = 29.5735295625;
export const IMPERIAL_WATER_STEP_ML = 237; // ~8 fl oz
export const IMPERIAL_WATER_DOUBLE_STEP_ML = 473; // ~16 fl oz

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function kgToDisplayWeight(kg: number, unitSystem: UnitSystem): number {
  if (!Number.isFinite(kg)) return 0;
  return unitSystem === "imperial" ? round1(kg * KG_TO_LB) : round1(kg);
}

export function displayWeightToKg(value: number, unitSystem: UnitSystem): number {
  if (!Number.isFinite(value)) return Number.NaN;
  return unitSystem === "imperial" ? round1(value / KG_TO_LB) : round1(value);
}

export function cmToDisplayLength(cm: number, unitSystem: UnitSystem): number {
  if (!Number.isFinite(cm)) return 0;
  return unitSystem === "imperial" ? round1(cm * CM_TO_IN) : round1(cm);
}

export function displayLengthToCm(value: number, unitSystem: UnitSystem): number {
  if (!Number.isFinite(value)) return Number.NaN;
  return unitSystem === "imperial" ? round1(value / CM_TO_IN) : round1(value);
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  if (!Number.isFinite(cm) || cm <= 0) return { feet: 0, inches: 0 };
  const totalInches = cm * CM_TO_IN;
  let feet = Math.floor(totalInches / 12);
  let inches = round1(totalInches - feet * 12);
  if (inches >= 12) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  if (!Number.isFinite(feet) && !Number.isFinite(inches)) return Number.NaN;
  const f = Number.isFinite(feet) ? feet : 0;
  const inc = Number.isFinite(inches) ? inches : 0;
  const totalInches = f * 12 + inc;
  if (totalInches <= 0) return Number.NaN;
  return round1(totalInches / CM_TO_IN);
}

export function mlToDisplayWater(ml: number, unitSystem: UnitSystem): number {
  if (!Number.isFinite(ml)) return 0;
  return unitSystem === "imperial" ? Math.round(ml / ML_PER_FL_OZ) : Math.round(ml);
}

export function displayWaterToMl(value: number, unitSystem: UnitSystem): number {
  if (!Number.isFinite(value)) return Number.NaN;
  return unitSystem === "imperial" ? Math.round(value * ML_PER_FL_OZ) : Math.round(value);
}

export function getWaterStepMl(unitSystem: UnitSystem): number {
  return unitSystem === "imperial" ? IMPERIAL_WATER_STEP_ML : 250;
}

export function getWaterDoubleStepMl(unitSystem: UnitSystem): number {
  return unitSystem === "imperial" ? IMPERIAL_WATER_DOUBLE_STEP_ML : 500;
}

export function formatWaterCompact(ml: number, unitSystem: UnitSystem): string {
  const val = mlToDisplayWater(ml, unitSystem);
  return unitSystem === "imperial" ? `${val} oz` : `${val} ml`;
}

export function getWeightUnitLabel(unitSystem: UnitSystem, metricLabel: string): string {
  return unitSystem === "imperial" ? "lb" : metricLabel;
}

export function getLengthUnitLabel(unitSystem: UnitSystem): string {
  return unitSystem === "imperial" ? "in" : "cm";
}

export function getWaterUnitLabel(unitSystem: UnitSystem): string {
  return unitSystem === "imperial" ? "fl oz" : "ml";
}
