import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SQLite from "expo-sqlite";
import type {
  BodyMeasurementEntry,
  CustomFoodItem,
  DayMacroMode,
  ExerciseEntry,
  FavoriteFood,
  LanguageCode,
  MealCategory,
  MealEntry,
  RecipeIngredient,
  SavedMealCombo,
  TrackerState,
} from "../types/tracker";
import { DEFAULT_LANGUAGE, normalizeLanguage } from "./i18n";
import {
  createDefaultSyncMeta,
  LEGACY_LANG_STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  sanitizeSyncMeta,
  SQLITE_SCHEMA_SQL,
  SYNC_META_STORAGE_KEY,
  type LocalStoreAdapter,
  type StorageEngine,
  type SyncMeta,
} from "./localStore.shared";

export * from "./localStore.shared";

const DB_NAME = "calorie-tracker.db";
const KEY_SETTINGS = "settings_json";
const KEY_LANGUAGE = "language";
const KEY_SYNC_META = "sync_meta_json";
const KEY_MIGRATED = "migrated_from_async_storage_v1";

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function ensureSqliteColumns(db: SQLite.SQLiteDatabase): Promise<void> {
  const cols = await db.getAllAsync<{ name: string }>("pragma table_info(custom_foods)");
  const existing = new Set(cols.map((c) => c.name));
  if (!existing.has("fiber_per_100g")) {
    await db.execAsync("alter table custom_foods add column fiber_per_100g real");
  }
  if (!existing.has("sodium_mg_per_100g")) {
    await db.execAsync("alter table custom_foods add column sodium_mg_per_100g integer");
  }
}

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(SQLITE_SCHEMA_SQL);
      await ensureSqliteColumns(db);
      await migrateLegacyAsyncStorageIfNeeded(db);
      return db;
    })().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

