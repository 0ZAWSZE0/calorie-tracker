import type { LanguageCode, TrackerState } from "../types/tracker";
import type { SyncMeta } from "./localStore";

export const AUTO_SYNC_DEBOUNCE_MS = 2500;
export const AUTO_PULL_RESUME_COOLDOWN_MS = 60 * 1000;

export interface MergeResult {
  merged: TrackerState;
  mergedLanguage: LanguageCode | null;
  conflictCount: number;
  shouldPush: boolean;
  shouldApplyLocal: boolean;
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableJson).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(obj[k])}`).join(",")}}`;
}

function equalValues(a: unknown, b: unknown): boolean {
  return stableJson(a) === stableJson(b);
}

function parseMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function mergeDateMap<T>(
  baseMap: Record<string, T> | null,
  localMap: Record<string, T>,
  remoteMap: Record<string, T>,
  preferLocalOnConflict: boolean
): { map: Record<string, T>; conflicts: number } {
  const keys = new Set<string>([
    ...Object.keys(baseMap ?? {}),
    ...Object.keys(localMap),
    ...Object.keys(remoteMap),
  ]);
  const out: Record<string, T> = {};
  let conflicts = 0;

  for (const key of keys) {
    const hasBase = baseMap !== null && Object.prototype.hasOwnProperty.call(baseMap, key);
    const hasLocal = Object.prototype.hasOwnProperty.call(localMap, key);
    const hasRemote = Object.prototype.hasOwnProperty.call(remoteMap, key);

    if (hasLocal && hasRemote) {
      if (equalValues(localMap[key], remoteMap[key])) {
        out[key] = localMap[key];
      } else if (hasBase && equalValues(localMap[key], baseMap![key])) {
        out[key] = remoteMap[key];
      } else if (hasBase && equalValues(remoteMap[key], baseMap![key])) {
        out[key] = localMap[key];
      } else {
        conflicts += 1;
        out[key] = preferLocalOnConflict ? localMap[key] : remoteMap[key];
      }
      continue;
    }

    if (hasLocal && !hasRemote) {
      if (hasBase && equalValues(localMap[key], baseMap![key])) {
        // Deleted remotely, unchanged locally -> honor deletion.
        continue;
      }
      // Newly added or edited locally offline -> keep local.
      if (hasBase) conflicts += 1;
      out[key] = localMap[key];
      continue;
    }

    if (!hasLocal && hasRemote) {
      if (hasBase && equalValues(remoteMap[key], baseMap![key])) {
        // Deleted locally, unchanged remotely -> honor deletion.
        continue;
      }
      // Newly added or edited remotely -> take remote.
      if (hasBase) conflicts += 1;
      out[key] = remoteMap[key];
    }
  }

  return { map: out, conflicts };
}

function mergeById<T extends { id: string }>(
  baseList: ReadonlyArray<T> | null,
  localList: ReadonlyArray<T>,
  remoteList: ReadonlyArray<T>,
  preferLocalOnConflict: boolean
): { list: T[]; conflicts: number } {
  const baseMap = baseList ? new Map(baseList.map((item) => [item.id, item])) : null;
  const localMap = new Map(localList.map((item) => [item.id, item]));
  const remoteMap = new Map(remoteList.map((item) => [item.id, item]));
  const orderedIds: string[] = [];
  const seen = new Set<string>();

  for (const item of localList) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      orderedIds.push(item.id);
    }
  }
  for (const item of remoteList) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      orderedIds.push(item.id);
    }
  }

  const out: T[] = [];
  let conflicts = 0;

  for (const id of orderedIds) {
    const baseItem = baseMap?.get(id);
    const localItem = localMap.get(id);
    const remoteItem = remoteMap.get(id);

    if (localItem && remoteItem) {
      if (equalValues(localItem, remoteItem)) {
        out.push(localItem);
      } else if (baseItem && equalValues(localItem, baseItem)) {
        out.push(remoteItem);
      } else if (baseItem && equalValues(remoteItem, baseItem)) {
        out.push(localItem);
      } else {
        conflicts += 1;
        out.push(preferLocalOnConflict ? localItem : remoteItem);
      }
    } else if (localItem && !remoteItem) {
      if (baseItem && equalValues(localItem, baseItem)) {
        continue;
      }
      if (baseItem) conflicts += 1;
      out.push(localItem);
    } else if (!localItem && remoteItem) {
      if (baseItem && equalValues(remoteItem, baseItem)) {
        continue;
      }
      if (baseItem) conflicts += 1;
      out.push(remoteItem);
    }
  }

  return { list: out, conflicts };
}

