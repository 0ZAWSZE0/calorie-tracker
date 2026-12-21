import type { Session } from "@supabase/supabase-js";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, Platform } from "react-native";
import { fetchCloudState, pushCloudState } from "../lib/cloudSync";
import {
  createDefaultSyncMeta,
  STORAGE_ENGINE,
  type StorageEngine,
  type SyncMeta,
} from "../lib/localStore";
import { loadSyncMeta, sanitizeTrackerState, saveSyncMeta } from "../lib/storage";
import {
  AUTO_SYNC_DEBOUNCE_MS,
  markSyncDirty,
  markSyncSucceeded,
  mergeTrackerStates,
  shouldAutoPullOnResume,
} from "../lib/syncEngine";
import {
  isSupabaseConfigured,
  registerSupabaseAppStateListener,
  supabase,
} from "../lib/supabase";
import type { TrackerState } from "../types/tracker";
import { useTracker } from "./TrackerContext";

export type SyncStatus = "offline" | "idle" | "syncing" | "synced" | "error";

interface SyncContextValue {
  isConfigured: boolean;
  storageEngine: StorageEngine;
  session: Session | null;
  status: SyncStatus;
  pendingChanges: boolean;
  lastSyncedAt: string | null;
  lastConflictCount: number;
  lastError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signOut: () => Promise<{ error: string | null }>;
  syncNow: () => Promise<{
    ok: boolean;
    emptyRemote?: boolean;
    conflictCount: number;
    state?: TrackerState;
    error?: string;
  }>;
  forcePull: () => Promise<{
    ok: boolean;
    emptyRemote?: boolean;
    state?: TrackerState;
    error?: string;
  }>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

function parseBaseSnapshot(rawJson: string | null): TrackerState | null {
  if (!rawJson) return null;
  try {
    return sanitizeTrackerState(JSON.parse(rawJson));
  } catch {
    return null;
  }
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const {
    isReady,
    state,
    language,
    dataRevision,
    lastLocalEditAt,
    applySyncedState,
  } = useTracker();

  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<SyncStatus>(
    isSupabaseConfigured ? "idle" : "offline"
  );
  const [pendingChanges, setPendingChanges] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastConflictCount, setLastConflictCount] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const [metaLoaded, setMetaLoaded] = useState(false);

