import type { LanguageCode, MealCategory } from "../types/tracker";
import { scaleFoodByGrams, scaleStarterFood, searchFoodLibrary, type StarterFoodItem } from "./foodLibrary";

export interface ParsedQuickMeal {
  item: StarterFoodItem;
  name: string;
  calories: number;
  category: MealCategory;
  proteinG: number;
  carbsG: number;
  fatG: number;
  grams: number;
}

const GRAM_UNIT_RE = /(\d+(?:\.\d+)?)\s*(?:g|克|ml|毫升)\b/i;
const COUNT_PREFIX_RE = /^(\d+(?:\.\d+)?)\s*(?:个|根|碗|杯|份|块|片|颗|勺|盘|套|只|x|×)?\s+(.+)$/i;
const COUNT_SUFFIX_RE = /^(.+?)\s+(\d+(?:\.\d+)?)\s*(?:个|根|碗|杯|份|块|片|颗|勺|盘|套|只)?$/i;
const COMPACT_COUNT_PREFIX_RE = /^(\d+(?:\.\d+)?)\s*(个|根|碗|杯|份|块|片|颗|勺|盘|套|只)(.+)$/;

function stripNumericQuery(input: string): {
  query: string;
  grams: number | null;
  multiplier: number | null;
} {
  const trimmed = input.trim();
  if (!trimmed) return { query: "", grams: null, multiplier: null };

  const gramMatch = GRAM_UNIT_RE.exec(trimmed);
  if (gramMatch) {
    const grams = Number.parseFloat(gramMatch[1]);
    const rest = trimmed.replace(gramMatch[0], " ").replace(/\s+/g, " ").trim();
    return {
      query: rest,
      grams: Number.isFinite(grams) && grams > 0 ? grams : null,
      multiplier: null,
    };
  }

  const compactMatch = COMPACT_COUNT_PREFIX_RE.exec(trimmed);
  if (compactMatch) {
    const count = Number.parseFloat(compactMatch[1]);
    return {
      query: compactMatch[3].trim(),
      grams: null,
      multiplier: Number.isFinite(count) && count > 0 ? Math.min(10, count) : null,
    };
  }

  const prefixMatch = COUNT_PREFIX_RE.exec(trimmed);
  if (prefixMatch) {
    const count = Number.parseFloat(prefixMatch[1]);
    return {
      query: prefixMatch[2].trim(),
      grams: null,
      multiplier: Number.isFinite(count) && count > 0 ? Math.min(10, count) : null,
    };
  }

  const suffixMatch = COUNT_SUFFIX_RE.exec(trimmed);
  if (suffixMatch) {
    const count = Number.parseFloat(suffixMatch[2]);
    return {
      query: suffixMatch[1].trim(),
      grams: null,
      multiplier: Number.isFinite(count) && count > 0 ? Math.min(10, count) : null,
    };
  }

  return { query: trimmed, grams: null, multiplier: null };
}

/**
 * Offline plain-text meal parser over the Chinese food database and optional custom foods.
 * Examples: "200g 米饭", "150克鸡胸肉", "2 鸡蛋", "300ml 豆浆", "mifan 180g".
 */
export function parseQuickMealText(
  rawText: string,
  langCode: LanguageCode,
  extraItems: readonly StarterFoodItem[] = [],
  limit = 3
): ParsedQuickMeal[] {
  const { query, grams, multiplier } = stripNumericQuery(rawText);
  if (query.length < 1) return [];

  const qLower = query.toLowerCase();
  const baseMatches = searchFoodLibrary(query, "All", langCode);

  const extraMatches = extraItems.filter((item) => {
    const n1 = item.name.en.toLowerCase();
    const n2 = item.name["zh-CN"].toLowerCase();
    return n1.includes(qLower) || n2.includes(qLower);
  });

  const combined = [...extraMatches, ...baseMatches];
  const exactTagged = combined.filter(
    (item) =>
      item.name.en.toLowerCase() === qLower ||
      item.name["zh-CN"].toLowerCase() === qLower ||
      item.tags.some((tag) => tag.toLowerCase() === qLower)
  );
  const prioritized = [...extraMatches, ...exactTagged, ...combined];
  const seen = new Set<string>();
  const picked: StarterFoodItem[] = [];
  for (const item of prioritized) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    picked.push(item);
    if (picked.length >= limit) break;
  }

  return picked.map((item) => {
    const scaled =
      grams !== null
        ? scaleFoodByGrams(item, grams, langCode)
        : scaleStarterFood(item, multiplier ?? 1, langCode);
    return {
      item,
      name: scaled.name,
      calories: scaled.calories,
      category: item.category,
      proteinG: scaled.proteinG,
      carbsG: scaled.carbsG,
      fatG: scaled.fatG,
      grams: scaled.grams,
    };
  });
}
