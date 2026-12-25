import type {
  ExerciseEntry,
  FavoriteFood,
  LanguageCode,
  MealCategory,
  MealEntry,
  SavedMealCombo,
  TrackerState,
  UserProfile,
} from "../types/tracker";
import { shiftISODate } from "./date";
import { createDefaultFastingState } from "./fasting";
import { DEFAULT_WATER_GOAL_ML } from "./water";

interface MealTemplate {
  name: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  sodiumMg?: number;
}

const MEAL_TEMPLATES: Record<
  LanguageCode,
  Record<MealCategory | "Feast", MealTemplate[]>
> = {
  en: {
    Breakfast: [
      { name: "Oatmeal & banana", calories: 340, proteinG: 12, carbsG: 58, fatG: 7, fiberG: 6.2, sodiumMg: 120 },
      { name: "Two boiled eggs & toast", calories: 320, proteinG: 19, carbsG: 30, fatG: 13, fiberG: 3.1, sodiumMg: 410 },
      { name: "Greek yogurt & berries", calories: 280, proteinG: 20, carbsG: 32, fatG: 7, fiberG: 4.5, sodiumMg: 95 },
      { name: "Avocado egg sandwich", calories: 370, proteinG: 16, carbsG: 32, fatG: 20, fiberG: 5.8, sodiumMg: 460 },
    ],
    Lunch: [
      { name: "Grilled chicken brown rice bowl", calories: 560, proteinG: 44, carbsG: 62, fatG: 14, fiberG: 5.6, sodiumMg: 620 },
      { name: "Beef & broccoli rice", calories: 610, proteinG: 38, carbsG: 66, fatG: 21, fiberG: 4.8, sodiumMg: 840 },
      { name: "Salmon poke bowl", calories: 580, proteinG: 36, carbsG: 60, fatG: 21, fiberG: 4.2, sodiumMg: 780 },
      { name: "Turkey wrap & soup", calories: 520, proteinG: 34, carbsG: 54, fatG: 17, fiberG: 6.0, sodiumMg: 910 },
    ],
    Dinner: [
      { name: "Baked salmon & veggies", calories: 540, proteinG: 38, carbsG: 36, fatG: 26, fiberG: 6.4, sodiumMg: 510 },
      { name: "Tofu stir-fry & quinoa", calories: 480, proteinG: 26, carbsG: 56, fatG: 17, fiberG: 7.5, sodiumMg: 690 },
      { name: "Shrimp pasta", calories: 590, proteinG: 34, carbsG: 74, fatG: 16, fiberG: 3.8, sodiumMg: 740 },
      { name: "Steak & sweet potato", calories: 610, proteinG: 42, carbsG: 48, fatG: 27, fiberG: 5.2, sodiumMg: 480 },
    ],
    Snack: [
      { name: "Apple & almonds", calories: 180, proteinG: 4, carbsG: 24, fatG: 8, fiberG: 4.9, sodiumMg: 5 },
      { name: "Protein shake", calories: 160, proteinG: 28, carbsG: 6, fatG: 2.5, fiberG: 1.0, sodiumMg: 180 },
      { name: "Latte & biscotti", calories: 210, proteinG: 8, carbsG: 26, fatG: 8, fiberG: 0.8, sodiumMg: 150 },
      { name: "Mixed nuts", calories: 190, proteinG: 6, carbsG: 8, fatG: 15, fiberG: 2.6, sodiumMg: 85 },
    ],
    Feast: [
      { name: "Hotpot with friends", calories: 1280, proteinG: 64, carbsG: 102, fatG: 68, fiberG: 5.4, sodiumMg: 2180 },
      { name: "Pizza night", calories: 1220, proteinG: 48, carbsG: 138, fatG: 52, fiberG: 4.2, sodiumMg: 1850 },
      { name: "BBQ dinner", calories: 1180, proteinG: 68, carbsG: 82, fatG: 64, fiberG: 3.5, sodiumMg: 1720 },
    ],
  },
  "zh-CN": {
    Breakfast: [
      { name: "燕麦牛奶配香蕉", calories: 340, proteinG: 12, carbsG: 58, fatG: 7, fiberG: 6.2, sodiumMg: 120 },
      { name: "水煮蛋配全麦吐司", calories: 320, proteinG: 19, carbsG: 30, fatG: 13, fiberG: 3.1, sodiumMg: 410 },
      { name: "无糖酸奶配蓝莓", calories: 280, proteinG: 20, carbsG: 32, fatG: 7, fiberG: 4.5, sodiumMg: 95 },
      { name: "牛油果鸡蛋三明治", calories: 370, proteinG: 16, carbsG: 32, fatG: 20, fiberG: 5.8, sodiumMg: 460 },
    ],
    Lunch: [
      { name: "香煎鸡胸肉糙米饭", calories: 560, proteinG: 44, carbsG: 62, fatG: 14, fiberG: 5.6, sodiumMg: 620 },
      { name: "西兰花牛肉盖饭", calories: 610, proteinG: 38, carbsG: 66, fatG: 21, fiberG: 4.8, sodiumMg: 840 },
      { name: "三文鱼波奇饭", calories: 580, proteinG: 36, carbsG: 60, fatG: 21, fiberG: 4.2, sodiumMg: 780 },
      { name: "火鸡肉卷配蔬菜汤", calories: 520, proteinG: 34, carbsG: 54, fatG: 17, fiberG: 6.0, sodiumMg: 910 },
    ],
    Dinner: [
      { name: "烤三文鱼配时蔬", calories: 540, proteinG: 38, carbsG: 36, fatG: 26, fiberG: 6.4, sodiumMg: 510 },
      { name: "家常豆腐配藜麦饭", calories: 480, proteinG: 26, carbsG: 56, fatG: 17, fiberG: 7.5, sodiumMg: 690 },
      { name: "鲜虾意面", calories: 590, proteinG: 34, carbsG: 74, fatG: 16, fiberG: 3.8, sodiumMg: 740 },
      { name: "香煎牛排配烤红薯", calories: 610, proteinG: 42, carbsG: 48, fatG: 27, fiberG: 5.2, sodiumMg: 480 },
    ],
    Snack: [
      { name: "苹果与巴旦木", calories: 180, proteinG: 4, carbsG: 24, fatG: 8, fiberG: 4.9, sodiumMg: 5 },
      { name: "乳清蛋白奶昔", calories: 160, proteinG: 28, carbsG: 6, fatG: 2.5, fiberG: 1.0, sodiumMg: 180 },
      { name: "拿铁配小饼干", calories: 210, proteinG: 8, carbsG: 26, fatG: 8, fiberG: 0.8, sodiumMg: 150 },
      { name: "每日坚果", calories: 190, proteinG: 6, carbsG: 8, fatG: 15, fiberG: 2.6, sodiumMg: 85 },
    ],
    Feast: [
      { name: "朋友聚餐火锅", calories: 1280, proteinG: 64, carbsG: 102, fatG: 68, fiberG: 5.4, sodiumMg: 2180 },
      { name: "周末披萨聚餐", calories: 1220, proteinG: 48, carbsG: 138, fatG: 52, fiberG: 4.2, sodiumMg: 1850 },
      { name: "炭火烤肉晚餐", calories: 1180, proteinG: 68, carbsG: 82, fatG: 64, fiberG: 3.5, sodiumMg: 1720 },
    ],
  },
};