async function writeStateIntoDb(db: SQLite.SQLiteDatabase, state: TrackerState): Promise<void> {
  const settingsPayload = JSON.stringify({
    goal: state.goal,
    targetWeightKg: state.targetWeightKg,
    eatBackExerciseCalories: state.eatBackExerciseCalories,
    waterGoalMl: state.waterGoalMl,
    fastingState: state.fastingState,
    profile: state.profile,
    plannedGoalType: state.plannedGoalType,
    unitSystem: state.unitSystem,
    themeMode: state.themeMode,
    lastAdaptiveCheckInDate: state.lastAdaptiveCheckInDate,
    hasCompletedOnboarding: state.hasCompletedOnboarding,
    isSampleData: state.isSampleData,
    clearedByUser: state.clearedByUser,
  });

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "insert into kv_meta (key, value) values (?, ?) on conflict(key) do update set value = excluded.value",
      KEY_SETTINGS,
      settingsPayload
    );

    await db.execAsync(`
      delete from daily_goals;
      delete from meals;
      delete from weights;
      delete from exercises;
      delete from water_logs;
      delete from favorite_foods;
      delete from saved_combo_items;
      delete from saved_combos;
      delete from custom_foods;
      delete from body_measurements;
      delete from day_macro_modes;
    `);

    for (const [dateKey, goalKcal] of Object.entries(state.goalByDate)) {
      await db.runAsync(
        "insert into daily_goals (entry_date, goal_kcal) values (?, ?)",
        dateKey,
        Math.round(goalKcal)
      );
    }

    for (const [dateKey, list] of Object.entries(state.entriesByDate)) {
      for (const entry of list) {
        await db.runAsync(
          `insert into meals
            (id, entry_date, name, calories, category, protein_g, carbs_g, fat_g, fiber_g, sodium_mg, created_at)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          entry.id,
          dateKey,
          entry.name,
          Math.round(entry.calories),
          entry.category,
          entry.proteinG ?? null,
          entry.carbsG ?? null,
          entry.fatG ?? null,
          entry.fiberG ?? null,
          typeof entry.sodiumMg === "number" ? Math.round(entry.sodiumMg) : null,
          entry.createdAt
        );
      }
    }

    for (const [dateKey, weightKg] of Object.entries(state.weightsByDate)) {
      await db.runAsync(
        "insert into weights (entry_date, weight_kg) values (?, ?)",
        dateKey,
        weightKg
      );
    }

    for (const [dateKey, list] of Object.entries(state.exerciseByDate)) {
      for (const ex of list) {
        await db.runAsync(
          "insert into exercises (id, entry_date, name, minutes, calories_burned, created_at) values (?, ?, ?, ?, ?, ?)",
          ex.id,
          dateKey,
          ex.name,
          Math.round(ex.minutes),
          Math.round(ex.caloriesBurned),
          ex.createdAt
        );
      }
    }

    for (const [dateKey, amountMl] of Object.entries(state.waterMlByDate)) {
      await db.runAsync(
        "insert into water_logs (entry_date, amount_ml) values (?, ?)",
        dateKey,
        Math.round(amountMl)
      );
    }

    for (let i = 0; i < state.favoriteFoods.length; i += 1) {
      const fav = state.favoriteFoods[i];
      await db.runAsync(
        `insert into favorite_foods
          (id, position, name, calories, category, protein_g, carbs_g, fat_g, fiber_g, sodium_mg, created_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        fav.id,
        i,
        fav.name,
        Math.round(fav.calories),
        fav.category,
        fav.proteinG ?? null,
        fav.carbsG ?? null,
        fav.fatG ?? null,
        fav.fiberG ?? null,
        typeof fav.sodiumMg === "number" ? Math.round(fav.sodiumMg) : null,
        fav.createdAt
      );
    }

    for (let i = 0; i < state.savedMeals.length; i += 1) {
      const combo = state.savedMeals[i];
      await db.runAsync(
        "insert into saved_combos (id, position, name, created_at) values (?, ?, ?, ?)",
        combo.id,
        i,
        combo.name,
        combo.createdAt
      );
      for (let j = 0; j < combo.items.length; j += 1) {
        const sub = combo.items[j];
        await db.runAsync(
          `insert into saved_combo_items
            (combo_id, position, name, calories, category, protein_g, carbs_g, fat_g, fiber_g, sodium_mg)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          combo.id,
          j,
          sub.name,
          Math.round(sub.calories),
          sub.category,
          sub.proteinG ?? null,
          sub.carbsG ?? null,
          sub.fatG ?? null,
          sub.fiberG ?? null,
          typeof sub.sodiumMg === "number" ? Math.round(sub.sodiumMg) : null
        );
      }
    }

    for (let i = 0; i < state.customFoods.length; i += 1) {
      const food = state.customFoods[i];
      await db.runAsync(
        `insert into custom_foods
          (id, position, name, serving_label, default_serving_g, category, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, fiber_per_100g, sodium_mg_per_100g, is_recipe, servings, ingredients_json, created_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        food.id,
        i,
        food.name,
        food.servingLabel,
        Math.round(food.defaultServingG),
        food.category,
        Math.round(food.per100g.calories),
        food.per100g.proteinG,
        food.per100g.carbsG,
        food.per100g.fatG,
        food.per100g.fiberG ?? null,
        typeof food.per100g.sodiumMg === "number" ? Math.round(food.per100g.sodiumMg) : null,
        food.isRecipe ? 1 : 0,
        food.servings ?? null,
        food.ingredients ? JSON.stringify(food.ingredients) : null,
        food.createdAt
      );
    }

    for (const [dateKey, entry] of Object.entries(state.measurementsByDate)) {
      await db.runAsync(
        `insert into body_measurements
          (entry_date, waist_cm, hip_cm, chest_cm, thigh_cm, arm_cm, body_fat_pct)
         values (?, ?, ?, ?, ?, ?, ?)`,
        dateKey,
        entry.waistCm ?? null,
        entry.hipCm ?? null,
        entry.chestCm ?? null,
        entry.thighCm ?? null,
        entry.armCm ?? null,
        entry.bodyFatPct ?? null
      );
    }

    for (const [dateKey, mode] of Object.entries(state.dayModeByDate)) {
      await db.runAsync(
        "insert into day_macro_modes (entry_date, mode) values (?, ?)",
        dateKey,
        mode
      );
    }
  });
}

async function migrateLegacyAsyncStorageIfNeeded(db: SQLite.SQLiteDatabase): Promise<void> {
  const flag = await db.getFirstAsync<{ value: string }>(
    "select value from kv_meta where key = ?",
    KEY_MIGRATED
  );
  if (flag?.value === "1") return;

  try {
    const existingSettings = await db.getFirstAsync<{ value: string }>(
      "select value from kv_meta where key = ?",
      KEY_SETTINGS
    );

    if (!existingSettings) {
      const legacyRaw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as Partial<TrackerState>;
        await writeStateIntoDb(db, {
          goal: typeof parsed.goal === "number" ? parsed.goal : 2000,
          entriesByDate: parsed.entriesByDate ?? {},
          goalByDate: parsed.goalByDate ?? {},
          weightsByDate: parsed.weightsByDate ?? {},
          targetWeightKg: parsed.targetWeightKg ?? null,
          exerciseByDate: parsed.exerciseByDate ?? {},
          eatBackExerciseCalories: Boolean(parsed.eatBackExerciseCalories),
          savedMeals: Array.isArray(parsed.savedMeals) ? parsed.savedMeals : [],
          customFoods: Array.isArray(parsed.customFoods) ? parsed.customFoods : [],
          measurementsByDate: parsed.measurementsByDate ?? {},
          dayModeByDate: parsed.dayModeByDate ?? {},
          waterMlByDate: parsed.waterMlByDate ?? {},
          waterGoalMl: typeof parsed.waterGoalMl === "number" ? parsed.waterGoalMl : 2000,
          fastingState: parsed.fastingState ?? {
            protocol: "16:8",
            startedAt: null,
            completedCount: 0,
          },
          favoriteFoods: Array.isArray(parsed.favoriteFoods) ? parsed.favoriteFoods : [],
          profile: parsed.profile ?? null,
          plannedGoalType: parsed.plannedGoalType ?? "",
          unitSystem: parsed.unitSystem === "imperial" ? "imperial" : "metric",
          themeMode:
            parsed.themeMode === "light" || parsed.themeMode === "dark"
              ? parsed.themeMode
              : "system",
          lastAdaptiveCheckInDate:
            typeof parsed.lastAdaptiveCheckInDate === "string"
              ? parsed.lastAdaptiveCheckInDate
              : null,
          hasCompletedOnboarding: Boolean(parsed.hasCompletedOnboarding),
          isSampleData: Boolean(parsed.isSampleData),
          clearedByUser: Boolean(parsed.clearedByUser),
        });
      }
    }

    const legacyLang = await AsyncStorage.getItem(LEGACY_LANG_STORAGE_KEY);
    if (legacyLang) {
      const norm = normalizeLanguage(legacyLang);
      if (norm) {
        await db.runAsync(
          "insert into kv_meta (key, value) values (?, ?) on conflict(key) do nothing",
          KEY_LANGUAGE,
          norm
        );
      }
    }

    const legacySyncMeta = await AsyncStorage.getItem(SYNC_META_STORAGE_KEY);
    if (legacySyncMeta) {
      await db.runAsync(
        "insert into kv_meta (key, value) values (?, ?) on conflict(key) do nothing",
        KEY_SYNC_META,
        legacySyncMeta
      );
    }

    await db.runAsync(
      "insert into kv_meta (key, value) values (?, ?) on conflict(key) do update set value = excluded.value",
      KEY_MIGRATED,
      "1"
    );
  } catch {
    // Do not block startup if legacy migration fails; app still uses SQLite safely.
  }
}

