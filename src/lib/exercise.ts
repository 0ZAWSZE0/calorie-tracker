import type { ExerciseEntry, LanguageCode } from "../types/tracker";
import { isValidISODate } from "./date";
import type { TranslationKey } from "./i18n";

export const DEFAULT_EXERCISE_WEIGHT_KG = 68;
export const MAX_EXERCISE_MINUTES = 600;
export const MAX_EXERCISE_KCAL = 4000;

export interface ExercisePreset {
  id: string;
  name: Record<LanguageCode, string>;
  minutes: number;
  met: number;
}

export const EXERCISE_PRESETS: readonly ExercisePreset[] = [
  {
    id: "walk-30",
    name: { en: "Brisk walk", "zh-CN": "快走" },
    minutes: 30,
    met: 3.8,
  },
  {
    id: "run-30",
    name: { en: "Jogging", "zh-CN": "慢跑" },
    minutes: 30,
    met: 7.5,
  },
  {
    id: "cycle-30",
    name: { en: "Cycling", "zh-CN": "骑行" },
    minutes: 30,
    met: 6.5,
  },
  {
    id: "strength-45",
    name: { en: "Strength training", "zh-CN": "力量训练" },
    minutes: 45,
    met: 5.0,
  },
  {
    id: "yoga-30",
    name: { en: "Yoga / Stretching", "zh-CN": "瑜伽拉伸" },
    minutes: 30,
    met: 2.8,
  },
];

/** Estimates calories burned using standard MET × body weight (kg) × hours. */
export function estimateExerciseCalories(
  met: number,
  minutes: number,
  weightKg?: number | null
): number {
  const safeWeight =
    typeof weightKg === "number" && Number.isFinite(weightKg) && weightKg >= 30 && weightKg <= 250
      ? weightKg
      : DEFAULT_EXERCISE_WEIGHT_KG;
  const kcal = Math.round(met * safeWeight * (minutes / 60));
  return Math.max(1, Math.min(MAX_EXERCISE_KCAL, kcal));
}

export function validateExerciseInput(
  name: string,
  minutes: number,
  caloriesBurned: number
): TranslationKey | "" {
  if (!name.trim()) {
    return "errorExerciseNameRequired";
  }
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > MAX_EXERCISE_MINUTES) {
    return "errorExerciseMinutesRange";
  }
  if (!Number.isFinite(caloriesBurned) || caloriesBurned < 1 || caloriesBurned > MAX_EXERCISE_KCAL) {
    return "errorExerciseCaloriesRange";
  }
  return "";
}

export function sumDayExerciseCalories(entries: ReadonlyArray<ExerciseEntry> | undefined): number {
  if (!Array.isArray(entries)) return 0;
  return entries.reduce((sum, item) => sum + (Number(item?.caloriesBurned) || 0), 0);
}

export function sanitizeExerciseByDate(rawMap: unknown): Record<string, ExerciseEntry[]> {
  if (!rawMap || typeof rawMap !== "object") return {};
  const clean: Record<string, ExerciseEntry[]> = {};

  for (const [dateKey, list] of Object.entries(rawMap)) {
    if (!isValidISODate(dateKey) || !Array.isArray(list)) continue;
    const valid: ExerciseEntry[] = [];
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const entry = item as Partial<ExerciseEntry>;
      const name = typeof entry.name === "string" ? entry.name.trim() : "";
      const minutes =
        typeof entry.minutes === "number" && Number.isFinite(entry.minutes)
          ? Math.round(entry.minutes)
          : 0;
      const caloriesBurned =
        typeof entry.caloriesBurned === "number" && Number.isFinite(entry.caloriesBurned)
          ? Math.round(entry.caloriesBurned)
          : 0;
      if (validateExerciseInput(name, minutes, caloriesBurned) !== "") {
        continue;
      }
      valid.push({
        id:
          typeof entry.id === "string" && entry.id
            ? entry.id
            : `ex-${dateKey}-${valid.length}`,
        name,
        minutes,
        caloriesBurned,
        createdAt:
          typeof entry.createdAt === "string" && entry.createdAt
            ? entry.createdAt
            : `${dateKey}T18:00:00.000Z`,
      });
    }
    if (valid.length > 0) {
      clean[dateKey] = valid;
    }
  }

  return clean;
}
