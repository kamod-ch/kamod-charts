import type { CartesianPoint } from "./cartesian";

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
