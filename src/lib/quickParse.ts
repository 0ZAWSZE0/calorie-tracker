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
  fiberG?: number;
  sodiumMg?: number;
  grams: number;
}

export interface ParsedQuickMealBatch {
  items: ParsedQuickMeal[];
  unmatchedClauses: string[];
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

const CLAUSE_SPLIT_RE = /(?:[,，、;；+\n]+|\s+and\s+|(?<=\S)\s*和\s*(?=\S))/i;

/** Splits a plain-text meal description into up to 8 individual food clauses. */
export function splitQuickMealClauses(rawText: string): string[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];
  return trimmed
    .split(CLAUSE_SPLIT_RE)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .slice(0, 8);
}

/**
 * Parses a multi-item meal description (e.g., "200g rice, 2 egg" or "150g 鸡胸肉 + 250ml 牛奶").
 * Surfaces unmatched clauses instead of silently dropping them.
 * Returns null for single-clause inputs or when zero clauses match so single-item UI stays active.
 */
export function parseQuickMealBatch(
  rawText: string,
  langCode: LanguageCode,
  extraItems: readonly StarterFoodItem[] = []
): ParsedQuickMealBatch | null {
  const clauses = splitQuickMealClauses(rawText);
  if (clauses.length < 2) return null;

  const items: ParsedQuickMeal[] = [];
  const unmatchedClauses: string[] = [];
  for (const clause of clauses) {
    const match = parseQuickMealText(clause, langCode, extraItems, 1)[0];
    if (match) {
      items.push(match);
    } else {
      unmatchedClauses.push(clause);
    }
  }
  if (items.length < 1) return null;

  let totalCalories = 0;
  let totalProteinG = 0;
  let totalCarbsG = 0;
  let totalFatG = 0;
  for (const item of items) {
    totalCalories += item.calories;
    totalProteinG += item.proteinG;
    totalCarbsG += item.carbsG;
    totalFatG += item.fatG;
  }

  return {
    items,
    unmatchedClauses,
    totalCalories,
    totalProteinG: round1(totalProteinG),
    totalCarbsG: round1(totalCarbsG),
    totalFatG: round1(totalFatG),
  };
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
      ...(typeof scaled.fiberG === "number" ? { fiberG: scaled.fiberG } : {}),
      ...(typeof scaled.sodiumMg === "number" ? { sodiumMg: scaled.sodiumMg } : {}),
      grams: scaled.grams,
    };
  });
}
