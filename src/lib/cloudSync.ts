import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ActivityLevel,
  BodyMeasurementEntry,
  CustomFoodItem,
  DayMacroMode,
  ExerciseEntry,
  FastingProtocol,
  FastingSession,
  FavoriteFood,
  FitnessGoal,
  LanguageCode,
  MealCategory,
  MealEntry,
  RecipeIngredient,
  SavedMealCombo,
  Sex,
  TrackerState,
  UserProfile,
} from "../types/tracker";
import { normalizeLanguage } from "./i18n";
import { sanitizeTrackerState } from "./storage";

export interface UserSettingsRow {
  user_id: string;
  goal_kcal: number;
  planned_goal_type: string;
  profile_sex: string | null;
  profile_age: number | null;
  profile_height_cm: number | null;
  profile_weight_kg: number | null;
  profile_activity: string | null;
  profile_goal: string | null;
  target_weight_kg: number | null;
  eat_back_exercise_calories?: boolean;
  water_goal_ml: number;
  fasting_protocol: string;
  fasting_started_at: string | null;
  fasting_completed_count: number;
  fasting_history?: FastingSession[] | null;
  unit_system?: string;
  theme_mode?: string;
  last_adaptive_checkin_date?: string | null;
  language: string;
  updated_at?: string;
}

export interface DailyGoalRow {
  user_id: string;
  entry_date: string;
  goal_kcal: number;
  updated_at?: string;
}

export interface MealRow {
  user_id: string;
  id: string;
  entry_date: string;
  name: string;
  calories: number;
  category: string;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
  created_at: string;
  updated_at?: string;
}

export interface WeightRow {
  user_id: string;
  entry_date: string;
  weight_kg: number;
  updated_at?: string;
}

export interface ExerciseRow {
  user_id: string;
  id: string;
  entry_date: string;
  name: string;
  minutes: number;
  calories_burned: number;
  created_at: string;
  updated_at?: string;
}

export interface WaterLogRow {
  user_id: string;
  entry_date: string;
  amount_ml: number;
  updated_at?: string;
}

export interface FavoriteFoodRow {
  user_id: string;
  id: string;
  name: string;
  calories: number;
  category: string;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
  created_at: string;
  updated_at?: string;
}

export interface SavedComboRow {
  user_id: string;
  id: string;
  name: string;
  created_at: string;
  updated_at?: string;
}

export interface SavedComboItemRow {
  user_id: string;
  combo_id: string;
  position: number;
  name: string;
  calories: number;
  category: string;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
}

export interface CustomFoodRow {
  user_id: string;
  id: string;
  name: string;
  serving_label: string;
  default_serving_g: number;
  category: string;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  fiber_per_100g?: number | null;
  sodium_mg_per_100g?: number | null;
  is_recipe: boolean;
  servings: number | null;
  ingredients: RecipeIngredient[] | null;
  created_at: string;
  updated_at?: string;
}

export interface BodyMeasurementRow {
  user_id: string;
  entry_date: string;
  waist_cm: number | null;
  hip_cm: number | null;
  chest_cm: number | null;
  thigh_cm: number | null;
  arm_cm: number | null;
  body_fat_pct: number | null;
  updated_at?: string;
}

export interface DayMacroModeRow {
  user_id: string;
  entry_date: string;
  mode: string;
  updated_at?: string;
}

export interface CloudTableBundle {
  settings: UserSettingsRow | null;
  dailyGoals: DailyGoalRow[];
  meals: MealRow[];
  weights: WeightRow[];
  exercises: ExerciseRow[];
  waterLogs: WaterLogRow[];
  favorites: FavoriteFoodRow[];
  combos: SavedComboRow[];
  comboItems: SavedComboItemRow[];
  customFoods: CustomFoodRow[];
  measurements: BodyMeasurementRow[];
  dayMacroModes: DayMacroModeRow[];
}

function toNullableNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/** Converts local TrackerState into normalized row arrays ready for Postgres upserts. */
export function trackerStateToRows(
  userId: string,
  state: TrackerState,
  language: LanguageCode
): CloudTableBundle {
  const settings: UserSettingsRow = {
    user_id: userId,
    goal_kcal: Math.round(state.goal),
    planned_goal_type: state.plannedGoalType,
    profile_sex: state.profile?.sex ?? null,
    profile_age: state.profile?.age ?? null,
    profile_height_cm: state.profile?.heightCm ?? null,
    profile_weight_kg: state.profile?.weightKg ?? null,
    profile_activity: state.profile?.activity ?? null,
    profile_goal: state.profile?.goal ?? null,
    target_weight_kg: state.targetWeightKg,
    eat_back_exercise_calories: Boolean(state.eatBackExerciseCalories),
    water_goal_ml: Math.round(state.waterGoalMl),
    fasting_protocol: state.fastingState.protocol,
    fasting_started_at: state.fastingState.startedAt,
    fasting_completed_count: Math.max(0, Math.floor(state.fastingState.completedCount)),
    fasting_history: Array.isArray(state.fastingState.history)
      ? state.fastingState.history
      : [],
    unit_system: state.unitSystem,
    theme_mode: state.themeMode,
    last_adaptive_checkin_date: state.lastAdaptiveCheckInDate,
    language,
  };

  const dailyGoals: DailyGoalRow[] = Object.entries(state.goalByDate).map(
    ([entryDate, goalKcal]) => ({
      user_id: userId,
      entry_date: entryDate,
      goal_kcal: Math.round(goalKcal),
    })
  );

  const meals: MealRow[] = [];
  for (const [entryDate, list] of Object.entries(state.entriesByDate)) {
    for (const item of list) {
      meals.push({
        user_id: userId,
        id: item.id,
        entry_date: entryDate,
        name: item.name.trim(),
        calories: Math.round(item.calories),
        category: item.category,
        protein_g: typeof item.proteinG === "number" ? item.proteinG : null,
        carbs_g: typeof item.carbsG === "number" ? item.carbsG : null,
        fat_g: typeof item.fatG === "number" ? item.fatG : null,
        fiber_g: typeof item.fiberG === "number" ? item.fiberG : null,
        sodium_mg: typeof item.sodiumMg === "number" ? Math.round(item.sodiumMg) : null,
        created_at: item.createdAt,
      });
    }
  }

  const weights: WeightRow[] = Object.entries(state.weightsByDate).map(
    ([entryDate, weightKg]) => ({
      user_id: userId,
      entry_date: entryDate,
      weight_kg: weightKg,
    })
  );

  const exercises: ExerciseRow[] = [];
  for (const [entryDate, list] of Object.entries(state.exerciseByDate)) {
    for (const item of list) {
      exercises.push({
        user_id: userId,
        id: item.id,
        entry_date: entryDate,
        name: item.name.trim(),
        minutes: Math.round(item.minutes),
        calories_burned: Math.round(item.caloriesBurned),
        created_at: item.createdAt,
      });
    }
  }

  const waterLogs: WaterLogRow[] = Object.entries(state.waterMlByDate).map(
    ([entryDate, amountMl]) => ({
      user_id: userId,
      entry_date: entryDate,
      amount_ml: Math.round(amountMl),
    })
  );

  const favorites: FavoriteFoodRow[] = state.favoriteFoods.map((item) => ({
    user_id: userId,
    id: item.id,
    name: item.name.trim(),
    calories: Math.round(item.calories),
    category: item.category,
    protein_g: typeof item.proteinG === "number" ? item.proteinG : null,
    carbs_g: typeof item.carbsG === "number" ? item.carbsG : null,
    fat_g: typeof item.fatG === "number" ? item.fatG : null,
    fiber_g: typeof item.fiberG === "number" ? item.fiberG : null,
    sodium_mg: typeof item.sodiumMg === "number" ? Math.round(item.sodiumMg) : null,
    created_at: item.createdAt,
  }));

  const combos: SavedComboRow[] = [];
  const comboItems: SavedComboItemRow[] = [];
  for (const combo of state.savedMeals) {
    combos.push({
      user_id: userId,
      id: combo.id,
      name: combo.name.trim(),
      created_at: combo.createdAt,
    });
    combo.items.forEach((sub, position) => {
      comboItems.push({
        user_id: userId,
        combo_id: combo.id,
        position,
        name: sub.name.trim(),
        calories: Math.round(sub.calories),
        category: sub.category,
        protein_g: typeof sub.proteinG === "number" ? sub.proteinG : null,
        carbs_g: typeof sub.carbsG === "number" ? sub.carbsG : null,
        fat_g: typeof sub.fatG === "number" ? sub.fatG : null,
        fiber_g: typeof sub.fiberG === "number" ? sub.fiberG : null,
        sodium_mg: typeof sub.sodiumMg === "number" ? Math.round(sub.sodiumMg) : null,
      });
    });
  }

  const customFoods: CustomFoodRow[] = state.customFoods.map((food) => ({
    user_id: userId,
    id: food.id,
    name: food.name.trim(),
    serving_label: food.servingLabel.trim() || "1 serving",
    default_serving_g: Math.max(1, Math.round(food.defaultServingG)),
    category: food.category,
    calories_per_100g: Math.round(food.per100g.calories),
    protein_per_100g: food.per100g.proteinG,
    carbs_per_100g: food.per100g.carbsG,
    fat_per_100g: food.per100g.fatG,
    fiber_per_100g: typeof food.per100g.fiberG === "number" ? food.per100g.fiberG : null,
    sodium_mg_per_100g:
      typeof food.per100g.sodiumMg === "number" ? Math.round(food.per100g.sodiumMg) : null,
    is_recipe: Boolean(food.isRecipe),
    servings: typeof food.servings === "number" && food.servings >= 1 ? Math.round(food.servings) : null,
    ingredients: Array.isArray(food.ingredients) ? food.ingredients : null,
    created_at: food.createdAt,
  }));

  const measurements: BodyMeasurementRow[] = Object.entries(state.measurementsByDate).map(
    ([entryDate, entry]) => ({
      user_id: userId,
      entry_date: entryDate,
      waist_cm: typeof entry.waistCm === "number" ? entry.waistCm : null,
      hip_cm: typeof entry.hipCm === "number" ? entry.hipCm : null,
      chest_cm: typeof entry.chestCm === "number" ? entry.chestCm : null,
      thigh_cm: typeof entry.thighCm === "number" ? entry.thighCm : null,
      arm_cm: typeof entry.armCm === "number" ? entry.armCm : null,
      body_fat_pct: typeof entry.bodyFatPct === "number" ? entry.bodyFatPct : null,
    })
  );

  const dayMacroModes: DayMacroModeRow[] = Object.entries(state.dayModeByDate).map(
    ([entryDate, mode]) => ({
      user_id: userId,
      entry_date: entryDate,
      mode,
    })
  );

  return {
    settings,
    dailyGoals,
    meals,
    weights,
    exercises,
    waterLogs,
    favorites,
    combos,
    comboItems,
    customFoods,
    measurements,
    dayMacroModes,
  };
}

