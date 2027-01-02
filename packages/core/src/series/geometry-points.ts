import type { CartesianPoint } from "./cartesian";
import type { StackedValue } from "./stack";

type StackedXReader<TDatum> = (datum: TDatum, index: number) => unknown;

export const readStackedX = <TDatum>(
  point: StackedValue<TDatum>,
  readX: StackedXReader<TDatum>,
): number | null => {
  const value = readX(point.datum, point.index);
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }
  return null;
};

const xOf = <TDatum>(point: CartesianPoint<TDatum>): number | null => {
  if (typeof point.xValue === "number" && Number.isFinite(point.xValue)) {
    return point.xValue;
  }
  if (point.xValue instanceof Date) {
    const time = point.xValue.getTime();
    return Number.isFinite(time) ? time : null;
  }
  return null;
};

/**
 * Keeps sampled original indices for the path and inserts an undefined vertex
 * wherever a gap X lies between two kept points. Full input order is not required.
 */
export const applySeriesGeometry = <TDatum>(
  points: readonly CartesianPoint<TDatum>[],
  indices: readonly number[] | undefined,
  gapXs: readonly number[] | undefined,
): CartesianPoint<TDatum>[] => {
  if (indices == null) {
    return points as CartesianPoint<TDatum>[];
  }
  const keep = new Set(indices);
  const selected = points
    .filter((point) => keep.has(point.index))
    .sort((left, right) => {
      const leftX = xOf(left);
      const rightX = xOf(right);
      if (leftX == null || rightX == null) {
        return left.index - right.index;
      }
      return leftX - rightX || left.index - right.index;
    });
  if (!gapXs || gapXs.length === 0 || selected.length < 2) {
    return selected;
  }
  const gaps = [...gapXs]
    .filter((value) => Number.isFinite(value))
    .sort((left, right) => left - right);
  const result: CartesianPoint<TDatum>[] = [];
  let gapCursor = 0;
  for (let index = 0; index < selected.length; index += 1) {
    const point = selected[index]!;
    if (index > 0) {
      const previous = xOf(selected[index - 1]!);
      const next = xOf(point);
      if (previous != null && next != null && next > previous) {
        while (gapCursor < gaps.length && gaps[gapCursor]! <= previous) {
          gapCursor += 1;
        }
        if (gapCursor < gaps.length && gaps[gapCursor]! < next) {
          result.push({ ...point, defined: false, x: null, y: null });
        }
      }
    }
    result.push(point);
  }
  return result;
};

/** Same index and gap rules as {@link applySeriesGeometry}, for stacked layer points. */
export const applyStackedLayerGeometry = <TPoint extends { index: number }, TDrawn extends TPoint>(
  points: readonly TPoint[],
  indices: readonly number[] | undefined,
  gapXs: readonly number[] | undefined,
  readX: (point: TPoint) => number | null,
  markGap: (point: TPoint) => TDrawn,
): TDrawn[] => {
  if (indices == null) {
    return points as TDrawn[];
  }
  const keep = new Set(indices);
  const selected = points
    .filter((point) => keep.has(point.index))
    .sort((left, right) => {
      const leftX = readX(left);
      const rightX = readX(right);
      if (leftX == null || rightX == null) {
        return left.index - right.index;
      }
      return leftX - rightX || left.index - right.index;
    }) as TDrawn[];
  if (!gapXs || gapXs.length === 0 || selected.length < 2) {
    return selected;
  }
  const gaps = [...gapXs]
    .filter((value) => Number.isFinite(value))
    .sort((left, right) => left - right);
  const result: TDrawn[] = [];
  let gapCursor = 0;
  for (let index = 0; index < selected.length; index += 1) {
    const point = selected[index]!;
    if (index > 0) {
      const previous = readX(selected[index - 1]!);
      const next = readX(point);
      if (previous != null && next != null && next > previous) {
        while (gapCursor < gaps.length && gaps[gapCursor]! <= previous) {
          gapCursor += 1;
        }
        if (gapCursor < gaps.length && gaps[gapCursor]! < next) {
          result.push(markGap(point));
        }
      }
    }
    result.push(point);
  }
  return result;
};
