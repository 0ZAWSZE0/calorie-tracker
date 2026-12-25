import type { FitnessGoal, WeightEntry, WeightRangeKey } from "../types/tracker";
import { isValidISODate, parseUtcDayNumber, shiftISODate } from "./date";
import type { TranslationKey } from "./i18n";
import { GOAL_PLANS } from "./planner";

export const WEIGHT_LIMITS = { min: 30, max: 250 } as const;
const KCAL_PER_KG = 7700;

const RANGE_DAYS: Record<WeightRangeKey, number | null> = {
  "7d": 7,
  "30d": 30,
  all: null,
};

export interface WeightSummary {
  count: number;
  latest: number | null;
  average: number | null;
  change: number | null;
  min: number | null;
  max: number | null;
}

export interface ChartPoint {
  date: string;
  weight: number;
  x: number;
  y: number;
}

export interface ChartGeometry {
  width: number;
  height: number;
  pad: { top: number; right: number; bottom: number; left: number };
  bottomY: number;
  yTicks: Array<{ value: number; y: number }>;
  xLabels: Array<{ x: number; text: string }>;
  points: ChartPoint[];
  linePath: string;
  areaPath: string;
  trendLinePath: string;
  targetY: number | null;
}

export interface ChartGeometryOptions {
  movingAverage?: WeightEntry[];
  targetWeightKg?: number | null;
  maxTargetSpread?: number;
}

export type GoalProjectionStatus =
  | "unset"
  | "reached"
  | "onTrack"
  | "wrongDirection"
  | "maintain";