  const stateRef = useRef(state);
  const langRef = useRef(language);
  const sessionRef = useRef<Session | null>(session);
  const syncMetaRef = useRef<SyncMeta>(createDefaultSyncMeta());
  const isSyncingRef = useRef(false);
  const rerunQueuedRef = useRef(false);
  const lastSeenRevisionRef = useRef(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  stateRef.current = state;
  langRef.current = language;
  sessionRef.current = session;

  const updateMeta = useCallback((nextMeta: SyncMeta) => {
    syncMetaRef.current = nextMeta;
    setPendingChanges(nextMeta.dirty);
    setLastSyncedAt(nextMeta.lastSyncedAt);
    void saveSyncMeta(nextMeta);
  }, []);

  // Load persisted sync metadata once on startup.
  useEffect(() => {
    let active = true;
    void loadSyncMeta().then((loaded) => {
      if (!active) return;
      syncMetaRef.current = loaded;
      setPendingChanges(loaded.dirty);
      setLastSyncedAt(loaded.lastSyncedAt);
      setMetaLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Track Supabase auth session & token refresh lifecycle.
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const cleanupAppState = registerSupabaseAppStateListener();

    let active = true;
    void client.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      active = false;
      cleanupAppState();
      subscription.unsubscribe();
    };
  }, []);

  const runConflictAwareSync = useCallback(
    async (options: { manual: boolean }): Promise<{
      ok: boolean;
      emptyRemote?: boolean;
      conflictCount: number;
      state?: TrackerState;
      error?: string;
    }> => {
      const client = supabase;
      const userId = sessionRef.current?.user?.id;
      if (!isSupabaseConfigured || !client || !userId) {
        setStatus("offline");
        return { ok: false, conflictCount: 0, error: "offline" };
      }

      if (isSyncingRef.current) {
        rerunQueuedRef.current = true;
        return { ok: true, conflictCount: 0, state: stateRef.current };
      }

      isSyncingRef.current = true;
      setStatus("syncing");
      setLastError(null);

      try {
        const snapshotRevision = syncMetaRef.current.localRevision;
        const currentLocal = stateRef.current;
        const currentLang = langRef.current;
        const meta = syncMetaRef.current;
        const remote = await fetchCloudState(client, userId);

        // Fresh device with untouched demo data: never pollute remote cloud with demo rows automatically.
        if (!options.manual && currentLocal.isSampleData && !meta.dirty) {
          if (remote.hasCloudData) {
            applySyncedState(remote.state, remote.language);
            const nowIso = new Date().toISOString();
            updateMeta(markSyncSucceeded(syncMetaRef.current, snapshotRevision, remote.state, nowIso));
            setLastConflictCount(0);
            setStatus("synced");
            return { ok: true, conflictCount: 0, state: remote.state };
          }
          setStatus("idle");
          return { ok: true, emptyRemote: true, conflictCount: 0, state: currentLocal };
        }

        if (!remote.hasCloudData) {
          const uploadState: TrackerState = {
            ...currentLocal,
            isSampleData: false,
            clearedByUser: true,
          };
          await pushCloudState(client, userId, uploadState, currentLang);
          if (currentLocal.isSampleData) {
            applySyncedState(uploadState, currentLang);
          }
          const nowIso = new Date().toISOString();
          updateMeta(markSyncSucceeded(syncMetaRef.current, snapshotRevision, uploadState, nowIso));
          setLastConflictCount(0);
          setStatus("synced");
          return { ok: true, emptyRemote: true, conflictCount: 0, state: uploadState };
        }

        const mergeResult = mergeTrackerStates({
          base: parseBaseSnapshot(meta.baseSnapshotJson),
          local: currentLocal,
          remote: remote.state,
          localLanguage: currentLang,
          remoteLanguage: remote.language,
          lastLocalEditAt: meta.lastLocalEditAt,
          lastRemoteUpdatedAt: remote.lastRemoteUpdatedAt,
          localDirty: meta.dirty,
        });

        if (mergeResult.shouldApplyLocal) {
          applySyncedState(mergeResult.merged, mergeResult.mergedLanguage);
        }

        if (mergeResult.shouldPush || options.manual) {
          await pushCloudState(
            client,
            userId,
            mergeResult.merged,
            mergeResult.mergedLanguage ?? currentLang
          );
        }

        const nowIso = new Date().toISOString();
        updateMeta(
          markSyncSucceeded(syncMetaRef.current, snapshotRevision, mergeResult.merged, nowIso)
        );
        setLastConflictCount(mergeResult.conflictCount);
        setStatus("synced");
        return {
          ok: true,
          conflictCount: mergeResult.conflictCount,
          state: mergeResult.merged,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setLastError(message);
        setStatus("error");
        return { ok: false, conflictCount: 0, error: message };
      } finally {
        isSyncingRef.current = false;
        if (rerunQueuedRef.current) {
          rerunQueuedRef.current = false;
          if (sessionRef.current?.user?.id) {
            void runConflictAwareSync({ manual: false });
          }
        }
      }
    },
    [applySyncedState, updateMeta]
  );

  // Persist dirty marker on every local mutation and debounce background sync.
  useEffect(() => {
    if (!isReady || !metaLoaded) return;
    if (dataRevision <= lastSeenRevisionRef.current) return;
    lastSeenRevisionRef.current = dataRevision;

    updateMeta(markSyncDirty(syncMetaRef.current, lastLocalEditAt ?? new Date().toISOString()));

    if (!isSupabaseConfigured || !session?.user?.id) {
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void runConflictAwareSync({ manual: false });
    }, AUTO_SYNC_DEBOUNCE_MS);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [dataRevision, isReady, metaLoaded, lastLocalEditAt, session, updateMeta, runConflictAwareSync]);

  // Trigger initial background sync on startup / sign-in.
  useEffect(() => {
    if (!isReady || !metaLoaded) return;
    if (!isSupabaseConfigured || !session?.user?.id) {
      setStatus("offline");
      return;
    }
    void runConflictAwareSync({ manual: false });
  }, [isReady, metaLoaded, session?.user?.id, runConflictAwareSync]);

  // Retry dirty edits or refresh remote changes on foreground resume / Web reconnect.
  useEffect(() => {
    if (!isReady || !metaLoaded || !isSupabaseConfigured || !session?.user?.id) return;

    const triggerIfNeeded = () => {
      if (syncMetaRef.current.dirty || shouldAutoPullOnResume(syncMetaRef.current.lastSyncedAt)) {
        void runConflictAwareSync({ manual: false });
      }
    };

    if (Platform.OS === "web") {
      if (typeof window === "undefined") return;
      window.addEventListener("online", triggerIfNeeded);
      return () => window.removeEventListener("online", triggerIfNeeded);
    }

    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") triggerIfNeeded();
    });
    return () => sub.remove();
  }, [isReady, metaLoaded, session?.user?.id, runConflictAwareSync]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: "Supabase not configured" };
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return { error: error ? error.message : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: "Supabase not configured", needsEmailConfirmation: false };
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    return {
      error: error ? error.message : null,
      needsEmailConfirmation: !error && !data.session,
    };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return { error: null };
    const { error } = await supabase.auth.signOut();
    if (!error) {
      setLastError(null);
      setLastConflictCount(0);
      setStatus("offline");
    }
    return { error: error ? error.message : null };
  }, []);

  const syncNow = useCallback(() => runConflictAwareSync({ manual: true }), [runConflictAwareSync]);

  const forcePull = useCallback(async () => {
    const client = supabase;
    const userId = sessionRef.current?.user?.id;
    if (!isSupabaseConfigured || !client || !userId) {
      return { ok: false, error: "offline" };
    }

    isSyncingRef.current = true;
    setStatus("syncing");
    setLastError(null);
    try {
      const snapshotRevision = syncMetaRef.current.localRevision;
      const remote = await fetchCloudState(client, userId);
      if (!remote.hasCloudData) {
        setStatus("idle");
        return { ok: true, emptyRemote: true };
      }
      applySyncedState(remote.state, remote.language);
      const nowIso = new Date().toISOString();
      updateMeta(markSyncSucceeded(syncMetaRef.current, snapshotRevision, remote.state, nowIso));
      setLastConflictCount(0);
      setStatus("synced");
      return { ok: true, state: remote.state };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setLastError(message);
      setStatus("error");
      return { ok: false, error: message };
    } finally {
      isSyncingRef.current = false;
    }
  }, [applySyncedState, updateMeta]);

  const value = useMemo<SyncContextValue>(
    () => ({
      isConfigured: isSupabaseConfigured,
      storageEngine: STORAGE_ENGINE,
      session,
      status,
      pendingChanges,
      lastSyncedAt,
      lastConflictCount,
      lastError,
      signIn,
      signUp,
      signOut,
      syncNow,
      forcePull,
    }),
    [
      session,
      status,
      pendingChanges,
      lastSyncedAt,
      lastConflictCount,
      lastError,
      signIn,
      signUp,
      signOut,
      syncNow,
      forcePull,
    ]
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    throw new Error("useSync must be used within SyncProvider");
  }
  return ctx;
}