/** Converts normalized Postgres rows back into a sanitized TrackerState + language + max updated_at. */
export function rowsToTrackerState(bundle: CloudTableBundle): {
  state: TrackerState;
  language: LanguageCode | null;
  hasCloudData: boolean;
  lastRemoteUpdatedAt: string | null;
} {
  const hasCloudData =
    bundle.settings !== null ||
    bundle.meals.length > 0 ||
    bundle.weights.length > 0 ||
    bundle.exercises.length > 0 ||
    bundle.waterLogs.length > 0 ||
    bundle.favorites.length > 0 ||
    bundle.combos.length > 0 ||
    bundle.customFoods.length > 0 ||
    bundle.measurements.length > 0 ||
    bundle.dayMacroModes.length > 0;

  const entriesByDate: Record<string, MealEntry[]> = {};
  for (const row of bundle.meals) {
    const entry: MealEntry = {
      id: row.id,
      name: row.name,
      calories: row.calories,
      category: row.category as MealCategory,
      createdAt: row.created_at,
    };
    const p = toNullableNumber(row.protein_g);
    const c = toNullableNumber(row.carbs_g);
    const f = toNullableNumber(row.fat_g);
    const fib = toNullableNumber(row.fiber_g);
    const sod = toNullableNumber(row.sodium_mg);
    if (p !== null) entry.proteinG = p;
    if (c !== null) entry.carbsG = c;
    if (f !== null) entry.fatG = f;
    if (fib !== null) entry.fiberG = fib;
    if (sod !== null) entry.sodiumMg = sod;
    (entriesByDate[row.entry_date] ??= []).push(entry);
  }

  const goalByDate: Record<string, number> = {};
  for (const row of bundle.dailyGoals) {
    goalByDate[row.entry_date] = row.goal_kcal;
  }

  const weightsByDate: Record<string, number> = {};
  for (const row of bundle.weights) {
    const w = toNullableNumber(row.weight_kg);
    if (w !== null) weightsByDate[row.entry_date] = w;
  }

  const exerciseByDate: Record<string, ExerciseEntry[]> = {};
  for (const row of bundle.exercises) {
    (exerciseByDate[row.entry_date] ??= []).push({
      id: row.id,
      name: row.name,
      minutes: row.minutes,
      caloriesBurned: row.calories_burned,
      createdAt: row.created_at,
    });
  }

  const waterMlByDate: Record<string, number> = {};
  for (const row of bundle.waterLogs) {
    waterMlByDate[row.entry_date] = row.amount_ml;
  }

  const favoriteFoods: FavoriteFood[] = bundle.favorites.map((row) => {
    const fav: FavoriteFood = {
      id: row.id,
      name: row.name,
      calories: row.calories,
      category: row.category as MealCategory,
      createdAt: row.created_at,
    };
    const p = toNullableNumber(row.protein_g);
    const c = toNullableNumber(row.carbs_g);
    const f = toNullableNumber(row.fat_g);
    const fib = toNullableNumber(row.fiber_g);
    const sod = toNullableNumber(row.sodium_mg);
    if (p !== null) fav.proteinG = p;
    if (c !== null) fav.carbsG = c;
    if (f !== null) fav.fatG = f;
    if (fib !== null) fav.fiberG = fib;
    if (sod !== null) fav.sodiumMg = sod;
    return fav;
  });

  const itemsByCombo = new Map<string, SavedComboItemRow[]>();
  for (const item of bundle.comboItems) {
    const list = itemsByCombo.get(item.combo_id) ?? [];
    list.push(item);
    itemsByCombo.set(item.combo_id, list);
  }

  const savedMeals: SavedMealCombo[] = bundle.combos.map((combo) => {
    const sorted = (itemsByCombo.get(combo.id) ?? []).sort((a, b) => a.position - b.position);
    return {
      id: combo.id,
      name: combo.name,
      createdAt: combo.created_at,
      items: sorted.map((sub) => {
        const mapped = {
          name: sub.name,
          calories: sub.calories,
          category: sub.category as MealCategory,
        } as SavedMealCombo["items"][number];
        const p = toNullableNumber(sub.protein_g);
        const c = toNullableNumber(sub.carbs_g);
        const f = toNullableNumber(sub.fat_g);
        const fib = toNullableNumber(sub.fiber_g);
        const sod = toNullableNumber(sub.sodium_mg);
        if (p !== null) mapped.proteinG = p;
        if (c !== null) mapped.carbsG = c;
        if (f !== null) mapped.fatG = f;
        if (fib !== null) mapped.fiberG = fib;
        if (sod !== null) mapped.sodiumMg = sod;
        return mapped;
      }),
    };
  });

  const customFoods: CustomFoodItem[] = bundle.customFoods.map((row) => {
    const fiber = toNullableNumber(row.fiber_per_100g);
    const sodium = toNullableNumber(row.sodium_mg_per_100g);
    return {
      id: row.id,
      name: row.name,
      servingLabel: row.serving_label,
      defaultServingG: row.default_serving_g,
      category: row.category as MealCategory,
      per100g: {
        calories: row.calories_per_100g,
        proteinG: toNullableNumber(row.protein_per_100g) ?? 0,
        carbsG: toNullableNumber(row.carbs_per_100g) ?? 0,
        fatG: toNullableNumber(row.fat_per_100g) ?? 0,
        ...(fiber !== null ? { fiberG: fiber } : {}),
        ...(sodium !== null ? { sodiumMg: Math.round(sodium) } : {}),
      },
      isRecipe: Boolean(row.is_recipe),
      ...(row.servings !== null ? { servings: row.servings } : {}),
      ...(Array.isArray(row.ingredients) ? { ingredients: row.ingredients } : {}),
      createdAt: row.created_at,
    };
  });

  const measurementsByDate: Record<string, BodyMeasurementEntry> = {};
  for (const row of bundle.measurements) {
    const entry: BodyMeasurementEntry = {};
    const waist = toNullableNumber(row.waist_cm);
    const hip = toNullableNumber(row.hip_cm);
    const chest = toNullableNumber(row.chest_cm);
    const thigh = toNullableNumber(row.thigh_cm);
    const arm = toNullableNumber(row.arm_cm);
    const bodyFat = toNullableNumber(row.body_fat_pct);
    if (waist !== null) entry.waistCm = waist;
    if (hip !== null) entry.hipCm = hip;
    if (chest !== null) entry.chestCm = chest;
    if (thigh !== null) entry.thighCm = thigh;
    if (arm !== null) entry.armCm = arm;
    if (bodyFat !== null) entry.bodyFatPct = bodyFat;
    measurementsByDate[row.entry_date] = entry;
  }

  const dayModeByDate: Record<string, DayMacroMode> = {};
  for (const row of bundle.dayMacroModes) {
    if (row.mode === "rest" || row.mode === "training") {
      dayModeByDate[row.entry_date] = row.mode;
    }
  }

  let profile: UserProfile | null = null;
  if (
    bundle.settings &&
    bundle.settings.profile_sex &&
    bundle.settings.profile_age !== null &&
    bundle.settings.profile_height_cm !== null &&
    bundle.settings.profile_weight_kg !== null &&
    bundle.settings.profile_activity &&
    bundle.settings.profile_goal
  ) {
    profile = {
      sex: bundle.settings.profile_sex as Sex,
      age: bundle.settings.profile_age,
      heightCm: toNullableNumber(bundle.settings.profile_height_cm) ?? 0,
      weightKg: toNullableNumber(bundle.settings.profile_weight_kg) ?? 0,
      activity: bundle.settings.profile_activity as ActivityLevel,
      goal: bundle.settings.profile_goal as FitnessGoal,
    };
  }

  const state = sanitizeTrackerState({
    goal: bundle.settings?.goal_kcal ?? 2000,
    plannedGoalType: bundle.settings?.planned_goal_type ?? "",
    profile,
    targetWeightKg: toNullableNumber(bundle.settings?.target_weight_kg) ?? null,
    eatBackExerciseCalories: Boolean(bundle.settings?.eat_back_exercise_calories),
    waterGoalMl: bundle.settings?.water_goal_ml ?? 2000,
    fastingState: {
      protocol: (bundle.settings?.fasting_protocol ?? "16:8") as FastingProtocol,
      startedAt: bundle.settings?.fasting_started_at ?? null,
      completedCount: bundle.settings?.fasting_completed_count ?? 0,
      ...(Array.isArray(bundle.settings?.fasting_history)
        ? { history: bundle.settings.fasting_history }
        : {}),
    },
    unitSystem: bundle.settings?.unit_system === "imperial" ? "imperial" : "metric",
    themeMode:
      bundle.settings?.theme_mode === "light" || bundle.settings?.theme_mode === "dark"
        ? bundle.settings.theme_mode
        : "system",
    lastAdaptiveCheckInDate: bundle.settings?.last_adaptive_checkin_date ?? null,
    entriesByDate,
    goalByDate,
    weightsByDate,
    exerciseByDate,
    waterMlByDate,
    favoriteFoods,
    savedMeals,
    customFoods,
    measurementsByDate,
    dayModeByDate,
    hasCompletedOnboarding: hasCloudData,
    isSampleData: false,
    clearedByUser: !hasCloudData ? false : true,
  });

  let maxMs = 0;
  let lastRemoteUpdatedAt: string | null = null;
  const considerTimestamp = (iso: string | undefined | null) => {
    if (!iso) return;
    const ms = Date.parse(iso);
    if (Number.isFinite(ms) && ms > maxMs) {
      maxMs = ms;
      lastRemoteUpdatedAt = iso;
    }
  };
  considerTimestamp(bundle.settings?.updated_at);
  for (const r of bundle.dailyGoals) considerTimestamp(r.updated_at);
  for (const r of bundle.meals) considerTimestamp(r.updated_at ?? r.created_at);
  for (const r of bundle.weights) considerTimestamp(r.updated_at);
  for (const r of bundle.exercises) considerTimestamp(r.updated_at ?? r.created_at);
  for (const r of bundle.waterLogs) considerTimestamp(r.updated_at);
  for (const r of bundle.favorites) considerTimestamp(r.updated_at ?? r.created_at);
  for (const r of bundle.combos) considerTimestamp(r.updated_at ?? r.created_at);
  for (const r of bundle.customFoods) considerTimestamp(r.updated_at ?? r.created_at);
  for (const r of bundle.measurements) considerTimestamp(r.updated_at);
  for (const r of bundle.dayMacroModes) considerTimestamp(r.updated_at);

  return {
    state,
    language: normalizeLanguage(bundle.settings?.language ?? null),
    hasCloudData,
    lastRemoteUpdatedAt,
  };
}

