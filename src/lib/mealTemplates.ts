import {
  MEAL_CATEGORIES,
  type MealComboItem,
  type MealEntry,
  type SavedMealCombo,
} from "../types/tracker";
import { sanitizeOptionalMacros, sumDayMacros, type MacroTotals } from "./macros";

export interface ComboNutritionSummary extends MacroTotals {
  totalCalories: number;
  itemCount: number;
}

export function sanitizeSavedMeals(rawMeals: unknown): SavedMealCombo[] {
  if (!Array.isArray(rawMeals)) return [];
  const clean: SavedMealCombo[] = [];
  const seenIds = new Set<string>();

  for (const item of rawMeals) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Partial<SavedMealCombo>;
    const name = typeof candidate.name === "string" ? candidate.name.trim() : "";
    if (!name || !Array.isArray(candidate.items)) continue;

    const validItems: MealComboItem[] = [];
    for (const rawSub of candidate.items) {
      if (!rawSub || typeof rawSub !== "object") continue;
      const sub = rawSub as Partial<MealComboItem>;
      const subName = typeof sub.name === "string" ? sub.name.trim() : "";
      const calories =
        typeof sub.calories === "number" && Number.isFinite(sub.calories)
          ? Math.round(sub.calories)
          : 0;
      if (
        !subName ||
        calories < 1 ||
        calories > 5000 ||
        !sub.category ||
        !MEAL_CATEGORIES.includes(sub.category)
      ) {
        continue;
      }
      validItems.push({
        name: subName,
        calories,
        category: sub.category,
        ...sanitizeOptionalMacros(sub),
      });
    }

    if (validItems.length === 0) continue;
    const id =
      typeof candidate.id === "string" && candidate.id && !seenIds.has(candidate.id)
        ? candidate.id
        : `combo-${clean.length}`;
    seenIds.add(id);

    clean.push({
      id,
      name,
      items: validItems,
      createdAt:
        typeof candidate.createdAt === "string" && candidate.createdAt
          ? candidate.createdAt
          : new Date().toISOString(),
    });
  }

  return clean;
}

export function summarizeComboNutrition(combo: SavedMealCombo): ComboNutritionSummary {
  const totalCalories = combo.items.reduce((sum, item) => sum + item.calories, 0);
  const macros = sumDayMacros(combo.items);
  return {
    totalCalories,
    itemCount: combo.items.length,
    ...macros,
  };
}

export function buildComboFromEntries(
  name: string,
  entries: ReadonlyArray<MealEntry>,
  createId: () => string,
  createdAt = new Date().toISOString()
): SavedMealCombo | null {
  const trimmed = name.trim();
  if (!trimmed || entries.length === 0) {
    return null;
  }

  return {
    id: createId(),
    name: trimmed,
    createdAt,
    items: entries.map((entry) => ({
      name: entry.name.trim(),
      calories: Math.round(entry.calories),
      category: entry.category,
      ...sanitizeOptionalMacros(entry),
    })),
  };
}

export function cloneComboToMealEntries(
  combo: SavedMealCombo,
  createId: () => string,
  createdAt = new Date().toISOString()
): MealEntry[] {
  return combo.items.map((item) => ({
    id: createId(),
    name: item.name.trim(),
    calories: Math.round(item.calories),
    category: item.category,
    createdAt,
    ...sanitizeOptionalMacros(item),
  }));
}