interface DatedRecord {
  id: string;
  createdAt?: string;
}

function flattenDated<T extends DatedRecord>(
  map: Record<string, T[]> | null
): Array<{ date: string; item: T }> | null {
  if (map === null) return null;
  const out: Array<{ date: string; item: T }> = [];
  for (const [date, list] of Object.entries(map)) {
    for (const item of list) {
      out.push({ date, item });
    }
  }
  return out;
}

function mergeDatedRecordMaps<T extends DatedRecord>(
  baseMap: Record<string, T[]> | null,
  localMap: Record<string, T[]>,
  remoteMap: Record<string, T[]>,
  preferLocalOnConflict: boolean
): { map: Record<string, T[]>; conflicts: number } {
  const bFlat = flattenDated(baseMap);
  const lFlat = flattenDated(localMap) ?? [];
  const rFlat = flattenDated(remoteMap) ?? [];

  const bById = bFlat ? new Map(bFlat.map((x) => [x.item.id, x])) : null;
  const lById = new Map(lFlat.map((x) => [x.item.id, x]));
  const rById = new Map(rFlat.map((x) => [x.item.id, x]));

  const ids: string[] = [];
  const seen = new Set<string>();
  for (const x of [...lFlat, ...rFlat]) {
    if (!seen.has(x.item.id)) {
      seen.add(x.item.id);
      ids.push(x.item.id);
    }
  }

  const out: Record<string, T[]> = {};
  let conflicts = 0;

  for (const id of ids) {
    const b = bById?.get(id);
    const l = lById.get(id);
    const r = rById.get(id);
    let chosen: { date: string; item: T } | null = null;

    if (l && r) {
      if (equalValues(l, r)) {
        chosen = l;
      } else if (b && equalValues(l, b)) {
        chosen = r;
      } else if (b && equalValues(r, b)) {
        chosen = l;
      } else {
        conflicts += 1;
        chosen = preferLocalOnConflict ? l : r;
      }
    } else if (l && !r) {
      if (b && equalValues(l, b)) {
        chosen = null;
      } else {
        if (b) conflicts += 1;
        chosen = l;
      }
    } else if (!l && r) {
      if (b && equalValues(r, b)) {
        chosen = null;
      } else {
        if (b) conflicts += 1;
        chosen = r;
      }
    }

    if (chosen) {
      (out[chosen.date] ??= []).push(chosen.item);
    }
  }

  for (const list of Object.values(out)) {
    list.sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  }

  return { map: out, conflicts };
}

function mergeScalar<T>(
  hasBase: boolean,
  baseVal: T | undefined,
  localVal: T,
  remoteVal: T,
  preferLocalOnConflict: boolean
): { value: T; conflict: boolean } {
  if (equalValues(localVal, remoteVal)) {
    return { value: localVal, conflict: false };
  }
  if (hasBase && equalValues(localVal, baseVal)) {
    return { value: remoteVal, conflict: false };
  }
  if (hasBase && equalValues(remoteVal, baseVal)) {
    return { value: localVal, conflict: false };
  }
  return {
    value: preferLocalOnConflict ? localVal : remoteVal,
    conflict: hasBase,
  };
}

/**
 * Deterministic 3-way conflict-aware merge between base (last synced snapshot),
 * current local state, and latest remote Supabase state.
 */
