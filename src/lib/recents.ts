import {
  MEAL_CATEGORIES,
  type FavoriteFood,
  type MacroNutrients,
  type MealCategory,
  type MealEntry,
  type QuickFoodSuggestion,
} from "../types/tracker";
import { sanitizeOptionalMacros } from "./macros";

export function normalizeFoodKey(name: string, category: MealCategory): string {
  return `${name.trim().toLowerCase()}|${category}`;
}

export function isFavoriteMatch(
  favorites: FavoriteFood[],
  name: string,
  category: MealCategory
): boolean {
  const key = normalizeFoodKey(name, category);
  return favorites.some((fav) => normalizeFoodKey(fav.name, fav.category) === key);
}

export function sanitizeFavoriteFoods(rawFavorites: unknown): FavoriteFood[] {
  if (!Array.isArray(rawFavorites)) return [];
  const seen = new Set<string>();
  const clean: FavoriteFood[] = [];

  for (const item of rawFavorites) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Partial<FavoriteFood>;
    const name = typeof candidate.name === "string" ? candidate.name.trim() : "";
    const calories =
      typeof candidate.calories === "number" && Number.isFinite(candidate.calories)
        ? Math.round(candidate.calories)
        : 0;
    const category = candidate.category;

    if (
      !name ||
      calories < 1 ||
      calories > 5000 ||
      !category ||
      !MEAL_CATEGORIES.includes(category)
    ) {
      continue;
    }

    const key = normalizeFoodKey(name, category);
    if (seen.has(key)) continue;
    seen.add(key);

    clean.push({
      id: typeof candidate.id === "string" && candidate.id ? candidate.id : `fav-${key}`,
      name,
      calories,
      category,
      createdAt:
        typeof candidate.createdAt === "string" && candidate.createdAt
          ? candidate.createdAt
          : new Date().toISOString(),
      ...sanitizeOptionalMacros(candidate),
    });
  }

  return clean;
}

export function toggleFavoriteFoodList(
  favorites: FavoriteFood[],
  food: { name: string; calories: number; category: MealCategory } & MacroNutrients,
  createId: () => string
): FavoriteFood[] {
  const trimmedName = food.name.trim();
  if (!trimmedName) return favorites;

  const targetKey = normalizeFoodKey(trimmedName, food.category);
  const exists = favorites.some(
    (item) => normalizeFoodKey(item.name, item.category) === targetKey
  );

  if (exists) {
    return favorites.filter(
      (item) => normalizeFoodKey(item.name, item.category) !== targetKey
    );
  }

  const nextItem: FavoriteFood = {
    id: createId(),
    name: trimmedName,
    calories: Math.round(food.calories),
    category: food.category,
    createdAt: new Date().toISOString(),
    ...sanitizeOptionalMacros(food),
  };
  return [nextItem, ...favorites];
}

export function buildQuickFoodSuggestions(
  entriesByDate: Record<string, MealEntry[]>,
  favoriteFoods: FavoriteFood[],
  maxTotal = 10
): QuickFoodSuggestion[] {
  const seen = new Set<string>();
  const suggestions: QuickFoodSuggestion[] = [];

  for (const fav of favoriteFoods) {
    const key = normalizeFoodKey(fav.name, fav.category);
    if (seen.has(key)) continue;
    seen.add(key);
    suggestions.push({
      key,
      name: fav.name,
      calories: fav.calories,
      category: fav.category,
      isFavorite: true,
      ...sanitizeOptionalMacros(fav),
    });
    if (suggestions.length >= maxTotal) {
      return suggestions;
    }
  }

  const sortedDates = Object.keys(entriesByDate).sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  for (const dateKey of sortedDates) {
    const dayEntries = entriesByDate[dateKey];
    if (!Array.isArray(dayEntries)) continue;

    for (let i = dayEntries.length - 1; i >= 0; i -= 1) {
      const entry = dayEntries[i];
      const key = normalizeFoodKey(entry.name, entry.category);
      if (seen.has(key)) continue;
      seen.add(key);
      suggestions.push({
        key,
        name: entry.name,
        calories: entry.calories,
        category: entry.category,
        isFavorite: false,
        ...sanitizeOptionalMacros(entry),
      });
      if (suggestions.length >= maxTotal) {
        return suggestions;
      }
    }
  }

  return suggestions;
}
