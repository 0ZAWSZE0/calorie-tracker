export type GiLevel = "low" | "medium" | "high";

export interface FoodGiInfo {
  gi: number;
  level: GiLevel;
}

export interface FoodMicrosPer100g {
  fiberG: number;
  sodiumMg: number;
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

/**
 * Reference per-100g dietary fiber (g) and sodium (mg) values for all built-in foods,
 * aligned with CFCT-6, USDA FoodData Central, and standard Chinese dish estimates.
 */
const MICROS_BY_FOOD_ID: Readonly<Record<string, FoodMicrosPer100g>> = {
  // 1. Grains & tubers
  "white-rice-bowl": { fiberG: 0.3, sodiumMg: 2 },
  "brown-rice-bowl": { fiberG: 1.8, sodiumMg: 5 },
  "brown-rice-raw": { fiberG: 3.4, sodiumMg: 4 },
  "black-rice-raw": { fiberG: 3.9, sodiumMg: 7 },
  "coix-seed-raw": { fiberG: 2.0, sodiumMg: 4 },
  "quinoa-cooked": { fiberG: 2.8, sodiumMg: 7 },
  "congee-plain": { fiberG: 0.1, sodiumMg: 2 },
  "millet-congee": { fiberG: 0.4, sodiumMg: 1 },
  "mung-bean-congee": { fiberG: 0.8, sodiumMg: 2 },
  "mantou-steamed": { fiberG: 1.3, sodiumMg: 165 },
  "huajuan-steamed": { fiberG: 1.3, sodiumMg: 240 },
  "noodles-cooked": { fiberG: 0.8, sodiumMg: 6 },
  "dried-noodles-raw": { fiberG: 1.2, sodiumMg: 458 },
  "rice-noodles-dry": { fiberG: 0.6, sodiumMg: 18 },
  "steamed-pork-bun": { fiberG: 1.2, sodiumMg: 390 },
  "steamed-veg-bun": { fiberG: 2.1, sodiumMg: 360 },
  "pork-chive-dumplings": { fiberG: 1.5, sodiumMg: 340 },
  "potstickers-guotie": { fiberG: 1.4, sodiumMg: 410 },
  "shaomai-sticky-rice": { fiberG: 1.1, sodiumMg: 370 },
  "youtiao-fried-dough": { fiberG: 0.9, sodiumMg: 585 },
  "shaobing-baked": { fiberG: 1.6, sodiumMg: 420 },
  "oatmeal-dry": { fiberG: 10.6, sodiumMg: 4 },
  "whole-wheat-toast": { fiberG: 6.0, sodiumMg: 450 },
  "sweet-potato-baked": { fiberG: 2.4, sodiumMg: 36 },
  "purple-sweet-potato": { fiberG: 3.0, sodiumMg: 24 },
  "corn-cob": { fiberG: 2.9, sodiumMg: 1 },
  "taro-fresh": { fiberG: 1.0, sodiumMg: 33 },
  "potato-raw": { fiberG: 0.7, sodiumMg: 3 },

  // 2. Protein
  "pork-tenderloin": { fiberG: 0, sodiumMg: 45 },
  "pork-belly-raw": { fiberG: 0, sodiumMg: 59 },
  "pork-ribs-raw": { fiberG: 0, sodiumMg: 56 },
  "beef-lean-raw": { fiberG: 0, sodiumMg: 58 },
  "beef-brisket-raw": { fiberG: 0, sodiumMg: 62 },
  "beef-fatty-roll": { fiberG: 0, sodiumMg: 65 },
  "lamb-lean-raw": { fiberG: 0, sodiumMg: 80 },
  "chicken-breast-raw": { fiberG: 0, sodiumMg: 63 },
  "chicken-breast-grilled": { fiberG: 0, sodiumMg: 74 },
  "chicken-thigh-raw": { fiberG: 0, sodiumMg: 70 },
  "chicken-wing-raw": { fiberG: 0, sodiumMg: 73 },
  "chicken-feet-raw": { fiberG: 0, sodiumMg: 67 },
  "duck-meat-raw": { fiberG: 0, sodiumMg: 69 },
  "boiled-egg-2": { fiberG: 0, sodiumMg: 124 },
  "egg-white": { fiberG: 0, sodiumMg: 166 },
  "egg-yolk": { fiberG: 0, sodiumMg: 48 },
  "tea-egg": { fiberG: 0, sodiumMg: 420 },
  "duck-egg": { fiberG: 0, sodiumMg: 106 },
  "chicken-sausage": { fiberG: 0.2, sodiumMg: 780 },
  "shrimp-steamed": { fiberG: 0, sodiumMg: 134 },
  "sea-bass": { fiberG: 0, sodiumMg: 68 },
  "crucian-carp": { fiberG: 0, sodiumMg: 41 },
  "hairtail-fish": { fiberG: 0, sodiumMg: 150 },
  "yellow-croaker": { fiberG: 0, sodiumMg: 98 },
  "squid-fresh": { fiberG: 0, sodiumMg: 134 },
  "salmon-fillet": { fiberG: 0, sodiumMg: 59 },
  "tofu-firm": { fiberG: 0.4, sodiumMg: 7 },
  "tofu-soft": { fiberG: 0.3, sodiumMg: 7 },
  "doufugan": { fiberG: 0.8, sodiumMg: 58 },
  "fuzhu-dry": { fiberG: 1.0, sodiumMg: 26 },
  "doupi-dry": { fiberG: 1.0, sodiumMg: 34 },
  "doufunao": { fiberG: 0.2, sodiumMg: 12 },
  "edamame-pods": { fiberG: 4.0, sodiumMg: 6 },
  "soy-milk-unsweetened": { fiberG: 0.6, sodiumMg: 3 },
  "milk-250ml": { fiberG: 0, sodiumMg: 37 },
  "milk-skim": { fiberG: 0, sodiumMg: 42 },
  "yogurt-regular": { fiberG: 0, sodiumMg: 46 },
  "greek-yogurt-plain": { fiberG: 0, sodiumMg: 36 },
  "whey-protein-shake": { fiberG: 0.5, sodiumMg: 210 },

  // 3. Vegetables & mushrooms
  "bok-choy": { fiberG: 1.1, sodiumMg: 74 },
  "napa-cabbage": { fiberG: 0.8, sodiumMg: 58 },
  "spinach": { fiberG: 1.7, sodiumMg: 85 },
  "water-spinach": { fiberG: 1.4, sodiumMg: 94 },
  "lettuce": { fiberG: 1.2, sodiumMg: 28 },
  "broccoli-steamed": { fiberG: 2.6, sodiumMg: 33 },
  "cauliflower": { fiberG: 1.2, sodiumMg: 32 },
  "tomato-fresh": { fiberG: 0.5, sodiumMg: 5 },
  "cherry-tomato": { fiberG: 1.2, sodiumMg: 9 },
  "cucumber": { fiberG: 0.5, sodiumMg: 5 },
  "white-radish": { fiberG: 1.0, sodiumMg: 62 },
  "carrot": { fiberG: 1.1, sodiumMg: 71 },
  "eggplant": { fiberG: 1.3, sodiumMg: 5 },
  "winter-melon": { fiberG: 0.7, sodiumMg: 2 },
  "pumpkin": { fiberG: 0.8, sodiumMg: 1 },
  "celery-stem": { fiberG: 1.2, sodiumMg: 159 },
  "green-pepper": { fiberG: 1.4, sodiumMg: 3 },
  "lotus-root": { fiberG: 1.2, sodiumMg: 44 },
  "chinese-yam": { fiberG: 0.8, sodiumMg: 19 },
  "soybean-sprouts": { fiberG: 1.5, sodiumMg: 7 },
  "mung-bean-sprouts": { fiberG: 0.8, sodiumMg: 4 },
  "shiitake-fresh": { fiberG: 3.3, sodiumMg: 2 },
  "enoki-fresh": { fiberG: 2.7, sodiumMg: 4 },
  "wood-ear-fresh": { fiberG: 2.6, sodiumMg: 10 },

  // 4. Fruits
  "apple-medium": { fiberG: 1.7, sodiumMg: 2 },
  "banana-medium": { fiberG: 1.2, sodiumMg: 1 },
  "pear-fresh": { fiberG: 2.6, sodiumMg: 2 },
  "orange-fresh": { fiberG: 1.8, sodiumMg: 1 },
  "tangerine": { fiberG: 1.4, sodiumMg: 1 },
  "watermelon": { fiberG: 0.3, sodiumMg: 3 },
  "hami-melon": { fiberG: 0.5, sodiumMg: 27 },
  "grapes": { fiberG: 0.4, sodiumMg: 1 },
  "strawberry": { fiberG: 1.1, sodiumMg: 4 },
  "blueberries-cup": { fiberG: 2.4, sodiumMg: 1 },
  "kiwi": { fiberG: 2.6, sodiumMg: 10 },
  "mango": { fiberG: 1.3, sodiumMg: 3 },
  "peach": { fiberG: 1.3, sodiumMg: 1 },
  "pomelo": { fiberG: 0.4, sodiumMg: 3 },
  "dragon-fruit": { fiberG: 1.6, sodiumMg: 3 },
  "cherry": { fiberG: 0.4, sodiumMg: 8 },
  "lychee": { fiberG: 0.5, sodiumMg: 2 },
  "winter-jujube": { fiberG: 1.9, sodiumMg: 2 },
  "pineapple": { fiberG: 1.3, sodiumMg: 1 },

  // 5. Dishes & takeout
  "tomato-egg-stirfry": { fiberG: 0.7, sodiumMg: 420 },
  "kung-pao-chicken": { fiberG: 1.1, sodiumMg: 580 },
  "mapo-tofu": { fiberG: 0.9, sodiumMg: 640 },
  "yuxiang-pork": { fiberG: 1.3, sodiumMg: 590 },
  "braised-pork-belly": { fiberG: 0.2, sodiumMg: 520 },
  "twice-cooked-pork": { fiberG: 0.9, sodiumMg: 630 },
  "chili-pork-stirfry": { fiberG: 1.2, sodiumMg: 610 },
  "beef-broccoli": { fiberG: 1.4, sodiumMg: 470 },
  "dry-fried-green-beans": { fiberG: 2.3, sodiumMg: 540 },
  "disanxian": { fiberG: 1.6, sodiumMg: 480 },
  "sour-spicy-potato": { fiberG: 1.2, sodiumMg: 510 },
  "sweet-sour-ribs": { fiberG: 0.2, sodiumMg: 490 },
  "cola-chicken-wings": { fiberG: 0.1, sodiumMg: 460 },
  "roast-duck": { fiberG: 0.1, sodiumMg: 520 },
  "stirfried-greens": { fiberG: 1.5, sodiumMg: 380 },
  "smashed-cucumber": { fiberG: 0.6, sodiumMg: 450 },
  "egg-fried-rice": { fiberG: 0.6, sodiumMg: 420 },
  "pidan-pork-congee": { fiberG: 0.2, sodiumMg: 380 },
  "pork-wonton": { fiberG: 0.7, sodiumMg: 490 },
  "lanzhou-beef-noodle": { fiberG: 0.8, sodiumMg: 680 },
  "huangmenji": { fiberG: 0.9, sodiumMg: 620 },
  "malatang": { fiberG: 1.3, sodiumMg: 720 },
  "roujiamo": { fiberG: 1.2, sodiumMg: 540 },
  "changfen": { fiberG: 0.4, sodiumMg: 390 },
  "luosifen": { fiberG: 1.1, sodiumMg: 790 },
  "suancaiyu": { fiberG: 0.8, sodiumMg: 690 },
  "jianbing": { fiberG: 1.5, sodiumMg: 560 },

  // 6. Nuts, drinks & condiments
  "walnuts-kernel": { fiberG: 9.5, sodiumMg: 6 },
  "peanut-raw": { fiberG: 5.5, sodiumMg: 4 },
  "sunflower-seeds": { fiberG: 6.1, sodiumMg: 12 },
  "almonds-handful": { fiberG: 12.5, sodiumMg: 1 },
  "cashews": { fiberG: 3.3, sodiumMg: 12 },
  "black-sesame": { fiberG: 14.0, sodiumMg: 9 },
  "peanut-butter-tbsp": { fiberG: 6.0, sodiumMg: 420 },
  "dark-chocolate": { fiberG: 10.9, sodiumMg: 20 },
  "bubble-milk-tea": { fiberG: 0.2, sodiumMg: 32 },
  "cafe-latte": { fiberG: 0, sodiumMg: 38 },
  "americano-black": { fiberG: 0, sodiumMg: 2 },
  "cooking-oil": { fiberG: 0, sodiumMg: 0 },
  "soy-sauce": { fiberG: 0.8, sodiumMg: 5757 },
  "oyster-sauce": { fiberG: 0.5, sodiumMg: 4460 },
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

export function getFoodMicrosPer100g(foodId: string): FoodMicrosPer100g | null {
  const entry = MICROS_BY_FOOD_ID[foodId];
  if (!entry) return null;
  return entry;
}
