import type { FastingProtocol, FastingState } from "../types/tracker";

export const FASTING_PROTOCOLS: readonly FastingProtocol[] = ["14:10", "16:8", "18:6", "20:4"];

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

  return { protocol, startedAt, completedCount };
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