export interface GoalProjection {
  status: GoalProjectionStatus;
  remainingKg: number | null;
  estimatedDays: number | null;
  projectedDate: string | null;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function validateWeightEntry(dateStr: string, weightValue: number): TranslationKey | "" {
  if (!isValidISODate(dateStr)) {
    return "errorWeightDateInvalid";
  }
  if (
    typeof weightValue !== "number" ||
    !Number.isFinite(weightValue) ||
    weightValue < WEIGHT_LIMITS.min ||
    weightValue > WEIGHT_LIMITS.max
  ) {
    return "errorWeightRange";
  }
  return "";
}

export function sanitizeWeightsMap(rawMap: unknown): Record<string, number> {
  if (!rawMap || typeof rawMap !== "object") return {};
  const clean: Record<string, number> = {};
  for (const [dateKey, rawVal] of Object.entries(rawMap)) {
    const weight = typeof rawVal === "number" ? round1(rawVal) : Number.NaN;
    if (validateWeightEntry(dateKey, weight) === "") {
      clean[dateKey] = weight;
    }
  }
  return clean;
}

export function getSortedWeightEntries(weightsByDate: Record<string, number>): WeightEntry[] {
  return Object.entries(sanitizeWeightsMap(weightsByDate))
    .sort(([dateA], [dateB]) => (dateA < dateB ? -1 : dateA > dateB ? 1 : 0))
    .map(([date, weight]) => ({ date, weight }));
}

/** Returns the latest weigh-in on or before `upToDate` (or latest overall if none match). */
export function getLatestWeightKg(
  weightsByDate: Record<string, number>,
  upToDate?: string
): WeightEntry | null {
  const sorted = getSortedWeightEntries(weightsByDate);
  if (sorted.length === 0) return null;
  if (upToDate && isValidISODate(upToDate)) {
    for (let i = sorted.length - 1; i >= 0; i -= 1) {
      if (sorted[i].date <= upToDate) {
        return sorted[i];
      }
    }
  }
  return sorted[sorted.length - 1];
}

/** Computes observed daily weight change (kg/day) from trailing 21-day EMA trend series. */
export function computeObservedDailyWeightRate(
  sortedEntries: WeightEntry[],
  minSpanDays = 7
): number | null {
  if (sortedEntries.length < 2) return null;
  const trendSeries = computeTrendWeight(sortedEntries);
  if (trendSeries.length < 2) return null;
  const latestDate = trendSeries[trendSeries.length - 1].date;
  const cutoffDay = parseUtcDayNumber(latestDate) - 20;
  const window = trendSeries.filter((e) => parseUtcDayNumber(e.date) >= cutoffDay);
  if (window.length < 2) return null;
  const first = window[0];
  const last = window[window.length - 1];
  const spanDays = parseUtcDayNumber(last.date) - parseUtcDayNumber(first.date);
  if (spanDays < minSpanDays) return null;
  return (last.weight - first.weight) / spanDays;
}

export function filterWeightEntriesByRange(
  sortedEntries: WeightEntry[],
  rangeKey: WeightRangeKey,
  anchorDate: string
): WeightEntry[] {
  const windowDays = RANGE_DAYS[rangeKey];
  if (!windowDays || sortedEntries.length === 0) {
    return sortedEntries.slice();
  }

  const latestEntryDate = sortedEntries[sortedEntries.length - 1].date;
  const referenceDate =
    isValidISODate(anchorDate) && anchorDate > latestEntryDate ? anchorDate : latestEntryDate;
  const cutoffDay = parseUtcDayNumber(referenceDate) - (windowDays - 1);

  return sortedEntries.filter((entry) => parseUtcDayNumber(entry.date) >= cutoffDay);
}

export function summarizeWeightEntries(entries: WeightEntry[]): WeightSummary {
  if (entries.length === 0) {
    return { count: 0, latest: null, average: null, change: null, min: null, max: null };
  }

  let sum = 0;
  let min = entries[0].weight;
  let max = entries[0].weight;
  for (const entry of entries) {
    sum += entry.weight;
    if (entry.weight < min) min = entry.weight;
    if (entry.weight > max) max = entry.weight;
  }
  const first = entries[0].weight;
  const latest = entries[entries.length - 1].weight;

  return {
    count: entries.length,
    latest: round1(latest),
    average: round1(sum / entries.length),
    change: entries.length >= 2 ? round1(latest - first) : null,
    min: round1(min),
    max: round1(max),
  };
}

export function sanitizeTargetWeight(rawVal: unknown): number | null {
  if (typeof rawVal !== "number" || !Number.isFinite(rawVal)) return null;
  const rounded = round1(rawVal);
  if (rounded < WEIGHT_LIMITS.min || rounded > WEIGHT_LIMITS.max) return null;
  return rounded;
}

/**
 * Fills missing weigh-in days between recorded points using linear interpolation
 * (mirroring MacroFactor's trend continuity for skipped days).
 */
export function interpolateMissingWeights(sortedEntries: WeightEntry[]): WeightEntry[] {
  if (sortedEntries.length <= 1) {
    return sortedEntries.slice();
  }

  const result: WeightEntry[] = [];
  for (let i = 0; i < sortedEntries.length - 1; i += 1) {
    const start = sortedEntries[i];
    const end = sortedEntries[i + 1];
    result.push({ date: start.date, weight: round1(start.weight) });

    const gapDays = parseUtcDayNumber(end.date) - parseUtcDayNumber(start.date);
    if (gapDays > 1 && gapDays <= 30) {
      for (let step = 1; step < gapDays; step += 1) {
        const fraction = step / gapDays;
        const interpolated = start.weight + (end.weight - start.weight) * fraction;
        result.push({
          date: shiftISODate(start.date, step),
          weight: round1(interpolated),
        });
      }
    }
  }
  const last = sortedEntries[sortedEntries.length - 1];
  result.push({ date: last.date, weight: round1(last.weight) });
  return result;
}

/**
 * Computes an exponentially smoothed trend weight over the linearly interpolated
 * daily series so short-term water fluctuations stay filtered out.
 */
export function computeTrendWeight(
  sortedEntries: WeightEntry[],
  alpha = 0.25
): WeightEntry[] {
  const dailySeries = interpolateMissingWeights(sortedEntries);
  if (dailySeries.length === 0) return [];

  const safeAlpha = Math.max(0.05, Math.min(0.8, alpha));
  let ema = dailySeries[0].weight;
  const fullTrend: WeightEntry[] = dailySeries.map((entry, idx) => {
    if (idx === 0) {
      ema = entry.weight;
    } else {
      ema = ema + safeAlpha * (entry.weight - ema);
    }
    return { date: entry.date, weight: round1(ema) };
  });

  const recordedDates = new Set(sortedEntries.map((entry) => entry.date));
  return fullTrend.filter((entry) => recordedDates.has(entry.date));
}

/** Computes a trailing moving-average trend line (default 7-day calendar window). */
export function computeMovingAverage(
  sortedEntries: WeightEntry[],
  windowDays = 7
): WeightEntry[] {
  if (sortedEntries.length === 0) return [];
  const safeWindow = Math.max(2, Math.round(windowDays));
  const dayNumbers = sortedEntries.map((entry) => parseUtcDayNumber(entry.date));

  return sortedEntries.map((entry, idx) => {
    const cutoff = dayNumbers[idx] - (safeWindow - 1);
    let sum = 0;
    let count = 0;
    for (let j = idx; j >= 0 && dayNumbers[j] >= cutoff; j -= 1) {
      sum += sortedEntries[j].weight;
      count += 1;
    }
    return {
      date: entry.date,
      weight: round1(sum / count),
    };
  });
}

/** Projects estimated days and target date from planned daily kcal offset (~7700 kcal/kg) or observed trend rate. */
export function calculateGoalProjection(
  currentWeightKg: number | null,
  targetWeightKg: number | null,
  goalType: FitnessGoal | "",
  referenceDate: string,
  options?: { observedDailyKgChange?: number | null }
): GoalProjection {
  if (currentWeightKg === null || targetWeightKg === null) {
    return { status: "unset", remainingKg: null, estimatedDays: null, projectedDate: null };
  }

  const remainingKg = round1(targetWeightKg - currentWeightKg);
  if (Math.abs(remainingKg) < 0.1) {
    return { status: "reached", remainingKg: 0, estimatedDays: 0, projectedDate: referenceDate };
  }

  const dailyOffset = goalType ? GOAL_PLANS[goalType] : 0;
  if (dailyOffset === 0) {
    const observed = options?.observedDailyKgChange;
    if (
      typeof observed === "number" &&
      Number.isFinite(observed) &&
      Math.abs(observed) >= 0.005 &&
      ((remainingKg < 0 && observed < 0) || (remainingKg > 0 && observed > 0))
    ) {
      const estimatedDays = Math.max(1, Math.round(Math.abs(remainingKg) / Math.abs(observed)));
      const projectedDate = isValidISODate(referenceDate)
        ? shiftISODate(referenceDate, estimatedDays)
        : null;
      return {
        status: "onTrack",
        remainingKg,
        estimatedDays,
        projectedDate,
      };
    }
    return { status: "maintain", remainingKg, estimatedDays: null, projectedDate: null };
  }

  const sameDirection =
    (remainingKg < 0 && dailyOffset < 0) || (remainingKg > 0 && dailyOffset > 0);
  if (!sameDirection) {
    return { status: "wrongDirection", remainingKg, estimatedDays: null, projectedDate: null };
  }

  const estimatedDays = Math.max(
    1,
    Math.round((Math.abs(remainingKg) * KCAL_PER_KG) / Math.abs(dailyOffset))
  );
  const projectedDate = isValidISODate(referenceDate)
    ? shiftISODate(referenceDate, estimatedDays)
    : null;

  return {
    status: "onTrack",
    remainingKg,
    estimatedDays,
    projectedDate,
  };
}

export function buildChartGeometry(
  entries: WeightEntry[],
  width = 360,
  height = 200,
  options?: ChartGeometryOptions
): ChartGeometry | null {
  if (entries.length === 0) {
    return null;
  }

  const pad = { top: 20, right: 16, bottom: 32, left: 42 };
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;

  let rawMin = entries[0].weight;
  let rawMax = entries[0].weight;
  for (const entry of entries) {
    if (entry.weight < rawMin) rawMin = entry.weight;
    if (entry.weight > rawMax) rawMax = entry.weight;
  }

  const midpoint = (rawMin + rawMax) / 2;
  const targetKg = options?.targetWeightKg ?? null;
  const maxSpread = options?.maxTargetSpread ?? 10;
  const showTargetLine =
    typeof targetKg === "number" &&
    Number.isFinite(targetKg) &&
    Math.abs(targetKg - midpoint) <= maxSpread;

  if (showTargetLine && targetKg !== null) {
    if (targetKg < rawMin) rawMin = targetKg;
    if (targetKg > rawMax) rawMax = targetKg;
  }

  let paddedMin: number;
  let paddedMax: number;
  if (rawMax - rawMin < 1) {
    const center = (rawMin + rawMax) / 2;
    paddedMin = Math.max(0, center - 1.5);
    paddedMax = center + 1.5;
  } else {
    const margin = (rawMax - rawMin) * 0.15;
    paddedMin = Math.max(0, rawMin - margin);
    paddedMax = rawMax + margin;
  }

  const ySpan = paddedMax - paddedMin;
  const yTicks: Array<{ value: number; y: number }> = [];
  for (let i = 0; i <= 4; i += 1) {
    const value = round1(paddedMin + (ySpan * i) / 4);
    const y = round1(pad.top + plotHeight - ((value - paddedMin) / ySpan) * plotHeight);
    yTicks.push({ value, y });
  }

  const dayNumbers = entries.map((entry) => parseUtcDayNumber(entry.date));
  const minDay = dayNumbers[0];
  const maxDay = dayNumbers[dayNumbers.length - 1];
  const daySpan = maxDay - minDay;

  const points: ChartPoint[] = entries.map((entry, index) => {
    const x =
      daySpan === 0
        ? round1(pad.left + plotWidth / 2)
        : round1(pad.left + ((dayNumbers[index] - minDay) / daySpan) * plotWidth);
    const y = round1(pad.top + plotHeight - ((entry.weight - paddedMin) / ySpan) * plotHeight);
    return { date: entry.date, weight: entry.weight, x, y };
  });

  const xLabels: Array<{ x: number; text: string }> = [];
  if (points.length === 1) {
    xLabels.push({ x: points[0].x, text: points[0].date.slice(5) });
  } else {
    const maxLabels = Math.min(5, points.length);
    const chosenIndices = new Set<number>([0, points.length - 1]);
    for (let i = 1; i < maxLabels - 1; i += 1) {
      chosenIndices.add(Math.round((i * (points.length - 1)) / (maxLabels - 1)));
    }
    const sortedIndices = Array.from(chosenIndices).sort((a, b) => a - b);
    let lastX = -Infinity;
    for (let i = 0; i < sortedIndices.length; i += 1) {
      const pt = points[sortedIndices[i]];
      const isLast = i === sortedIndices.length - 1;
      if (pt.x - lastX >= 48 || isLast) {
        if (isLast && pt.x - lastX < 48 && xLabels.length > 1) {
          xLabels.pop();
        }
        xLabels.push({ x: pt.x, text: pt.date.slice(5) });
        lastX = pt.x;
      }
    }
  }

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x} ${pt.y}`)
    .join(" ");
  const bottomY = round1(pad.top + plotHeight);
  const areaPath =
    points.length >= 2
      ? `M ${points[0].x} ${bottomY} ${points
          .map((pt) => `L ${pt.x} ${pt.y}`)
          .join(" ")} L ${points[points.length - 1].x} ${bottomY} Z`
      : "";

  const movingAvg = options?.movingAverage ?? [];
  const trendMap = new Map(movingAvg.map((item) => [item.date, item.weight]));
  const trendPoints = entries
    .map((entry, idx) => {
      const avgWeight = trendMap.get(entry.date);
      if (typeof avgWeight !== "number") return null;
      return {
        x: points[idx].x,
        y: round1(pad.top + plotHeight - ((avgWeight - paddedMin) / ySpan) * plotHeight),
      };
    })
    .filter((pt): pt is { x: number; y: number } => pt !== null);

  const trendLinePath =
    trendPoints.length >= 2
      ? trendPoints.map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x} ${pt.y}`).join(" ")
      : "";

  const targetY =
    showTargetLine && targetKg !== null
      ? round1(pad.top + plotHeight - ((targetKg - paddedMin) / ySpan) * plotHeight)
      : null;

  return {
    width,
    height,
    pad,
    bottomY,
    yTicks,
    xLabels,
    points,
    linePath,
    areaPath,
    trendLinePath,
    targetY,
  };
}