export function mergeTrackerStates(options: {
  base: TrackerState | null;
  local: TrackerState;
  remote: TrackerState;
  localLanguage: LanguageCode;
  remoteLanguage: LanguageCode | null;
  lastLocalEditAt: string | null;
  lastRemoteUpdatedAt: string | null;
  localDirty: boolean;
}): MergeResult {
  const {
    base,
    local,
    remote,
    localLanguage,
    remoteLanguage,
    lastLocalEditAt,
    lastRemoteUpdatedAt,
    localDirty,
  } = options;

  const localMs = parseMs(lastLocalEditAt);
  const remoteMs = parseMs(lastRemoteUpdatedAt);
  // If local has unsynced edits and timestamps tie or remote timestamp is missing, preserve local.
  const preferLocal =
    localMs > remoteMs || (localDirty && localMs >= remoteMs);

  let conflictCount = 0;
  const hasBase = base !== null;

  const goal = mergeScalar(hasBase, base?.goal, local.goal, remote.goal, preferLocal);
  const plannedGoalType = mergeScalar(
    hasBase,
    base?.plannedGoalType,
    local.plannedGoalType,
    remote.plannedGoalType,
    preferLocal
  );
  const profile = mergeScalar(hasBase, base?.profile, local.profile, remote.profile, preferLocal);
  const targetWeightKg = mergeScalar(
    hasBase,
    base?.targetWeightKg,
    local.targetWeightKg,
    remote.targetWeightKg,
    preferLocal
  );
  const eatBackExerciseCalories = mergeScalar(
    hasBase,
    base?.eatBackExerciseCalories,
    local.eatBackExerciseCalories,
    remote.eatBackExerciseCalories,
    preferLocal
  );
  const waterGoalMl = mergeScalar(
    hasBase,
    base?.waterGoalMl,
    local.waterGoalMl,
    remote.waterGoalMl,
    preferLocal
  );
  const fastingState = mergeScalar(
    hasBase,
    base?.fastingState,
    local.fastingState,
    remote.fastingState,
    preferLocal
  );
  const unitSystem = mergeScalar(
    hasBase,
    base?.unitSystem,
    local.unitSystem,
    remote.unitSystem,
    preferLocal
  );
  const themeMode = mergeScalar(
    hasBase,
    base?.themeMode,
    local.themeMode,
    remote.themeMode,
    preferLocal
  );
  const lastAdaptiveCheckInDate = mergeScalar(
    hasBase,
    base?.lastAdaptiveCheckInDate,
    local.lastAdaptiveCheckInDate,
    remote.lastAdaptiveCheckInDate,
    preferLocal
  );

  for (const s of [
    goal,
    plannedGoalType,
    profile,
    targetWeightKg,
    eatBackExerciseCalories,
    waterGoalMl,
    fastingState,
    unitSystem,
    themeMode,
    lastAdaptiveCheckInDate,
  ]) {
    if (s.conflict) conflictCount += 1;
  }

  const goalByDate = mergeDateMap(base?.goalByDate ?? null, local.goalByDate, remote.goalByDate, preferLocal);
  const weightsByDate = mergeDateMap(
    base?.weightsByDate ?? null,
    local.weightsByDate,
    remote.weightsByDate,
    preferLocal
  );
  const waterMlByDate = mergeDateMap(
    base?.waterMlByDate ?? null,
    local.waterMlByDate,
    remote.waterMlByDate,
    preferLocal
  );
  const measurementsByDate = mergeDateMap(
    base?.measurementsByDate ?? null,
    local.measurementsByDate,
    remote.measurementsByDate,
    preferLocal
  );
  const dayModeByDate = mergeDateMap(
    base?.dayModeByDate ?? null,
    local.dayModeByDate,
    remote.dayModeByDate,
    preferLocal
  );

  const entriesByDate = mergeDatedRecordMaps(
    base?.entriesByDate ?? null,
    local.entriesByDate,
    remote.entriesByDate,
    preferLocal
  );
  const exerciseByDate = mergeDatedRecordMaps(
    base?.exerciseByDate ?? null,
    local.exerciseByDate,
    remote.exerciseByDate,
    preferLocal
  );

  const favoriteFoods = mergeById(
    base?.favoriteFoods ?? null,
    local.favoriteFoods,
    remote.favoriteFoods,
    preferLocal
  );
  const savedMeals = mergeById(
    base?.savedMeals ?? null,
    local.savedMeals,
    remote.savedMeals,
    preferLocal
  );
  const customFoods = mergeById(
    base?.customFoods ?? null,
    local.customFoods,
    remote.customFoods,
    preferLocal
  );

  conflictCount +=
    goalByDate.conflicts +
    weightsByDate.conflicts +
    waterMlByDate.conflicts +
    measurementsByDate.conflicts +
    dayModeByDate.conflicts +
    entriesByDate.conflicts +
    exerciseByDate.conflicts +
    favoriteFoods.conflicts +
    savedMeals.conflicts +
    customFoods.conflicts;

  const merged: TrackerState = {
    goal: goal.value,
    entriesByDate: entriesByDate.map,
    goalByDate: goalByDate.map,
    weightsByDate: weightsByDate.map,
    targetWeightKg: targetWeightKg.value,
    exerciseByDate: exerciseByDate.map,
    eatBackExerciseCalories: eatBackExerciseCalories.value,
    savedMeals: savedMeals.list,
    customFoods: customFoods.list,
    measurementsByDate: measurementsByDate.map,
    dayModeByDate: dayModeByDate.map,
    waterMlByDate: waterMlByDate.map,
    waterGoalMl: waterGoalMl.value,
    fastingState: fastingState.value,
    favoriteFoods: favoriteFoods.list,
    profile: profile.value,
    plannedGoalType: plannedGoalType.value,
    unitSystem: unitSystem.value,
    themeMode: themeMode.value,
    lastAdaptiveCheckInDate: lastAdaptiveCheckInDate.value,
    hasCompletedOnboarding: true,
    isSampleData: false,
    clearedByUser: true,
  };

  const mergedLanguage =
    remoteLanguage && !localDirty ? remoteLanguage : localLanguage ?? remoteLanguage;

  const shouldApplyLocal = !equalValues(normalizeForCompare(merged), normalizeForCompare(local));
  const shouldPush =
    localDirty ||
    !equalValues(normalizeForCompare(merged), normalizeForCompare(remote)) ||
    (remoteLanguage !== null && mergedLanguage !== remoteLanguage);

  return {
    merged,
    mergedLanguage,
    conflictCount,
    shouldPush,
    shouldApplyLocal,
  };
}

