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

export interface TrackerState {
  goal: number;
  entriesByDate: Record<string, MealEntry[]>;
  goalByDate: Record<string, number>;
  weightsByDate: Record<string, number>;
  waterMlByDate: Record<string, number>;
  waterGoalMl: number;
  favoriteFoods: FavoriteFood[];
  profile: UserProfile | null;
  plannedGoalType: FitnessGoal | "";
  isSampleData: boolean;
  clearedByUser: boolean;
}