/** Fetches the signed-in user's full normalized dataset from Supabase. */
export async function fetchCloudState(client: SupabaseClient, userId: string) {
  const [
    settingsRes,
    goalsRes,
    mealsRes,
    weightsRes,
    exercisesRes,
    waterRes,
    favoritesRes,
    combosRes,
    comboItemsRes,
    customFoodsRes,
    measurementsRes,
    dayModesRes,
  ] = await Promise.all([
    client.from("user_settings").select("*").eq("user_id", userId).maybeSingle(),
    client.from("daily_goals").select("user_id,entry_date,goal_kcal,updated_at").eq("user_id", userId),
    client.from("meals").select("*").eq("user_id", userId),
    client.from("weights").select("user_id,entry_date,weight_kg,updated_at").eq("user_id", userId),
    client.from("exercises").select("*").eq("user_id", userId),
    client.from("water_logs").select("user_id,entry_date,amount_ml,updated_at").eq("user_id", userId),
    client.from("favorite_foods").select("*").eq("user_id", userId),
    client.from("saved_combos").select("*").eq("user_id", userId),
    client.from("saved_combo_items").select("*").eq("user_id", userId),
    client.from("custom_foods").select("*").eq("user_id", userId),
    client.from("body_measurements").select("user_id,entry_date,waist_cm,hip_cm,chest_cm,thigh_cm,arm_cm,body_fat_pct,updated_at").eq("user_id", userId),
    client.from("day_macro_modes").select("user_id,entry_date,mode,updated_at").eq("user_id", userId),
  ]);

  const firstError =
    settingsRes.error ??
    goalsRes.error ??
    mealsRes.error ??
    weightsRes.error ??
    exercisesRes.error ??
    waterRes.error ??
    favoritesRes.error ??
    combosRes.error ??
    comboItemsRes.error ??
    customFoodsRes.error ??
    measurementsRes.error ??
    dayModesRes.error;
  if (firstError) {
    throw new Error(firstError.message);
  }

  return rowsToTrackerState({
    settings: (settingsRes.data as UserSettingsRow | null) ?? null,
    dailyGoals: (goalsRes.data as DailyGoalRow[] | null) ?? [],
    meals: (mealsRes.data as MealRow[] | null) ?? [],
    weights: (weightsRes.data as WeightRow[] | null) ?? [],
    exercises: (exercisesRes.data as ExerciseRow[] | null) ?? [],
    waterLogs: (waterRes.data as WaterLogRow[] | null) ?? [],
    favorites: (favoritesRes.data as FavoriteFoodRow[] | null) ?? [],
    combos: (combosRes.data as SavedComboRow[] | null) ?? [],
    comboItems: (comboItemsRes.data as SavedComboItemRow[] | null) ?? [],
    customFoods: (customFoodsRes.data as CustomFoodRow[] | null) ?? [],
    measurements: (measurementsRes.data as BodyMeasurementRow[] | null) ?? [],
    dayMacroModes: (dayModesRes.data as DayMacroModeRow[] | null) ?? [],
  });
}

