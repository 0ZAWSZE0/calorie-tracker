import type { LanguageCode, MacroNutrients, MealCategory } from "../types/tracker";

export interface StarterFoodItem extends Required<MacroNutrients> {
  id: string;
  name: Record<LanguageCode, string>;
  serving: Record<LanguageCode, string>;
  category: MealCategory;
  calories: number;
  tags: readonly string[];
}

export const STARTER_FOOD_LIBRARY: readonly StarterFoodItem[] = [
  // Breakfast
  {
    id: "oatmeal-milk",
    name: { en: "Oatmeal with milk", "zh-CN": "牛奶燕麦粥" },
    serving: { en: "1 bowl (250g)", "zh-CN": "1 碗（约 250 克）" },
    category: "Breakfast",
    calories: 260,
    proteinG: 10,
    carbsG: 40,
    fatG: 6,
    tags: ["oats", "porridge", "breakfast", "燕麦", "麦片", "早餐"],
  },
  {
    id: "boiled-egg-2",
    name: { en: "Boiled eggs (2)", "zh-CN": "水煮蛋（2 个）" },
    serving: { en: "2 large eggs (100g)", "zh-CN": "2 个大号（约 100 克）" },
    category: "Breakfast",
    calories: 155,
    proteinG: 13,
    carbsG: 1,
    fatG: 11,
    tags: ["egg", "protein", "鸡蛋", "水煮蛋", "蛋白质"],
  },
  {
    id: "whole-wheat-toast",
    name: { en: "Whole wheat toast (2 slices)", "zh-CN": "全麦吐司（2 片）" },
    serving: { en: "2 slices (60g)", "zh-CN": "2 片（约 60 克）" },
    category: "Breakfast",
    calories: 160,
    proteinG: 6,
    carbsG: 28,
    fatG: 2,
    tags: ["bread", "toast", "面包", "吐司", "全麦"],
  },
  {
    id: "greek-yogurt-plain",
    name: { en: "Plain Greek yogurt", "zh-CN": "无糖希腊酸奶" },
    serving: { en: "1 cup (170g)", "zh-CN": "1 杯（约 170 克）" },
    category: "Breakfast",
    calories: 100,
    proteinG: 17,
    carbsG: 6,
    fatG: 0.7,
    tags: ["yogurt", "dairy", "酸奶", "希腊酸奶"],
  },
  {
    id: "soy-milk-unsweetened",
    name: { en: "Unsweetened soy milk", "zh-CN": "无糖豆浆" },
    serving: { en: "1 cup (300ml)", "zh-CN": "1 杯（约 300 毫升）" },
    category: "Breakfast",
    calories: 100,
    proteinG: 9,
    carbsG: 6,
    fatG: 4.5,
    tags: ["soy", "drink", "milk", "豆浆", "早餐"],
  },
  {
    id: "steamed-pork-bun",
    name: { en: "Steamed pork bun (baozi)", "zh-CN": "鲜肉包子" },
    serving: { en: "1 medium bun (100g)", "zh-CN": "1 个中等（约 100 克）" },
    category: "Breakfast",
    calories: 230,
    proteinG: 8,
    carbsG: 32,
    fatG: 7.5,
    tags: ["baozi", "bun", "chinese", "包子", "肉包", "早点"],
  },
  {
    id: "congee-plain",
    name: { en: "Plain rice congee", "zh-CN": "白米粥" },
    serving: { en: "1 bowl (300g)", "zh-CN": "1 碗（约 300 克）" },
    category: "Breakfast",
    calories: 140,
    proteinG: 3,
    carbsG: 30,
    fatG: 0.5,
    tags: ["porridge", "congee", "粥", "白粥", "稀饭"],
  },
  {
    id: "avocado-toast-egg",
    name: { en: "Avocado toast with egg", "zh-CN": "牛油果鸡蛋吐司" },
    serving: { en: "1 serving", "zh-CN": "1 份" },
    category: "Breakfast",
    calories: 320,
    proteinG: 12,
    carbsG: 26,
    fatG: 19,
    tags: ["avocado", "egg", "toast", "牛油果", "吐司", "鸡蛋"],
  },
  {
    id: "milk-250ml",
    name: { en: "Whole milk", "zh-CN": "全脂纯牛奶" },
    serving: { en: "1 glass (250ml)", "zh-CN": "1 杯（250 毫升）" },
    category: "Breakfast",
    calories: 155,
    proteinG: 8,
    carbsG: 12,
    fatG: 8.2,
    tags: ["milk", "dairy", "牛奶", "纯牛奶"],
  },
  {
    id: "corn-cob",
    name: { en: "Steamed sweet corn", "zh-CN": "水煮甜玉米" },
    serving: { en: "1 cob (160g edible)", "zh-CN": "1 根（可食部约 160 克）" },
    category: "Breakfast",
    calories: 145,
    proteinG: 5,
    carbsG: 30,
    fatG: 2,
    tags: ["corn", "grain", "玉米", "粗粮"],
  },

  // Lunch
  {
    id: "white-rice-bowl",
    name: { en: "Steamed white rice", "zh-CN": "白米饭" },
    serving: { en: "1 bowl (200g cooked)", "zh-CN": "1 碗（熟重约 200 克）" },
    category: "Lunch",
    calories: 260,
    proteinG: 5,
    carbsG: 57,
    fatG: 0.6,
    tags: ["rice", "staple", "米饭", "主食"],
  },
  {
    id: "brown-rice-bowl",
    name: { en: "Cooked brown rice", "zh-CN": "糙米饭" },
    serving: { en: "1 bowl (200g cooked)", "zh-CN": "1 碗（熟重约 200 克）" },
    category: "Lunch",
    calories: 225,
    proteinG: 5,
    carbsG: 46,
    fatG: 1.8,
    tags: ["rice", "brown", "grain", "糙米", "米饭", "粗粮"],
  },
  {
    id: "chicken-breast-grilled",
    name: { en: "Grilled chicken breast", "zh-CN": "香煎鸡胸肉" },
    serving: { en: "150g cooked", "zh-CN": "熟重 150 克" },
    category: "Lunch",
    calories: 245,
    proteinG: 46,
    carbsG: 0,
    fatG: 5.4,
    tags: ["chicken", "protein", "meat", "鸡胸肉", "鸡肉", "减脂"],
  },
  {
    id: "chicken-rice-bowl",
    name: { en: "Chicken & rice bowl", "zh-CN": "鸡肉糙米盖饭" },
    serving: { en: "1 bowl (400g)", "zh-CN": "1 碗（约 400 克）" },
    category: "Lunch",
    calories: 520,
    proteinG: 42,
    carbsG: 54,
    fatG: 14,
    tags: ["chicken", "rice", "bento", "鸡肉", "盖饭", "便当"],
  },
  {
    id: "beef-broccoli",
    name: { en: "Beef & broccoli stir-fry", "zh-CN": "西兰花炒牛肉" },
    serving: { en: "1 plate (250g)", "zh-CN": "1 份（约 250 克）" },
    category: "Lunch",
    calories: 340,
    proteinG: 30,
    carbsG: 12,
    fatG: 19,
    tags: ["beef", "broccoli", "牛肉", "西兰花"],
  },
  {
    id: "sweet-potato-baked",
    name: { en: "Baked sweet potato", "zh-CN": "烤红薯" },
    serving: { en: "1 medium (180g)", "zh-CN": "1 个中等（约 180 克）" },
    category: "Lunch",
    calories: 165,
    proteinG: 3,
    carbsG: 38,
    fatG: 0.2,
    tags: ["sweet potato", "carb", "红薯", "地瓜", "粗粮"],
  },
  {
    id: "pork-tenderloin",
    name: { en: "Lean pork tenderloin", "zh-CN": "瘦猪里脊肉" },
    serving: { en: "150g cooked", "zh-CN": "熟重 150 克" },
    category: "Lunch",
    calories: 215,
    proteinG: 36,
    carbsG: 0,
    fatG: 6.5,
    tags: ["pork", "lean", "猪肉", "里脊"],
  },
  {
    id: "quinoa-cooked",
    name: { en: "Cooked quinoa", "zh-CN": "熟藜麦饭" },
    serving: { en: "1 cup (185g)", "zh-CN": "1 碗（约 185 克）" },
    category: "Lunch",
    calories: 222,
    proteinG: 8,
    carbsG: 39,
    fatG: 3.6,
    tags: ["quinoa", "grain", "藜麦", "主食"],
  },
  {
    id: "noodles-cooked",
    name: { en: "Plain noodle soup", "zh-CN": "清汤面" },
    serving: { en: "1 bowl (350g)", "zh-CN": "1 碗（约 350 克）" },
    category: "Lunch",
    calories: 320,
    proteinG: 10,
    carbsG: 58,
    fatG: 5,
    tags: ["noodles", "soup", "面条", "清汤面"],
  },
  {
    id: "pasta-tomato-sauce",
    name: { en: "Pasta with tomato sauce", "zh-CN": "番茄意面" },
    serving: { en: "1 plate (280g)", "zh-CN": "1 盘（约 280 克）" },
    category: "Lunch",
    calories: 380,
    proteinG: 12,
    carbsG: 68,
    fatG: 6,
    tags: ["pasta", "spaghetti", "意面", "番茄"],
  },

  // Dinner
  {
    id: "salmon-fillet",
    name: { en: "Baked salmon fillet", "zh-CN": "烤三文鱼排" },
    serving: { en: "150g cooked", "zh-CN": "熟重 150 克" },
    category: "Dinner",
    calories: 310,
    proteinG: 34,
    carbsG: 0,
    fatG: 18,
    tags: ["salmon", "fish", "omega", "三文鱼", "鱼肉"],
  },
  {
    id: "shrimp-steamed",
    name: { en: "Steamed shrimp", "zh-CN": "白灼大虾" },
    serving: { en: "150g peeled", "zh-CN": "去壳约 150 克" },
    category: "Dinner",
    calories: 150,
    proteinG: 32,
    carbsG: 1,
    fatG: 2,
    tags: ["shrimp", "seafood", "虾", "海鲜", "白灼"],
  },
  {
    id: "tofu-firm",
    name: { en: "Firm tofu", "zh-CN": "北豆腐 / 老豆腐" },
    serving: { en: "150g", "zh-CN": "150 克" },
    category: "Dinner",
    calories: 145,
    proteinG: 15,
    carbsG: 3,
    fatG: 8,
    tags: ["tofu", "vegan", "soy", "豆腐", "素食"],
  },
  {
    id: "tomato-egg-stirfry",
    name: { en: "Tomato & egg stir-fry", "zh-CN": "西红柿炒鸡蛋" },
    serving: { en: "1 serving (220g)", "zh-CN": "1 份（约 220 克）" },
    category: "Dinner",
    calories: 230,
    proteinG: 12,
    carbsG: 11,
    fatG: 15,
    tags: ["tomato", "egg", "chinese", "西红柿", "番茄", "炒蛋"],
  },
  {
    id: "broccoli-steamed",
    name: { en: "Steamed broccoli", "zh-CN": "清煮西兰花" },
    serving: { en: "1 bowl (150g)", "zh-CN": "1 碗（约 150 克）" },
    category: "Dinner",
    calories: 52,
    proteinG: 4,
    carbsG: 10,
    fatG: 0.6,
    tags: ["broccoli", "veggie", "vegetable", "西兰花", "蔬菜"],
  },
  {
    id: "chicken-salad-bowl",
    name: { en: "Grilled chicken salad", "zh-CN": "鸡胸肉蔬菜沙拉" },
    serving: { en: "1 large bowl (300g)", "zh-CN": "1 大碗（约 300 克）" },
    category: "Dinner",
    calories: 320,
    proteinG: 32,
    carbsG: 14,
    fatG: 15,
    tags: ["salad", "chicken", "greens", "沙拉", "轻食", "鸡胸肉"],
  },
  {
    id: "pork-chive-dumplings",
    name: { en: "Boiled dumplings (8 pcs)", "zh-CN": "水饺（8 个）" },
    serving: { en: "8 pieces (~200g)", "zh-CN": "8 个（约 200 克）" },
    category: "Dinner",
    calories: 420,
    proteinG: 18,
    carbsG: 50,
    fatG: 16,
    tags: ["dumplings", "jiaozi", "chinese", "饺子", "水饺"],
  },
  {
    id: "miso-soup-tofu",
    name: { en: "Tofu miso soup", "zh-CN": "豆腐味噌汤" },
    serving: { en: "1 bowl (250ml)", "zh-CN": "1 碗（250 毫升）" },
    category: "Dinner",
    calories: 70,
    proteinG: 5,
    carbsG: 6,
    fatG: 2.5,
    tags: ["soup", "miso", "tofu", "汤", "味噌汤"],
  },
  {
    id: "beef-steak-lean",
    name: { en: "Pan-seared lean steak", "zh-CN": "香煎瘦牛排" },
    serving: { en: "150g cooked", "zh-CN": "熟重 150 克" },
    category: "Dinner",
    calories: 295,
    proteinG: 38,
    carbsG: 0,
    fatG: 15,
    tags: ["steak", "beef", "牛排", "牛肉"],
  },
  {
    id: "mapo-tofu",
    name: { en: "Mapo tofu", "zh-CN": "麻婆豆腐" },
    serving: { en: "1 serving (220g)", "zh-CN": "1 份（约 220 克）" },
    category: "Dinner",
    calories: 290,
    proteinG: 17,
    carbsG: 12,
    fatG: 19,
    tags: ["tofu", "spicy", "sichuan", "麻婆豆腐", "川菜"],
  },

  // Snack
  {
    id: "banana-medium",
    name: { en: "Banana", "zh-CN": "香蕉" },
    serving: { en: "1 medium (120g)", "zh-CN": "1 根中等（约 120 克）" },
    category: "Snack",
    calories: 105,
    proteinG: 1.3,
    carbsG: 27,
    fatG: 0.4,
    tags: ["banana", "fruit", "香蕉", "水果"],
  },
  {
    id: "apple-medium",
    name: { en: "Apple", "zh-CN": "苹果" },
    serving: { en: "1 medium (180g)", "zh-CN": "1 个中等（约 180 克）" },
    category: "Snack",
    calories: 95,
    proteinG: 0.5,
    carbsG: 25,
    fatG: 0.3,
    tags: ["apple", "fruit", "苹果", "水果"],
  },
  {
    id: "blueberries-cup",
    name: { en: "Fresh blueberries", "zh-CN": "新鲜蓝莓" },
    serving: { en: "1 cup (140g)", "zh-CN": "1 盒（约 140 克）" },
    category: "Snack",
    calories: 80,
    proteinG: 1,
    carbsG: 20,
    fatG: 0.5,
    tags: ["berries", "fruit", "蓝莓", "水果"],
  },
  {
    id: "almonds-handful",
    name: { en: "Roasted almonds", "zh-CN": "巴旦木 / 杏仁" },
    serving: { en: "1 small handful (28g)", "zh-CN": "1 小把（28 克）" },
    category: "Snack",
    calories: 165,
    proteinG: 6,
    carbsG: 6,
    fatG: 14,
    tags: ["nuts", "almonds", "坚果", "巴旦木", "杏仁"],
  },
  {
    id: "peanut-butter-tbsp",
    name: { en: "Peanut butter", "zh-CN": "花生酱" },
    serving: { en: "1 tbsp (16g)", "zh-CN": "1 汤匙（16 克）" },
    category: "Snack",
    calories: 95,
    proteinG: 4,
    carbsG: 3,
    fatG: 8,
    tags: ["peanut", "butter", "spread", "花生酱"],
  },
  {
    id: "whey-protein-shake",
    name: { en: "Whey protein shake", "zh-CN": "乳清蛋白粉冲饮" },
    serving: { en: "1 scoop (30g) in water", "zh-CN": "1 勺（30 克）水冲" },
    category: "Snack",
    calories: 120,
    proteinG: 24,
    carbsG: 3,
    fatG: 1.5,
    tags: ["protein", "whey", "shake", "蛋白粉", "乳清", "增肌"],
  },
  {
    id: "cafe-latte",
    name: { en: "Caffe latte (unsweetened)", "zh-CN": "无糖拿铁咖啡" },
    serving: { en: "1 medium cup (350ml)", "zh-CN": "1 中杯（350 毫升）" },
    category: "Snack",
    calories: 150,
    proteinG: 8,
    carbsG: 12,
    fatG: 7.5,
    tags: ["coffee", "latte", "drink", "咖啡", "拿铁"],
  },
  {
    id: "americano-black",
    name: { en: "Iced/Hot Americano", "zh-CN": "美式黑咖啡" },
    serving: { en: "1 cup (350ml)", "zh-CN": "1 杯（350 毫升）" },
    category: "Snack",
    calories: 10,
    proteinG: 0.3,
    carbsG: 1.5,
    fatG: 0,
    tags: ["coffee", "americano", "black", "咖啡", "美式"],
  },
  {
    id: "edamame-pods",
    name: { en: "Steamed edamame", "zh-CN": "盐水毛豆" },
    serving: { en: "1 bowl (150g pods)", "zh-CN": "1 碗（带荚约 150 克）" },
    category: "Snack",
    calories: 125,
    proteinG: 11,
    carbsG: 10,
    fatG: 5,
    tags: ["edamame", "beans", "snack", "毛豆", "零食"],
  },
  {
    id: "dark-chocolate",
    name: { en: "Dark chocolate (70%)", "zh-CN": "黑巧克力（70%）" },
    serving: { en: "2 squares (20g)", "zh-CN": "2 小块（20 克）" },
    category: "Snack",
    calories: 120,
    proteinG: 1.6,
    carbsG: 9,
    fatG: 8.6,
    tags: ["chocolate", "sweet", "巧克力", "黑巧"],
  },
];

export const SERVING_MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

export interface ScaledFoodValues {
  name: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  multiplier: number;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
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
    multiplier: safeMult,
  };
}

/** Searches the bilingual starter food library across both languages and tags. */
export function searchFoodLibrary(
  query: string,
  categoryFilter: MealCategory | "All",
  langCode: LanguageCode
): StarterFoodItem[] {
  const normalizedQuery = query.trim().toLowerCase();

  const candidates =
    categoryFilter === "All"
      ? STARTER_FOOD_LIBRARY
      : STARTER_FOOD_LIBRARY.filter((item) => item.category === categoryFilter);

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