function normalizeForCompare(
  state: TrackerState
): Omit<TrackerState, "isSampleData" | "clearedByUser" | "hasCompletedOnboarding"> {
  return {
    goal: state.goal,
    entriesByDate: state.entriesByDate,
    goalByDate: state.goalByDate,
    weightsByDate: state.weightsByDate,
    targetWeightKg: state.targetWeightKg,
    exerciseByDate: state.exerciseByDate,
    eatBackExerciseCalories: state.eatBackExerciseCalories,
    savedMeals: state.savedMeals,
    customFoods: state.customFoods,
    measurementsByDate: state.measurementsByDate,
    dayModeByDate: state.dayModeByDate,
    waterMlByDate: state.waterMlByDate,
    waterGoalMl: state.waterGoalMl,
    fastingState: state.fastingState,
    favoriteFoods: state.favoriteFoods,
    profile: state.profile,
    plannedGoalType: state.plannedGoalType,
    unitSystem: state.unitSystem,
    themeMode: state.themeMode,
    lastAdaptiveCheckInDate: state.lastAdaptiveCheckInDate,
  };
}

export function markSyncDirty(prev: SyncMeta, nowIso = new Date().toISOString()): SyncMeta {
  return {
    ...prev,
    localRevision: prev.localRevision + 1,
    lastLocalEditAt: nowIso,
    dirty: true,
  };
}

export function markSyncSucceeded(
  prev: SyncMeta,
  syncedRevision: number,
  syncedSnapshot: TrackerState,
  nowIso = new Date().toISOString()
): SyncMeta {
  const stillDirty = prev.localRevision > syncedRevision;
  return {
    ...prev,
    lastSyncedRevision: Math.max(prev.lastSyncedRevision, syncedRevision),
    lastSyncedAt: nowIso,
    dirty: stillDirty,
    baseSnapshotJson: JSON.stringify(syncedSnapshot),
  };
}

export function shouldAutoPullOnResume(
  lastSyncedAt: string | null,
  nowMs = Date.now(),
  cooldownMs = AUTO_PULL_RESUME_COOLDOWN_MS
): boolean {
  const prevMs = parseMs(lastSyncedAt);
  if (prevMs === 0) return true;
  return nowMs - prevMs >= cooldownMs;
}
