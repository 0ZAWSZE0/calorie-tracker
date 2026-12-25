import type { LanguageCode, MealCategory } from "../types/tracker";
import {
  FOOD_GROUPS,
  RAW_FOOD_DATABASE,
  type FoodDataSource,
  type FoodGroup,
  type FoodState,
  type Per100gNutrition,
} from "./foodDatabase";
import { getFoodMicrosPer100g } from "./foodMeta";

export { FOOD_GROUPS, type FoodDataSource, type FoodGroup, type FoodState, type Per100gNutrition };

export interface StarterFoodItem {
  id: string;
  name: Record<LanguageCode, string>;
  serving: Record<LanguageCode, string>;
  servingUnit: Record<LanguageCode, string>;
  defaultServingG: number;
  category: MealCategory;
  group: FoodGroup;
  state: FoodState;
  source: FoodDataSource;
  per100g: Per100gNutrition;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  sodiumMg?: number;
  tags: readonly string[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export const STARTER_FOOD_LIBRARY: readonly StarterFoodItem[] = RAW_FOOD_DATABASE.map(
  (raw) => {
    const ratio = raw.defaultServingG / 100;
    const isDrink = raw.state === "drink";
    const unitEn = isDrink ? "ml" : "g";
    const unitZh = isDrink ? "毫升" : "克";
    const micros = getFoodMicrosPer100g(raw.id);
    const fiberPer100g = raw.per100g.fiberG ?? micros?.fiberG;
    const sodiumPer100g = raw.per100g.sodiumMg ?? micros?.sodiumMg;
    const per100g: Per100gNutrition = {
      ...raw.per100g,
      ...(typeof fiberPer100g === "number" ? { fiberG: fiberPer100g } : {}),
      ...(typeof sodiumPer100g === "number" ? { sodiumMg: sodiumPer100g } : {}),
    };
    return {
      id: raw.id,
      name: raw.name,
      serving: {
        en: `${raw.servingUnit.en} (${raw.defaultServingG}${unitEn})`,
        "zh-CN": `${raw.servingUnit["zh-CN"]}（${raw.defaultServingG} ${unitZh}）`,
      },
      servingUnit: raw.servingUnit,
      defaultServingG: raw.defaultServingG,
      category: raw.category,
      group: raw.group,
      state: raw.state,
      source: raw.source,
      per100g,
      calories: Math.max(1, Math.round(per100g.calories * ratio)),
      proteinG: round1(per100g.proteinG * ratio),
      carbsG: round1(per100g.carbsG * ratio),
      fatG: round1(per100g.fatG * ratio),
      ...(typeof fiberPer100g === "number" ? { fiberG: round1(fiberPer100g * ratio) } : {}),
      ...(typeof sodiumPer100g === "number" ? { sodiumMg: Math.round(sodiumPer100g * ratio) } : {}),
      tags: raw.tags,
    };
  }
);

export const SERVING_MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

export interface ScaledFoodValues {
  name: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  sodiumMg?: number;
  grams: number;
  multiplier: number;
}

/** Scales a food item's calories and macros by an exact gram/ml weight. */
export function scaleFoodByGrams(
  item: StarterFoodItem,
  grams: number,
  langCode: LanguageCode
): ScaledFoodValues {
  const safeGrams =
    Number.isFinite(grams) && grams > 0 ? Math.min(3000, Math.round(grams)) : item.defaultServingG;
  const ratio = safeGrams / 100;
  const unit = item.state === "drink" ? "ml" : "g";
  const baseName = item.name[langCode];
  return {
    name: `${baseName} (${safeGrams}${unit})`,
    calories: Math.max(1, Math.round(item.per100g.calories * ratio)),
    proteinG: round1(item.per100g.proteinG * ratio),
    carbsG: round1(item.per100g.carbsG * ratio),
    fatG: round1(item.per100g.fatG * ratio),
    ...(typeof item.per100g.fiberG === "number"
      ? { fiberG: round1(item.per100g.fiberG * ratio) }
      : {}),
    ...(typeof item.per100g.sodiumMg === "number"
      ? { sodiumMg: Math.round(item.per100g.sodiumMg * ratio) }
      : {}),
    grams: safeGrams,
    multiplier: round1(safeGrams / item.defaultServingG),
  };
}

/** Scales a starter food's calories and macros by a serving multiplier. */
export function scaleStarterFood(
  item: StarterFoodItem,
  multiplier: number,
  langCode: LanguageCode
): ScaledFoodValues {
  const safeMult = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
  const baseName = item.name[langCode];
  return {
    name: safeMult === 1 ? baseName : `${baseName} ×${safeMult}`,
    calories: Math.max(1, Math.round(item.calories * safeMult)),
    proteinG: round1(item.proteinG * safeMult),
    carbsG: round1(item.carbsG * safeMult),
    fatG: round1(item.fatG * safeMult),
    ...(typeof item.fiberG === "number" ? { fiberG: round1(item.fiberG * safeMult) } : {}),
    ...(typeof item.sodiumMg === "number" ? { sodiumMg: Math.round(item.sodiumMg * safeMult) } : {}),
    grams: Math.round(item.defaultServingG * safeMult),
    multiplier: safeMult,
  };
}

/** Searches the bilingual Chinese food database across names, pinyin/tags, category, and food group. */
export function searchFoodLibrary(
  query: string,
  categoryFilter: MealCategory | "All",
  langCode: LanguageCode,
  groupFilter: FoodGroup | "All" = "All"
): StarterFoodItem[] {
  const normalizedQuery = query.trim().toLowerCase();

  let candidates = STARTER_FOOD_LIBRARY;
  if (categoryFilter !== "All") {
    candidates = candidates.filter((item) => item.category === categoryFilter);
  }
  if (groupFilter !== "All") {
    candidates = candidates.filter((item) => item.group === groupFilter);
  }

  if (!normalizedQuery) {
    return [...candidates];
  }

  const scored: Array<{ item: StarterFoodItem; score: number }> = [];
  for (const item of candidates) {
    const primaryName = item.name[langCode].toLowerCase();
    const otherName = item.name[langCode === "en" ? "zh-CN" : "en"].toLowerCase();
    const servingText = `${item.serving.en} ${item.serving["zh-CN"]}`.toLowerCase();
    const tagHit = item.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery));

    let score = -1;
    if (primaryName.startsWith(normalizedQuery)) {
      score = 0;
    } else if (primaryName.includes(normalizedQuery)) {
      score = 1;
    } else if (otherName.includes(normalizedQuery)) {
      score = 2;
    } else if (tagHit) {
      score = 3;
    } else if (servingText.includes(normalizedQuery)) {
      score = 4;
    }

    if (score >= 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.map((entry) => entry.item);
}