async function readStateFromDb(db: SQLite.SQLiteDatabase): Promise<unknown | null> {
  const settingsRow = await db.getFirstAsync<{ value: string }>(
    "select value from kv_meta where key = ?",
    KEY_SETTINGS
  );
  if (!settingsRow?.value) return null;

  const settings = JSON.parse(settingsRow.value) as Record<string, unknown>;
  const [
    dailyGoalsRows,
    mealsRows,
    weightsRows,
    exerciseRows,
    waterRows,
    favoriteRows,
    comboRows,
    comboItemRows,
    customFoodRows,
    measurementRows,
    dayModeRows,
  ] = await Promise.all([
    db.getAllAsync<{ entry_date: string; goal_kcal: number }>("select * from daily_goals"),
    db.getAllAsync<{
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
    }>("select * from meals order by created_at asc, id asc"),
    db.getAllAsync<{ entry_date: string; weight_kg: number }>("select * from weights"),
    db.getAllAsync<{
      id: string;
      entry_date: string;
      name: string;
      minutes: number;
      calories_burned: number;
      created_at: string;
    }>("select * from exercises order by created_at asc, id asc"),
    db.getAllAsync<{ entry_date: string; amount_ml: number }>("select * from water_logs"),
    db.getAllAsync<{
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
    }>("select * from favorite_foods order by position asc"),
    db.getAllAsync<{ id: string; name: string; created_at: string }>(
      "select * from saved_combos order by position asc"
    ),
    db.getAllAsync<{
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
    }>("select * from saved_combo_items order by combo_id asc, position asc"),
    db.getAllAsync<{
      id: string;
      name: string;
      serving_label: string;
      default_serving_g: number;
      category: string;
      calories_per_100g: number;
      protein_per_100g: number;
      carbs_per_100g: number;
      fat_per_100g: number;
      fiber_per_100g: number | null;
      sodium_mg_per_100g: number | null;
      is_recipe: number;
      servings: number | null;
      ingredients_json: string | null;
      created_at: string;
    }>("select * from custom_foods order by position asc"),
    db.getAllAsync<{
      entry_date: string;
      waist_cm: number | null;
      hip_cm: number | null;
      chest_cm: number | null;
      thigh_cm: number | null;
      arm_cm: number | null;
      body_fat_pct: number | null;
    }>("select * from body_measurements"),
    db.getAllAsync<{ entry_date: string; mode: string }>("select * from day_macro_modes"),
  ]);

  const goalByDate: Record<string, number> = {};
  for (const r of dailyGoalsRows) goalByDate[r.entry_date] = r.goal_kcal;

  const entriesByDate: Record<string, MealEntry[]> = {};
  for (const r of mealsRows) {
    const entry: MealEntry = {
      id: r.id,
      name: r.name,
      calories: r.calories,
      category: r.category as MealCategory,
      createdAt: r.created_at,
    };
    if (r.protein_g !== null) entry.proteinG = r.protein_g;
    if (r.carbs_g !== null) entry.carbsG = r.carbs_g;
    if (r.fat_g !== null) entry.fatG = r.fat_g;
    if (r.fiber_g !== null) entry.fiberG = r.fiber_g;
    if (r.sodium_mg !== null) entry.sodiumMg = r.sodium_mg;
    (entriesByDate[r.entry_date] ??= []).push(entry);
  }

  const weightsByDate: Record<string, number> = {};
  for (const r of weightsRows) weightsByDate[r.entry_date] = r.weight_kg;

  const exerciseByDate: Record<string, ExerciseEntry[]> = {};
  for (const r of exerciseRows) {
    (exerciseByDate[r.entry_date] ??= []).push({
      id: r.id,
      name: r.name,
      minutes: r.minutes,
      caloriesBurned: r.calories_burned,
      createdAt: r.created_at,
    });
  }

  const waterMlByDate: Record<string, number> = {};
  for (const r of waterRows) waterMlByDate[r.entry_date] = r.amount_ml;

  const favoriteFoods: FavoriteFood[] = favoriteRows.map((r) => {
    const fav: FavoriteFood = {
      id: r.id,
      name: r.name,
      calories: r.calories,
      category: r.category as MealCategory,
      createdAt: r.created_at,
    };
    if (r.protein_g !== null) fav.proteinG = r.protein_g;
    if (r.carbs_g !== null) fav.carbsG = r.carbs_g;
    if (r.fat_g !== null) fav.fatG = r.fat_g;
    if (r.fiber_g !== null) fav.fiberG = r.fiber_g;
    if (r.sodium_mg !== null) fav.sodiumMg = r.sodium_mg;
    return fav;
  });

  const comboItemsMap = new Map<string, SavedMealCombo["items"]>();
  for (const sub of comboItemRows) {
    const list = comboItemsMap.get(sub.combo_id) ?? [];
    const item = {
      name: sub.name,
      calories: sub.calories,
      category: sub.category as MealCategory,
    } as SavedMealCombo["items"][number];
    if (sub.protein_g !== null) item.proteinG = sub.protein_g;
    if (sub.carbs_g !== null) item.carbsG = sub.carbs_g;
    if (sub.fat_g !== null) item.fatG = sub.fat_g;
    if (sub.fiber_g !== null) item.fiberG = sub.fiber_g;
    if (sub.sodium_mg !== null) item.sodiumMg = sub.sodium_mg;
    list.push(item);
    comboItemsMap.set(sub.combo_id, list);
  }

  const savedMeals: SavedMealCombo[] = comboRows.map((c) => ({
    id: c.id,
    name: c.name,
    createdAt: c.created_at,
    items: comboItemsMap.get(c.id) ?? [],
  }));

  const customFoods: CustomFoodItem[] = customFoodRows.map((r) => {
    let ingredients: RecipeIngredient[] | undefined;
    if (r.ingredients_json) {
      try {
        const parsed = JSON.parse(r.ingredients_json);
        if (Array.isArray(parsed)) ingredients = parsed as RecipeIngredient[];
      } catch {
        ingredients = undefined;
      }
    }
    return {
      id: r.id,
      name: r.name,
      servingLabel: r.serving_label,
      defaultServingG: r.default_serving_g,
      category: r.category as MealCategory,
      per100g: {
        calories: r.calories_per_100g,
        proteinG: r.protein_per_100g,
        carbsG: r.carbs_per_100g,
        fatG: r.fat_per_100g,
        ...(r.fiber_per_100g !== null ? { fiberG: r.fiber_per_100g } : {}),
        ...(r.sodium_mg_per_100g !== null ? { sodiumMg: r.sodium_mg_per_100g } : {}),
      },
      isRecipe: r.is_recipe === 1,
      ...(r.servings !== null ? { servings: r.servings } : {}),
      ...(ingredients ? { ingredients } : {}),
      createdAt: r.created_at,
    };
  });

  const measurementsByDate: Record<string, BodyMeasurementEntry> = {};
  for (const r of measurementRows) {
    const entry: BodyMeasurementEntry = {};
    if (r.waist_cm !== null) entry.waistCm = r.waist_cm;
    if (r.hip_cm !== null) entry.hipCm = r.hip_cm;
    if (r.chest_cm !== null) entry.chestCm = r.chest_cm;
    if (r.thigh_cm !== null) entry.thighCm = r.thigh_cm;
    if (r.arm_cm !== null) entry.armCm = r.arm_cm;
    if (r.body_fat_pct !== null) entry.bodyFatPct = r.body_fat_pct;
    measurementsByDate[r.entry_date] = entry;
  }

  const dayModeByDate: Record<string, DayMacroMode> = {};
  for (const r of dayModeRows) {
    if (r.mode === "rest" || r.mode === "training") {
      dayModeByDate[r.entry_date] = r.mode;
    }
  }

  return {
    ...settings,
    goalByDate,
    entriesByDate,
    weightsByDate,
    exerciseByDate,
    waterMlByDate,
    favoriteFoods,
    savedMeals,
    customFoods,
    measurementsByDate,
    dayModeByDate,
  };
}

