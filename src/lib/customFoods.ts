import { MEAL_CATEGORIES, type CustomFoodItem, type RecipeIngredient } from "../types/tracker";
import type { StarterFoodItem } from "./foodLibrary";

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function sanitizeCustomFoods(raw: unknown): CustomFoodItem[] {
  if (!Array.isArray(raw)) return [];
  const clean: CustomFoodItem[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Partial<CustomFoodItem>;
    const id = typeof entry.id === "string" && entry.id.trim() ? entry.id.trim() : "";
    const name = typeof entry.name === "string" ? entry.name.trim() : "";
    if (!id || !name || seen.has(id)) continue;
    const category =
      entry.category && MEAL_CATEGORIES.includes(entry.category) ? entry.category : "Lunch";
    const defaultServingG =
      typeof entry.defaultServingG === "number" &&
      Number.isFinite(entry.defaultServingG) &&
      entry.defaultServingG > 0
        ? Math.min(3000, Math.round(entry.defaultServingG))
        : 100;
    const p = entry.per100g;
    if (!p || typeof p !== "object") continue;
    const calories =
      typeof p.calories === "number" && Number.isFinite(p.calories) && p.calories >= 0
        ? Math.min(1000, Math.round(p.calories))
        : -1;
    if (calories < 0) continue;

    seen.add(id);
    clean.push({
      id,
      name,
      servingLabel:
        typeof entry.servingLabel === "string" && entry.servingLabel.trim()
          ? entry.servingLabel.trim()
          : "1 serving",
      defaultServingG,
      category,
      per100g: {
        calories,
        proteinG:
          typeof p.proteinG === "number" && Number.isFinite(p.proteinG) && p.proteinG >= 0
            ? round1(Math.min(100, p.proteinG))
            : 0,
        carbsG:
          typeof p.carbsG === "number" && Number.isFinite(p.carbsG) && p.carbsG >= 0
            ? round1(Math.min(100, p.carbsG))
            : 0,
        fatG:
          typeof p.fatG === "number" && Number.isFinite(p.fatG) && p.fatG >= 0
            ? round1(Math.min(100, p.fatG))
            : 0,
        ...(typeof p.fiberG === "number" && Number.isFinite(p.fiberG) && p.fiberG >= 0
          ? { fiberG: round1(Math.min(200, p.fiberG)) }
          : {}),
        ...(typeof p.sodiumMg === "number" && Number.isFinite(p.sodiumMg) && p.sodiumMg >= 0
          ? { sodiumMg: Math.round(Math.min(20000, p.sodiumMg)) }
          : {}),
      },
      isRecipe: Boolean(entry.isRecipe),
      servings:
        typeof entry.servings === "number" && Number.isFinite(entry.servings) && entry.servings >= 1
          ? Math.round(entry.servings)
          : undefined,
      ingredients: Array.isArray(entry.ingredients) ? entry.ingredients : undefined,
      createdAt:
        typeof entry.createdAt === "string" && entry.createdAt
          ? entry.createdAt
          : new Date().toISOString(),
    });
  }

  return clean;
}

/** Computes total, per-serving weight, and per-100g macros/micros for a multi-ingredient recipe. */
export function calculateRecipeSummary(
  ingredients: ReadonlyArray<RecipeIngredient>,
  servings: number
): {
  totalGrams: number;
  servingGrams: number;
  perServingCalories: number;
  perServingProteinG: number;
  perServingCarbsG: number;
  perServingFatG: number;
  perServingFiberG?: number;
  perServingSodiumMg?: number;
  per100g: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG?: number;
    sodiumMg?: number;
  };
} {
  const safeServings =
    Number.isFinite(servings) && servings >= 1 ? Math.round(servings) : 1;

  let totalGrams = 0;
  let totalCal = 0;
  let totalP = 0;
  let totalC = 0;
  let totalF = 0;
  let totalFiber = 0;
  let totalSodium = 0;
  let hasFiber = false;
  let hasSodium = false;

  for (const ing of ingredients) {
    totalGrams += Math.max(0, ing.grams);
    totalCal += Math.max(0, ing.calories);
    totalP += Math.max(0, ing.proteinG);
    totalC += Math.max(0, ing.carbsG);
    totalF += Math.max(0, ing.fatG);
    if (typeof ing.fiberG === "number" && Number.isFinite(ing.fiberG)) {
      totalFiber += Math.max(0, ing.fiberG);
      hasFiber = true;
    }
    if (typeof ing.sodiumMg === "number" && Number.isFinite(ing.sodiumMg)) {
      totalSodium += Math.max(0, ing.sodiumMg);
      hasSodium = true;
    }
  }

  const safeTotalGrams = totalGrams > 0 ? totalGrams : 100;
  const factor = 100 / safeTotalGrams;

  return {
    totalGrams: Math.round(totalGrams),
    servingGrams: Math.max(1, Math.round(safeTotalGrams / safeServings)),
    perServingCalories: Math.max(1, Math.round(totalCal / safeServings)),
    perServingProteinG: round1(totalP / safeServings),
    perServingCarbsG: round1(totalC / safeServings),
    perServingFatG: round1(totalF / safeServings),
    ...(hasFiber ? { perServingFiberG: round1(totalFiber / safeServings) } : {}),
    ...(hasSodium ? { perServingSodiumMg: Math.round(totalSodium / safeServings) } : {}),
    per100g: {
      calories: Math.max(1, Math.round(totalCal * factor)),
      proteinG: round1(totalP * factor),
      carbsG: round1(totalC * factor),
      fatG: round1(totalF * factor),
      ...(hasFiber ? { fiberG: round1(totalFiber * factor) } : {}),
      ...(hasSodium ? { sodiumMg: Math.round(totalSodium * factor) } : {}),
    },
  };
}

/** Converts a user CustomFoodItem into the StarterFoodItem shape for FoodLibraryModal & QuickParse. */
export function customFoodToStarterItem(food: CustomFoodItem): StarterFoodItem {
  const ratio = food.defaultServingG / 100;
  return {
    id: food.id,
    name: { en: food.name, "zh-CN": food.name },
    serving: {
      en: `${food.servingLabel} (${food.defaultServingG}g)`,
      "zh-CN": `${food.servingLabel}（${food.defaultServingG} 克）`,
    },
    servingUnit: { en: food.servingLabel, "zh-CN": food.servingLabel },
    defaultServingG: food.defaultServingG,
    category: food.category,
    group: food.isRecipe ? "dishes" : "snacks",
    state: food.isRecipe ? "dish" : "ready",
    source: "EST-DISH",
    per100g: food.per100g,
    calories: Math.max(1, Math.round(food.per100g.calories * ratio)),
    proteinG: round1(food.per100g.proteinG * ratio),
    carbsG: round1(food.per100g.carbsG * ratio),
    fatG: round1(food.per100g.fatG * ratio),
    ...(typeof food.per100g.fiberG === "number"
      ? { fiberG: round1(food.per100g.fiberG * ratio) }
      : {}),
    ...(typeof food.per100g.sodiumMg === "number"
      ? { sodiumMg: Math.round(food.per100g.sodiumMg * ratio) }
      : {}),
    tags: ["custom", "自定义", food.isRecipe ? "recipe" : "food"],
  };
}
