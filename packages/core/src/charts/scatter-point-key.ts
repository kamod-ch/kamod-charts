import { scatterPointKey, uniquifyKeys } from "../animation/keys";
import { normalizeAccessor, type DataAccessor } from "../core";
import type { CartesianPoint } from "../series/cartesian";

export type ScatterPointIdAccessor<TDatum> = DataAccessor<
  TDatum,
  string | number | null | undefined
>;

export const readScatterPointId = <TDatum>(
  datum: TDatum,
  index: number,
  pointIdKey: ScatterPointIdAccessor<TDatum> | undefined,
): string | number | null => {
  if (pointIdKey == null) {
    return null;
  }

  const value = normalizeAccessor(pointIdKey)(datum, index);
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.length > 0) {
    return value;
  }

  return null;
};

export const scatterPointKeys = <TDatum>(
  points: readonly CartesianPoint<TDatum>[],
  seriesId: string,
  pointIdKey?: ScatterPointIdAccessor<TDatum>,
): string[] =>
  uniquifyKeys(
    points.map((point) =>
      scatterPointKey(
        seriesId,
        point.xValue,
        point.index,
        typeof point.yValue === "number" ? point.yValue : null,
        readScatterPointId(point.datum, point.index, pointIdKey),
      ),
    ),
  );
