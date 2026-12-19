import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ActivityLevel,
  ExerciseEntry,
  FastingProtocol,
  FavoriteFood,
  FitnessGoal,
  LanguageCode,
  MealCategory,
  MealEntry,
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
  water_goal_ml: number;
  fasting_protocol: string;
  fasting_started_at: string | null;
  fasting_completed_count: number;
  language: string;
}

export interface DailyGoalRow {
  user_id: string;
  entry_date: string;
  goal_kcal: number;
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
  created_at: string;
}

export interface WeightRow {
  user_id: string;
  entry_date: string;
  weight_kg: number;
}

export interface ExerciseRow {
  user_id: string;
  id: string;
  entry_date: string;
  name: string;
  minutes: number;
  calories_burned: number;
  created_at: string;
}

export interface WaterLogRow {
  user_id: string;
  entry_date: string;
  amount_ml: number;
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
  created_at: string;
}

export interface SavedComboRow {
  user_id: string;
  id: string;
  name: string;
  created_at: string;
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
    water_goal_ml: Math.round(state.waterGoalMl),
    fasting_protocol: state.fastingState.protocol,
    fasting_started_at: state.fastingState.startedAt,
    fasting_completed_count: Math.max(0, Math.floor(state.fastingState.completedCount)),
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
      });
    });
  }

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
  };
}

/** Converts normalized Postgres rows back into a sanitized TrackerState + language. */
export function rowsToTrackerState(bundle: CloudTableBundle): {
  state: TrackerState;
  language: LanguageCode | null;
  hasCloudData: boolean;
} {
  const hasCloudData =
    bundle.settings !== null ||
    bundle.meals.length > 0 ||
    bundle.weights.length > 0 ||
    bundle.exercises.length > 0 ||
    bundle.waterLogs.length > 0 ||
    bundle.favorites.length > 0 ||
    bundle.combos.length > 0;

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
    if (p !== null) entry.proteinG = p;
    if (c !== null) entry.carbsG = c;
    if (f !== null) entry.fatG = f;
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
    if (p !== null) fav.proteinG = p;
    if (c !== null) fav.carbsG = c;
    if (f !== null) fav.fatG = f;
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
        if (p !== null) mapped.proteinG = p;
        if (c !== null) mapped.carbsG = c;
        if (f !== null) mapped.fatG = f;
        return mapped;
      }),
    };
  });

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
    waterGoalMl: bundle.settings?.water_goal_ml ?? 2000,
    fastingState: {
      protocol: (bundle.settings?.fasting_protocol ?? "16:8") as FastingProtocol,
      startedAt: bundle.settings?.fasting_started_at ?? null,
      completedCount: bundle.settings?.fasting_completed_count ?? 0,
    },
    entriesByDate,
    goalByDate,
    weightsByDate,
    exerciseByDate,
    waterMlByDate,
    favoriteFoods,
    savedMeals,
    isSampleData: false,
    clearedByUser: !hasCloudData ? false : true,
  });

  return {
    state,
    language: normalizeLanguage(bundle.settings?.language ?? null),
    hasCloudData,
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
  ] = await Promise.all([
    client.from("user_settings").select("*").eq("user_id", userId).maybeSingle(),
    client.from("daily_goals").select("user_id,entry_date,goal_kcal").eq("user_id", userId),
    client.from("meals").select("*").eq("user_id", userId),
    client.from("weights").select("user_id,entry_date,weight_kg").eq("user_id", userId),
    client.from("exercises").select("*").eq("user_id", userId),
    client.from("water_logs").select("user_id,entry_date,amount_ml").eq("user_id", userId),
    client.from("favorite_foods").select("*").eq("user_id", userId),
    client.from("saved_combos").select("*").eq("user_id", userId),
    client.from("saved_combo_items").select("*").eq("user_id", userId),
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
    comboItemsRes.error;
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