export const STORAGE_ENGINE: StorageEngine = "sqlite";

export const localStore: LocalStoreAdapter = {
  engine: "sqlite",
  async readRawState(): Promise<unknown | null> {
    try {
      const db = await getDb();
      return await readStateFromDb(db);
    } catch {
      return null;
    }
  },
  async writeState(state: TrackerState): Promise<void> {
    try {
      const db = await getDb();
      await writeStateIntoDb(db, state);
    } catch {
      // Keep UI responsive if SQLite write encounters a transient error.
    }
  },
  async readLanguage(): Promise<LanguageCode | null> {
    try {
      const db = await getDb();
      const row = await db.getFirstAsync<{ value: string }>(
        "select value from kv_meta where key = ?",
        KEY_LANGUAGE
      );
      return normalizeLanguage(row?.value ?? null);
    } catch {
      return null;
    }
  },
  async writeLanguage(langCode: LanguageCode): Promise<void> {
    try {
      const db = await getDb();
      await db.runAsync(
        "insert into kv_meta (key, value) values (?, ?) on conflict(key) do update set value = excluded.value",
        KEY_LANGUAGE,
        langCode ?? DEFAULT_LANGUAGE
      );
    } catch {
      // Ignore transient write failures.
    }
  },
  async readSyncMeta(): Promise<SyncMeta> {
    try {
      const db = await getDb();
      const row = await db.getFirstAsync<{ value: string }>(
        "select value from kv_meta where key = ?",
        KEY_SYNC_META
      );
      return row?.value ? sanitizeSyncMeta(JSON.parse(row.value)) : createDefaultSyncMeta();
    } catch {
      return createDefaultSyncMeta();
    }
  },
  async writeSyncMeta(meta: SyncMeta): Promise<void> {
    try {
      const db = await getDb();
      await db.runAsync(
        "insert into kv_meta (key, value) values (?, ?) on conflict(key) do update set value = excluded.value",
        KEY_SYNC_META,
        JSON.stringify(meta)
      );
    } catch {
      // Ignore transient write failures.
    }
  },
};
