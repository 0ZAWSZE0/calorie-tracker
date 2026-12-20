export type GiLevel = "low" | "medium" | "high";

export interface FoodGiInfo {
  gi: number;
  level: GiLevel;
}

/**
 * Glycemic Index (GI) metadata sourced from 《中国食物成分表（标准版 第6版）》
 * and WS/T 652—2019 classification thresholds:
 * - Low GI:    <= 55
 * - Medium GI: 56 - 70
 * - High GI:   > 70
 *
 * Only assigned to carbohydrate-bearing staples & fruits with published values.
 */
const GI_BY_FOOD_ID: Readonly<Record<string, number>> = {
  // Grains & tubers
  "white-rice-bowl": 83,
  "brown-rice-bowl": 71,
  "brown-rice-raw": 71,
  "congee-plain": 69,
  "millet-congee": 60,
  "mantou-steamed": 85,
  "noodles-cooked": 55,
  "dried-noodles-raw": 55,
  "oatmeal-dry": 55,
  "whole-wheat-toast": 74,
  "sweet-potato-baked": 77,
  "corn-cob": 55,
  "potato-raw": 66,
  // Fruits
  "apple-medium": 36,
  "banana-medium": 52,
  "pear-fresh": 36,
  "watermelon": 72,
  "grapes": 46,
  "strawberry": 35,
  "pomelo": 25,
};

export function classifyGi(gi: number): GiLevel {
  if (gi <= 55) return "low";
  if (gi <= 70) return "medium";
  return "high";
}

export function getFoodGiInfo(foodId: string): FoodGiInfo | null {
  const gi = GI_BY_FOOD_ID[foodId];
  if (typeof gi !== "number" || !Number.isFinite(gi)) return null;
  return { gi, level: classifyGi(gi) };
}
