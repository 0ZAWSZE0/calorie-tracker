import AsyncStorage from "@react-native-async-storage/async-storage";
import type { LanguageCode, TrackerState } from "../types/tracker";
import { DEFAULT_LANGUAGE, normalizeLanguage } from "./i18n";

export type StorageEngine = "sqlite" | "async-storage";

export const LEGACY_STORAGE_KEY = "calorieTrackerData.v1";
export const LEGACY_LANG_STORAGE_KEY = "calorieTrackerLanguage.v1";
export const SYNC_META_STORAGE_KEY = "calorieTrackerSyncMeta.v1";

export interface SyncMeta {
  /** Monotonically increasing local mutation counter. */
  localRevision: number;
  /** Last local revision that was confirmed uploaded to Supabase. */
  lastSyncedRevision: number;
  /** ISO timestamp of the latest local edit (used for LWW tie-breaking). */
  lastLocalEditAt: string | null;
  /** ISO timestamp of the latest successful cloud sync. */
  lastSyncedAt: string | null;
  /** True whenever local state has unsynced edits waiting to push. */
  dirty: boolean;
  /** Serialized TrackerState snapshot from the last successful sync (3-way merge base). */
  baseSnapshotJson: string | null;
}

export function createDefaultSyncMeta(): SyncMeta {
  return {
    localRevision: 0,
    lastSyncedRevision: 0,
    lastLocalEditAt: null,
    lastSyncedAt: null,
    dirty: false,
    baseSnapshotJson: null,
  };
}

export function sanitizeSyncMeta(raw: unknown): SyncMeta {
  if (!raw || typeof raw !== "object") return createDefaultSyncMeta();
  const obj = raw as Partial<SyncMeta>;
  const localRevision =
    typeof obj.localRevision === "number" && Number.isFinite(obj.localRevision) && obj.localRevision >= 0
      ? Math.floor(obj.localRevision)
      : 0;
  const lastSyncedRevision =
    typeof obj.lastSyncedRevision === "number" &&
    Number.isFinite(obj.lastSyncedRevision) &&
    obj.lastSyncedRevision >= 0
      ? Math.floor(obj.lastSyncedRevision)
      : 0;
  return {
    localRevision,
    lastSyncedRevision,
    lastLocalEditAt: typeof obj.lastLocalEditAt === "string" && obj.lastLocalEditAt ? obj.lastLocalEditAt : null,
    lastSyncedAt: typeof obj.lastSyncedAt === "string" && obj.lastSyncedAt ? obj.lastSyncedAt : null,
    dirty: Boolean(obj.dirty),
    baseSnapshotJson:
      typeof obj.baseSnapshotJson === "string" && obj.baseSnapshotJson ? obj.baseSnapshotJson : null,
  };
}

export const SQLITE_SCHEMA_SQL = `
pragma journal_mode = wal;
pragma foreign_keys = on;

create table if not exists kv_meta (
  key text primary key not null,
  value text not null
);

create table if not exists daily_goals (
  entry_date text primary key not null,
  goal_kcal integer not null
);

create table if not exists meals (
  id text primary key not null,
  entry_date text not null,
  name text not null,
  calories integer not null,
  category text not null,
  protein_g real,
  carbs_g real,
  fat_g real,
  fiber_g real,
  sodium_mg integer,
  created_at text not null
);
create index if not exists idx_meals_date on meals (entry_date);

create table if not exists weights (
  entry_date text primary key not null,
  weight_kg real not null
);

create table if not exists exercises (
  id text primary key not null,
  entry_date text not null,
  name text not null,
  minutes integer not null,
  calories_burned integer not null,
  created_at text not null
);
create index if not exists idx_exercises_date on exercises (entry_date);

create table if not exists water_logs (
  entry_date text primary key not null,
  amount_ml integer not null
);

create table if not exists favorite_foods (
  id text primary key not null,
  position integer not null,
  name text not null,
  calories integer not null,
  category text not null,
  protein_g real,
  carbs_g real,
  fat_g real,
  fiber_g real,
  sodium_mg integer,
  created_at text not null
);

create table if not exists saved_combos (
  id text primary key not null,
  position integer not null,
  name text not null,
  created_at text not null
);

create table if not exists saved_combo_items (
  combo_id text not null,
  position integer not null,
  name text not null,
  calories integer not null,
  category text not null,
  protein_g real,
  carbs_g real,
  fat_g real,
  fiber_g real,
  sodium_mg integer,
  primary key (combo_id, position),
  foreign key (combo_id) references saved_combos (id) on delete cascade
);

create table if not exists custom_foods (
  id text primary key not null,
  position integer not null,
  name text not null,
  serving_label text not null,
  default_serving_g integer not null,
  category text not null,
  calories_per_100g integer not null,
  protein_per_100g real not null,
  carbs_per_100g real not null,
  fat_per_100g real not null,
  fiber_per_100g real,
  sodium_mg_per_100g integer,
  is_recipe integer not null,
  servings integer,
  ingredients_json text,
  created_at text not null
);

create table if not exists body_measurements (
  entry_date text primary key not null,
  waist_cm real,
  hip_cm real,
  chest_cm real,
  thigh_cm real,
  arm_cm real,
  body_fat_pct real
);

create table if not exists day_macro_modes (
  entry_date text primary key not null,
  mode text not null
);
`;

export interface LocalStoreAdapter {
  readonly engine: StorageEngine;
  readRawState: () => Promise<unknown | null>;
  writeState: (state: TrackerState) => Promise<void>;
  readLanguage: () => Promise<LanguageCode | null>;
  writeLanguage: (langCode: LanguageCode) => Promise<void>;
  readSyncMeta: () => Promise<SyncMeta>;
  writeSyncMeta: (meta: SyncMeta) => Promise<void>;
}

/** Shared AsyncStorage implementation used on Web and in pure Node tests. */
export function createAsyncStorageAdapter(): LocalStoreAdapter {
  return {
    engine: "async-storage",
    async readRawState(): Promise<unknown | null> {
      try {
        const raw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as unknown) : null;
      } catch {
        return null;
      }
    },
    async writeState(state: TrackerState): Promise<void> {
      try {
        await AsyncStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage quota or transient errors so UI stays responsive.
      }
    },
    async readLanguage(): Promise<LanguageCode | null> {
      try {
        const saved = await AsyncStorage.getItem(LEGACY_LANG_STORAGE_KEY);
        return normalizeLanguage(saved);
      } catch {
        return null;
      }
    },
    async writeLanguage(langCode: LanguageCode): Promise<void> {
      try {
        await AsyncStorage.setItem(LEGACY_LANG_STORAGE_KEY, langCode ?? DEFAULT_LANGUAGE);
      } catch {
        // Ignore storage errors so language switching continues in memory.
      }
    },
    async readSyncMeta(): Promise<SyncMeta> {
      try {
        const raw = await AsyncStorage.getItem(SYNC_META_STORAGE_KEY);
        return raw ? sanitizeSyncMeta(JSON.parse(raw)) : createDefaultSyncMeta();
      } catch {
        return createDefaultSyncMeta();
      }
    },
    async writeSyncMeta(meta: SyncMeta): Promise<void> {
      try {
        await AsyncStorage.setItem(SYNC_META_STORAGE_KEY, JSON.stringify(meta));
      } catch {
        // Ignore storage errors; sync will retry cleanly next pass.
      }
    },
  };
}