async function pruneStaleKeys(
  client: SupabaseClient,
  table: string,
  userId: string,
  keyColumn: string,
  keepKeys: ReadonlyArray<string>
) {
  const { data, error } = await client.from(table).select(keyColumn).eq("user_id", userId);
  if (error) throw new Error(error.message);

  const keep = new Set(keepKeys);
  const stale = ((data ?? []) as unknown as Array<Record<string, unknown>>)
    .map((row) => String(row[keyColumn]))
    .filter((key) => !keep.has(key));

  if (stale.length === 0) return;
  const delRes = await client.from(table).delete().eq("user_id", userId).in(keyColumn, stale);
  if (delRes.error) throw new Error(delRes.error.message);
}

/**
 * Safely uploads local state to normalized Postgres tables:
 * upserts current rows first, then prunes stale keys no longer present locally.
 */
export async function pushCloudState(
  client: SupabaseClient,
  userId: string,
  state: TrackerState,
  language: LanguageCode
): Promise<void> {
  const bundle = trackerStateToRows(userId, state, language);

  if (bundle.settings) {
    const res = await client
      .from("user_settings")
      .upsert(bundle.settings, { onConflict: "user_id" });
    if (res.error) throw new Error(res.error.message);
  }

  const upsertTable = async (table: string, rows: object[], onConflict: string) => {
    if (rows.length === 0) return;
    const res = await client.from(table).upsert(rows, { onConflict });
    if (res.error) throw new Error(res.error.message);
  };

  await upsertTable("daily_goals", bundle.dailyGoals, "user_id,entry_date");
  await upsertTable("meals", bundle.meals, "user_id,id");
  await upsertTable("weights", bundle.weights, "user_id,entry_date");
  await upsertTable("exercises", bundle.exercises, "user_id,id");
  await upsertTable("water_logs", bundle.waterLogs, "user_id,entry_date");
  await upsertTable("favorite_foods", bundle.favorites, "user_id,id");
  await upsertTable("saved_combos", bundle.combos, "user_id,id");
  await upsertTable("saved_combo_items", bundle.comboItems, "user_id,combo_id,position");
  await upsertTable("custom_foods", bundle.customFoods, "user_id,id");
  await upsertTable("body_measurements", bundle.measurements, "user_id,entry_date");
  await upsertTable("day_macro_modes", bundle.dayMacroModes, "user_id,entry_date");

  await pruneStaleKeys(
    client,
    "daily_goals",
    userId,
    "entry_date",
    bundle.dailyGoals.map((r) => r.entry_date)
  );
  await pruneStaleKeys(
    client,
    "meals",
    userId,
    "id",
    bundle.meals.map((r) => r.id)
  );
  await pruneStaleKeys(
    client,
    "weights",
    userId,
    "entry_date",
    bundle.weights.map((r) => r.entry_date)
  );
  await pruneStaleKeys(
    client,
    "exercises",
    userId,
    "id",
    bundle.exercises.map((r) => r.id)
  );
  await pruneStaleKeys(
    client,
    "water_logs",
    userId,
    "entry_date",
    bundle.waterLogs.map((r) => r.entry_date)
  );
  await pruneStaleKeys(
    client,
    "favorite_foods",
    userId,
    "id",
    bundle.favorites.map((r) => r.id)
  );
  await pruneStaleKeys(
    client,
    "saved_combos",
    userId,
    "id",
    bundle.combos.map((r) => r.id)
  );
  await pruneStaleKeys(
    client,
    "custom_foods",
    userId,
    "id",
    bundle.customFoods.map((r) => r.id)
  );
  await pruneStaleKeys(
    client,
    "body_measurements",
    userId,
    "entry_date",
    bundle.measurements.map((r) => r.entry_date)
  );
  await pruneStaleKeys(
    client,
    "day_macro_modes",
    userId,
    "entry_date",
    bundle.dayMacroModes.map((r) => r.entry_date)
  );

  // Remove trailing combo items if a combo shrank in item count.
  if (bundle.combos.length > 0) {
    const validPositions = new Set(
      bundle.comboItems.map((r) => `${r.combo_id}|${r.position}`)
    );
    const existingRes = await client
      .from("saved_combo_items")
      .select("combo_id,position")
      .eq("user_id", userId);
    if (existingRes.error) throw new Error(existingRes.error.message);

    for (const row of (existingRes.data ?? []) as Array<{ combo_id: string; position: number }>) {
      if (!validPositions.has(`${row.combo_id}|${row.position}`)) {
        const del = await client
          .from("saved_combo_items")
          .delete()
          .eq("user_id", userId)
          .eq("combo_id", row.combo_id)
          .eq("position", row.position);
        if (del.error) throw new Error(del.error.message);
      }
    }
  }
}
