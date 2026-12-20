import type { BodyMeasurementEntry } from "../types/tracker";
import { isValidISODate } from "./date";

export type MeasurementFieldKey = keyof BodyMeasurementEntry;

export const MEASUREMENT_FIELDS: readonly MeasurementFieldKey[] = [
  "waistCm",
  "hipCm",
  "chestCm",
  "thighCm",
  "armCm",
  "bodyFatPct",
];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function isValidMeasurement(key: MeasurementFieldKey, value: unknown): value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (key === "bodyFatPct") return value >= 3 && value <= 70;
  return value >= 15 && value <= 250;
}

export function sanitizeMeasurementEntry(raw: unknown): BodyMeasurementEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const clean: BodyMeasurementEntry = {};
  let hasAny = false;
  for (const key of MEASUREMENT_FIELDS) {
    const val = record[key];
    if (isValidMeasurement(key, val)) {
      clean[key] = round1(val);
      hasAny = true;
    }
  }
  return hasAny ? clean : null;
}

export function sanitizeMeasurementsMap(
  raw: unknown
): Record<string, BodyMeasurementEntry> {
  if (!raw || typeof raw !== "object") return {};
  const clean: Record<string, BodyMeasurementEntry> = {};
  for (const [dateKey, entry] of Object.entries(raw)) {
    if (!isValidISODate(dateKey)) continue;
    const sanitized = sanitizeMeasurementEntry(entry);
    if (sanitized) {
      clean[dateKey] = sanitized;
    }
  }
  return clean;
}

export interface MeasurementSummaryRow {
  key: MeasurementFieldKey;
  latest: number | null;
  deltaFromFirst: number | null;
  latestDate: string | null;
}

export function summarizeMeasurements(
  map: Record<string, BodyMeasurementEntry>
): MeasurementSummaryRow[] {
  const sortedDates = Object.keys(map).sort();
  return MEASUREMENT_FIELDS.map((key) => {
    let firstVal: number | null = null;
    let latestVal: number | null = null;
    let latestDate: string | null = null;

    for (const date of sortedDates) {
      const val = map[date]?.[key];
      if (typeof val === "number" && Number.isFinite(val)) {
        if (firstVal === null) firstVal = val;
        latestVal = val;
        latestDate = date;
      }
    }

    const deltaFromFirst =
      firstVal !== null && latestVal !== null && sortedDates.length > 1
        ? round1(latestVal - firstVal)
        : null;

    return {
      key,
      latest: latestVal,
      deltaFromFirst,
      latestDate,
    };
  });
}