const WEIGHT_SERIES: ReadonlyArray<[number, number]> = [
  [-20, 70.6],
  [-19, 70.4],
  [-18, 70.5],
  [-16, 70.2],
  [-15, 70.0],
  [-13, 69.8],
  [-12, 69.9],
  [-10, 69.6],
  [-9, 69.4],
  [-7, 69.5],
  [-6, 69.2],
  [-5, 69.0],
  [-4, 69.1],
  [-3, 68.8],
  [-2, 68.6],
  [-1, 68.5],
  [0, 68.4],
];

const SKIPPED_MEAL_DAYS = new Set([-14, -7]);
const OVER_GOAL_DAYS = new Set([-16, -9, -3]);

export function buildSampleDataset(
  todayISO: string,
  langCode: LanguageCode = "en"
): TrackerState {
  const templates = MEAL_TEMPLATES[langCode === "zh-CN" ? "zh-CN" : "en"];

  const profile: UserProfile = {
    sex: "male",
    age: 28,
    heightCm: 175,
    weightKg: 68.4,
    activity: "moderate",
    goal: "loseFast",
  };

  const recentGoal = 2046;
  const earlierGoal = 2200;

  const entriesByDate: Record<string, MealEntry[]> = {};
  const goalByDate: Record<string, number> = {};

  for (let offset = -20; offset <= 0; offset += 1) {
    const dateStr = shiftISODate(todayISO, offset);
    goalByDate[dateStr] = offset <= -10 ? earlierGoal : recentGoal;

    if (SKIPPED_MEAL_DAYS.has(offset)) {
      continue;
    }

    const idx = offset + 20;
    const dayEntries: MealEntry[] = [];
    const pick = (category: MealCategory, stepOffset = 0): MealEntry => {
      const list = templates[category];
      const chosen = list[(idx + stepOffset) % list.length];
      return {
        id: `demo-${dateStr}-${category}-${stepOffset}`,
        name: chosen.name,
        calories: chosen.calories,
        category,
        createdAt: `${dateStr}T12:00:00.000Z`,
        proteinG: chosen.proteinG,
        carbsG: chosen.carbsG,
        fatG: chosen.fatG,
        ...(typeof chosen.fiberG === "number" ? { fiberG: chosen.fiberG } : {}),
        ...(typeof chosen.sodiumMg === "number" ? { sodiumMg: chosen.sodiumMg } : {}),
      };
    };

    dayEntries.push(pick("Breakfast", 0));
    dayEntries.push(pick("Lunch", 1));

    if (offset === 0) {
      dayEntries.push(pick("Snack", 0));
    } else if (OVER_GOAL_DAYS.has(offset)) {
      const feastList = templates.Feast;
      const feast = feastList[idx % feastList.length];
      dayEntries.push({
        id: `demo-${dateStr}-Dinner-feast`,
        name: feast.name,
        calories: feast.calories,
        category: "Dinner",
        createdAt: `${dateStr}T19:30:00.000Z`,
        proteinG: feast.proteinG,
        carbsG: feast.carbsG,
        fatG: feast.fatG,
        ...(typeof feast.fiberG === "number" ? { fiberG: feast.fiberG } : {}),
        ...(typeof feast.sodiumMg === "number" ? { sodiumMg: feast.sodiumMg } : {}),
      });
      dayEntries.push(pick("Snack", 2));
    } else {
      dayEntries.push(pick("Dinner", 2));
      if (idx % 2 === 0) {
        dayEntries.push(pick("Snack", 1));
      }
    }

    entriesByDate[dateStr] = dayEntries;
  }

  const weightsByDate: Record<string, number> = {};
  for (const [offset, weight] of WEIGHT_SERIES) {
    weightsByDate[shiftISODate(todayISO, offset)] = weight;
  }

  const waterMlByDate: Record<string, number> = {};
  const waterPattern = [1750, 2000, 1500, 2250, 2000, 1750, 2000];
  for (let offset = -13; offset < 0; offset += 1) {
    waterMlByDate[shiftISODate(todayISO, offset)] =
      waterPattern[(offset + 13) % waterPattern.length];
  }
  waterMlByDate[todayISO] = 1250;

  const isZh = langCode === "zh-CN";
  const exerciseByDate: Record<string, ExerciseEntry[]> = {
    [todayISO]: [
      {
        id: `demo-ex-${todayISO}-0`,
        name: isZh ? "快走" : "Brisk walk",
        minutes: 30,
        caloriesBurned: 130,
        createdAt: `${todayISO}T07:30:00.000Z`,
      },
    ],
    [shiftISODate(todayISO, -1)]: [
      {
        id: `demo-ex-y-0`,
        name: isZh ? "力量训练" : "Strength training",
        minutes: 45,
        caloriesBurned: 257,
        createdAt: `${shiftISODate(todayISO, -1)}T18:30:00.000Z`,
      },
    ],
  };

  const savedMeals: SavedMealCombo[] = [
    {
      id: "demo-combo-breakfast",
      name: isZh ? "高蛋白减脂早餐" : "High-Protein Breakfast",
      createdAt: `${todayISO}T08:00:00.000Z`,
      items: [
        {
          name: isZh ? "牛奶燕麦粥" : "Oatmeal with milk",
          calories: 260,
          category: "Breakfast",
          proteinG: 10,
          carbsG: 40,
          fatG: 6,
        },
        {
          name: isZh ? "水煮蛋（2 个）" : "Boiled eggs (2)",
          calories: 155,
          category: "Breakfast",
          proteinG: 13,
          carbsG: 1,
          fatG: 11,
        },
        {
          name: isZh ? "无糖豆浆" : "Unsweetened soy milk",
          calories: 100,
          category: "Breakfast",
          proteinG: 9,
          carbsG: 6,
          fatG: 4.5,
        },
      ],
    },
    {
      id: "demo-combo-lunch",
      name: isZh ? "标准健身鸡胸餐" : "Lean Chicken Bento",
      createdAt: `${todayISO}T12:00:00.000Z`,
      items: [
        {
          name: isZh ? "香煎鸡胸肉" : "Grilled chicken breast",
          calories: 245,
          category: "Lunch",
          proteinG: 46,
          carbsG: 0,
          fatG: 5.4,
        },
        {
          name: isZh ? "糙米饭" : "Cooked brown rice",
          calories: 225,
          category: "Lunch",
          proteinG: 5,
          carbsG: 46,
          fatG: 1.8,
        },
        {
          name: isZh ? "清煮西兰花" : "Steamed broccoli",
          calories: 52,
          category: "Lunch",
          proteinG: 4,
          carbsG: 10,
          fatG: 0.6,
        },
      ],
    },
  ];

  const favoriteFoods: FavoriteFood[] = [
    {
      id: "demo-fav-breakfast",
      name: templates.Breakfast[0].name,
      calories: templates.Breakfast[0].calories,
      category: "Breakfast",
      createdAt: `${todayISO}T08:00:00.000Z`,
      proteinG: templates.Breakfast[0].proteinG,
      carbsG: templates.Breakfast[0].carbsG,
      fatG: templates.Breakfast[0].fatG,
    },
    {
      id: "demo-fav-lunch",
      name: templates.Lunch[0].name,
      calories: templates.Lunch[0].calories,
      category: "Lunch",
      createdAt: `${todayISO}T12:00:00.000Z`,
      proteinG: templates.Lunch[0].proteinG,
      carbsG: templates.Lunch[0].carbsG,
      fatG: templates.Lunch[0].fatG,
    },
    {
      id: "demo-fav-snack",
      name: templates.Snack[1].name,
      calories: templates.Snack[1].calories,
      category: "Snack",
      createdAt: `${todayISO}T15:00:00.000Z`,
      proteinG: templates.Snack[1].proteinG,
      carbsG: templates.Snack[1].carbsG,
      fatG: templates.Snack[1].fatG,
    },
  ];

  return {
    goal: recentGoal,
    entriesByDate,
    goalByDate,
    weightsByDate,
    targetWeightKg: 65.0,
    exerciseByDate,
    eatBackExerciseCalories: false,
    savedMeals,
    customFoods: [],
    measurementsByDate: {
      [shiftISODate(todayISO, -20)]: { waistCm: 82.0, hipCm: 97.0, chestCm: 96.5, bodyFatPct: 20.4 },
      [shiftISODate(todayISO, -13)]: { waistCm: 81.2, hipCm: 96.6, chestCm: 96.4, bodyFatPct: 19.9 },
      [shiftISODate(todayISO, -6)]: { waistCm: 80.5, hipCm: 96.3, chestCm: 96.3, bodyFatPct: 19.4 },
      [todayISO]: { waistCm: 80.0, hipCm: 96.0, chestCm: 96.2, bodyFatPct: 19.0 },
    },
    dayModeByDate: {
      [shiftISODate(todayISO, -1)]: "training",
    },
    waterMlByDate,
    waterGoalMl: DEFAULT_WATER_GOAL_ML,
    fastingState: {
      ...createDefaultFastingState(),
      completedCount: 4,
    },
    favoriteFoods,
    profile,
    plannedGoalType: "loseFast",
    unitSystem: "metric",
    themeMode: "system",
    lastAdaptiveCheckInDate: null,
    hasCompletedOnboarding: true,
    isSampleData: true,
    clearedByUser: false,
  };
}
