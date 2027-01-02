import type { ChartCartesianScaleKind, DataAccessor } from "../core";
import { normalizeAccessor } from "../core";

type SyncX = string | number | Date | null | undefined;

const categoryKey = (value: unknown): string | null => {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
};

const finiteNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const timestamp = (value: unknown): number | null => {
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isNaN(time) ? null : time;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
};

const firstClosest = (
  data: readonly unknown[],
  read: (datum: unknown, index: number) => unknown,
  measure: (value: unknown) => number | null,
  target: number,
  maxDistance: number | null,
): number | null => {
  let bestIndex: number | null = null;
  let bestDistance = Infinity;
  for (let index = 0; index < data.length; index += 1) {
    const candidate = measure(read(data[index], index));
    if (candidate == null) {
      continue;
    }
    const distance = Math.abs(candidate - target);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  }
  if (bestIndex == null || (maxDistance != null && bestDistance > maxDistance)) {
    return null;
  }
  return bestIndex;
};

/**
 * Row index for a shared X selection.
 *
 * `point` and `band` match the canonical category exactly (string, or the
 * decimal form of a finite number). They never call `Date.parse`.
 * `linear` uses numeric distance and ignores `maxDeltaMs`.
 * `time` uses finite timestamps and `maxDeltaMs`.
 * Equal distances keep the earliest row. Invalid rows are skipped.
 *
 * When `xScale` is omitted, strings that `Date.parse` accepts are still
 * compared as timestamps. Year labels such as "2026" therefore snap to the
 * nearest parsed year; pass `point` or `band` for categories.
 */
export const findNearestDatumIndexByX = <TDatum>(
  data: readonly TDatum[],
  xKey: DataAccessor<TDatum, SyncX>,
  targetX: SyncX,
  options?: { maxDeltaMs?: number; xScale?: ChartCartesianScaleKind },
): number | null => {
  if (targetX == null || data.length === 0) {
    return null;
  }

  const readX = normalizeAccessor(xKey);
  const read = (datum: unknown, index: number) => readX(datum as TDatum, index);
  const scale = options?.xScale;

  if (scale === "point" || scale === "band") {
    const targetKey = categoryKey(targetX);
    if (targetKey == null) {
      return null;
    }
    for (let index = 0; index < data.length; index += 1) {
      if (categoryKey(read(data[index], index)) === targetKey) {
        return index;
      }
    }
    return null;
  }

  if (scale === "linear") {
    const target = finiteNumber(targetX);
    if (target == null) {
      return null;
    }
    return firstClosest(data, read, finiteNumber, target, null);
  }

  if (scale === "time") {
    const target = timestamp(targetX);
    if (target == null) {
      return null;
    }
    return firstClosest(data, read, timestamp, target, options?.maxDeltaMs ?? null);
  }

  const targetTime = timestamp(targetX);
  if (targetTime != null) {
    return firstClosest(data, read, timestamp, targetTime, options?.maxDeltaMs ?? null);
  }

  for (let index = 0; index < data.length; index += 1) {
    if (read(data[index], index) === targetX) {
      return index;
    }
  }
  return null;
};
