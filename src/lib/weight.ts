import type { WeightEntry, WeightRangeKey } from "../types/tracker";
import { isValidISODate, parseUtcDayNumber } from "./date";
import type { TranslationKey } from "./i18n";

export const WEIGHT_LIMITS = { min: 30, max: 250 } as const;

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

export function buildChartGeometry(
  entries: WeightEntry[],
  width = 360,
  height = 200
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
  };
}
