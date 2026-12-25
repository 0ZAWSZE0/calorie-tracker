import type { FastingProtocol, FastingSession, FastingState } from "../types/tracker";

export const FASTING_PROTOCOLS: readonly FastingProtocol[] = ["14:10", "16:8", "18:6", "20:4"];
export const MAX_FASTING_HISTORY = 30;
const MAX_FAST_BACKDATE_MS = 72 * 3600 * 1000;
const MIN_SESSION_RECORD_MIN = 5;

const PROTOCOL_HOURS: Record<FastingProtocol, number> = {
  "14:10": 14,
  "16:8": 16,
  "18:6": 18,
  "20:4": 20,
};

export interface FastingProgress {
  isActive: boolean;
  protocol: FastingProtocol;
  targetHours: number;
  elapsedMs: number;
  remainingMs: number;
  percentRaw: number;
  percentBar: number;
  reached: boolean;
  endsAtISO: string | null;
}

export function createDefaultFastingState(): FastingState {
  return {
    protocol: "16:8",
    startedAt: null,
    completedCount: 0,
  };
}

export function getProtocolHours(protocol: FastingProtocol): number {
  return PROTOCOL_HOURS[protocol] ?? 16;
}

export function sanitizeFastingState(raw: unknown): FastingState {
  if (!raw || typeof raw !== "object") {
    return createDefaultFastingState();
  }
  const candidate = raw as Partial<FastingState>;
  const protocol =
    candidate.protocol && FASTING_PROTOCOLS.includes(candidate.protocol)
      ? candidate.protocol
      : "16:8";
  const startedAt =
    typeof candidate.startedAt === "string" && Number.isFinite(Date.parse(candidate.startedAt))
      ? candidate.startedAt
      : null;
  const completedCount =
    typeof candidate.completedCount === "number" &&
    Number.isFinite(candidate.completedCount) &&
    candidate.completedCount >= 0
      ? Math.floor(candidate.completedCount)
      : 0;

  const history: FastingSession[] = [];
  if (Array.isArray(candidate.history)) {
    const seen = new Set<string>();
    for (const item of candidate.history) {
      if (!item || typeof item !== "object") continue;
      const s = item as Partial<FastingSession>;
      const id = typeof s.id === "string" && s.id.trim() ? s.id.trim() : "";
      const sProto =
        s.protocol && FASTING_PROTOCOLS.includes(s.protocol) ? s.protocol : null;
      const sStart =
        typeof s.startedAt === "string" && Number.isFinite(Date.parse(s.startedAt))
          ? s.startedAt
          : null;
      const sEnd =
        typeof s.endedAt === "string" && Number.isFinite(Date.parse(s.endedAt))
          ? s.endedAt
          : null;
      const durationMin =
        typeof s.durationMin === "number" && Number.isFinite(s.durationMin) && s.durationMin >= 1
          ? Math.round(s.durationMin)
          : 0;
      if (!id || !sProto || !sStart || !sEnd || durationMin < 1 || seen.has(id)) continue;
      seen.add(id);
      history.push({
        id,
        protocol: sProto,
        startedAt: sStart,
        endedAt: sEnd,
        durationMin,
        reached: Boolean(s.reached),
      });
      if (history.length >= MAX_FASTING_HISTORY) break;
    }
  }

  return history.length > 0
    ? { protocol, startedAt, completedCount, history }
    : { protocol, startedAt, completedCount };
}

/** Shifts active fast start time by `deltaMinutes`, clamped to [now - 72h, now]. */
export function adjustFastingStartTime(
  state: FastingState,
  deltaMinutes: number,
  nowMs = Date.now()
): FastingState {
  if (!state.startedAt || !Number.isFinite(deltaMinutes)) return state;
  const currentStartMs = Date.parse(state.startedAt);
  if (!Number.isFinite(currentStartMs)) return state;
  const minStart = nowMs - MAX_FAST_BACKDATE_MS;
  const nextStartMs = Math.max(minStart, Math.min(nowMs, currentStartMs + deltaMinutes * 60000));
  return {
    ...state,
    startedAt: new Date(nextStartMs).toISOString(),
  };
}

/** Ends the active fast, increments completedCount if target reached, and records history (>= 5 min). */
export function completeFastingSession(
  state: FastingState,
  nowMs = Date.now(),
  createId: () => string = () => `fast-${nowMs}`
): FastingState {
  const progress = calculateFastingProgress(state, nowMs);
  const existingHistory = Array.isArray(state.history) ? state.history : [];
  if (!progress.isActive || !state.startedAt) {
    return { ...state, startedAt: null };
  }
  const durationMin = Math.floor(progress.elapsedMs / 60000);
  const nextHistory =
    durationMin >= MIN_SESSION_RECORD_MIN
      ? [
          {
            id: createId(),
            protocol: state.protocol,
            startedAt: state.startedAt,
            endedAt: new Date(nowMs).toISOString(),
            durationMin,
            reached: progress.reached,
          },
          ...existingHistory,
        ].slice(0, MAX_FASTING_HISTORY)
      : existingHistory;

  return {
    ...state,
    startedAt: null,
    completedCount: progress.reached ? state.completedCount + 1 : state.completedCount,
    ...(nextHistory.length > 0 ? { history: nextHistory } : {}),
  };
}

/** Discards an active fast without incrementing completedCount or recording history. */
export function discardActiveFast(state: FastingState): FastingState {
  return {
    ...state,
    startedAt: null,
  };
}

/** Computes elapsed time, remaining time, percentage progress, and target end timestamp. */
export function calculateFastingProgress(
  state: FastingState,
  nowMs = Date.now()
): FastingProgress {
  const targetHours = getProtocolHours(state.protocol);
  const targetMs = targetHours * 3600 * 1000;

  if (!state.startedAt) {
    return {
      isActive: false,
      protocol: state.protocol,
      targetHours,
      elapsedMs: 0,
      remainingMs: targetMs,
      percentRaw: 0,
      percentBar: 0,
      reached: false,
      endsAtISO: null,
    };
  }

  const startMs = Date.parse(state.startedAt);
  if (!Number.isFinite(startMs)) {
    return {
      isActive: false,
      protocol: state.protocol,
      targetHours,
      elapsedMs: 0,
      remainingMs: targetMs,
      percentRaw: 0,
      percentBar: 0,
      reached: false,
      endsAtISO: null,
    };
  }

  const elapsedMs = Math.max(0, nowMs - startMs);
  const remainingMs = Math.max(0, targetMs - elapsedMs);
  const percentRaw = Math.round((elapsedMs / targetMs) * 100);
  const percentBar = Math.min(100, percentRaw);
  const endsAtISO = new Date(startMs + targetMs).toISOString();

  return {
    isActive: true,
    protocol: state.protocol,
    targetHours,
    elapsedMs,
    remainingMs,
    percentRaw,
    percentBar,
    reached: elapsedMs >= targetMs,
    endsAtISO,
  };
}

/** Formats milliseconds into compact `Hh Mm` duration text. */
export function formatDurationHM(durationMs: number): string {
  const totalMinutes = Math.max(0, Math.floor(durationMs / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}
