export type LanguageCode = "en" | "zh-CN";

export type MealCategory = "Breakfast" | "Lunch" | "Dinner" | "Snack";

export const MEAL_CATEGORIES: readonly MealCategory[] = [
  "Breakfast",
  "Lunch",
  "Dinner",
  "Snack",
];

export interface MacroNutrients {
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  fiberG?: number;
  sodiumMg?: number;
}

export interface MacroTargets {
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface MealEntry extends MacroNutrients {
  id: string;
  name: string;
  calories: number;
  category: MealCategory;
  createdAt: string;
}

export interface FavoriteFood extends MacroNutrients {
  id: string;
  name: string;
  calories: number;
  category: MealCategory;
  createdAt: string;
}

export interface QuickFoodSuggestion extends MacroNutrients {
  key: string;
  name: string;
  calories: number;
  category: MealCategory;
  isFavorite: boolean;
}

export type Sex = "male" | "female";

export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "extra";

export type FitnessGoal = "loseFast" | "loseMild" | "maintain" | "gainMild" | "gainFast";

export interface UserProfile {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: FitnessGoal;
}

export type WeightRangeKey = "7d" | "30d" | "all";

export interface WeightEntry {
  date: string;
  weight: number;
}

export interface ExerciseEntry {
  id: string;
  name: string;
  minutes: number;
  caloriesBurned: number;
  createdAt: string;
}

export interface MealComboItem extends MacroNutrients {
  name: string;
  calories: number;
  category: MealCategory;
}

export interface SavedMealCombo {
  id: string;
  name: string;
  items: MealComboItem[];
  createdAt: string;
}

export type FastingProtocol = "14:10" | "16:8" | "18:6" | "20:4";

export type UnitSystem = "metric" | "imperial";

export type ThemeMode = "system" | "light" | "dark";

export interface FastingSession {
  id: string;
  protocol: FastingProtocol;
  startedAt: string;
  endedAt: string;
  durationMin: number;
  reached: boolean;
}

export interface FastingState {
  protocol: FastingProtocol;
  startedAt: string | null;
  completedCount: number;
  history?: FastingSession[];
}

export type DayMacroMode = "rest" | "training";

export interface BodyMeasurementEntry {
  waistCm?: number;
  hipCm?: number;
  chestCm?: number;
  thighCm?: number;
  armCm?: number;
  bodyFatPct?: number;
}

export interface RecipeIngredient {
  foodId: string;
  name: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  sodiumMg?: number;
}

export interface CustomFoodItem {
  id: string;
  name: string;
  servingLabel: string;
  defaultServingG: number;
  category: MealCategory;
  per100g: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG?: number;
    sodiumMg?: number;
  };
  isRecipe?: boolean;
  servings?: number;
  ingredients?: RecipeIngredient[];
  createdAt: string;
}

export interface TrackerState {
  goal: number;
  entriesByDate: Record<string, MealEntry[]>;
  goalByDate: Record<string, number>;
  weightsByDate: Record<string, number>;
  targetWeightKg: number | null;
  exerciseByDate: Record<string, ExerciseEntry[]>;
  eatBackExerciseCalories: boolean;
  savedMeals: SavedMealCombo[];
  customFoods: CustomFoodItem[];
  measurementsByDate: Record<string, BodyMeasurementEntry>;
  dayModeByDate: Record<string, DayMacroMode>;
  waterMlByDate: Record<string, number>;
  waterGoalMl: number;
  fastingState: FastingState;
  favoriteFoods: FavoriteFood[];
  profile: UserProfile | null;
  plannedGoalType: FitnessGoal | "";
  unitSystem: UnitSystem;
  themeMode: ThemeMode;
  lastAdaptiveCheckInDate: string | null;
  hasCompletedOnboarding: boolean;
  isSampleData: boolean;
  clearedByUser: boolean;
}
