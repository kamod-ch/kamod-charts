import { useMemo } from "preact/hooks";
import type { DataAccessor } from "../core";
import { normalizeAccessor, useChartContext } from "../core";
import { getScalePosition, type AxisTickValue } from "../axes/ticks";
import {
  resolveDisplayedNumericDomain,
  resolveDisplayedTimeDomain,
} from "../charts/cartesian-projection";
import {
  createBandScale,
  createLinearScale,
  createLogScale,
  createPointScale,
  createTimeScale,
  inferCategoricalDomain,
  inferNumericDomain,
  inferTimeDomain,
  type NumericDomain,
  type ScaleKind,
  type TimeDomain,
} from "../scales";
import type { AxisScale } from "../axes";

/**
 * Internal cartesian scale contract:
 * - High-level and composable components use the exact supplied or inferred
 *   domain by default (`nice: false`).
 * - A layer may apply `nice` only when every visual and interaction layer
 *   receives the same resolved domain.
 * - Active-point helpers must call {@link createCartesianScales} (or equivalent
 *   options) rather than reconstructing a second scale path.
 */
export interface CartesianScaleOptions<TDatum> {
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  yKey: DataAccessor<TDatum, number | null | undefined>;
  xScale?: ScaleKind;
  xDomain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
  yDomain?: readonly [number, number];
  yScale?: "linear" | "log";
  logBase?: number;
  nice?: boolean | number;
}

export interface CreateCartesianScalesOptions<TDatum> extends CartesianScaleOptions<TDatum> {
  data: readonly TDatum[];
  xRange: readonly [number, number];
  yRange: readonly [number, number];
}

export interface CartesianPoint<TDatum> {
  datum: TDatum;
  index: number;
  xValue: string | number | Date | null | undefined;
  yValue: number | null | undefined;
  x: number | null;
  y: number | null;
  defined: boolean;
}

const indexAccessor = <TDatum>(_datum: TDatum, index: number): number => index;

export const inferCombinedNumericDomain = <TDatum>(
  data: readonly TDatum[],
  accessors: readonly DataAccessor<TDatum, number | null | undefined>[],
  sourceIndices?: readonly number[],
): NumericDomain => {
  const values: number[] = [];

  for (const accessor of accessors) {
    const read = normalizeAccessor(accessor);
    for (let position = 0; position < data.length; position += 1) {
      const index = sourceIndices?.[position] ?? position;
      const value = read(data[position]!, index);
      if (typeof value === "number" && Number.isFinite(value)) {
        values.push(value);
      }
    }
  }

  return inferNumericDomain({ data: values.map((value) => ({ value })), accessor: "value" });
};

export const createCartesianScales = <TDatum>({
  data,
  xKey,
  yKey,
  xScale,
  xDomain,
  yDomain,
  yScale,
  logBase,
  xRange,
  yRange,
  nice = false,
}: CreateCartesianScalesOptions<TDatum>): { xScale: AxisScale; yScale: AxisScale } => {
  const resolvedXKey = xKey ?? indexAccessor;
  const resolvedXScale = xScale ?? "linear";

  const nextXScale = (() => {
    if (resolvedXScale === "time") {
      const domain =
        xDomain && xDomain[0] instanceof Date && xDomain[1] instanceof Date
          ? (xDomain as TimeDomain)
          : inferTimeDomain({
              data,
              accessor: resolvedXKey as DataAccessor<TDatum, Date | null | undefined>,
            });
      return createTimeScale({
        domain: resolveDisplayedTimeDomain(domain, nice),
        range: xRange,
      });
    }

    if (resolvedXScale === "band" || resolvedXScale === "point") {
      const domain = inferCategoricalDomain(
        data,
        resolvedXKey,
        Array.isArray(xDomain) && typeof xDomain[0] === "string"
          ? (xDomain as readonly string[])
          : undefined,
      );
      return resolvedXScale === "band"
        ? createBandScale({ domain, range: xRange })
        : createPointScale({ domain, range: xRange });
    }

    const domain =
      xDomain && typeof xDomain[0] === "number" && typeof xDomain[1] === "number"
        ? (xDomain as NumericDomain)
        : inferNumericDomain({
            data,
            accessor: resolvedXKey as DataAccessor<TDatum, number | null | undefined>,
          });
    return createLinearScale({
      domain: resolveDisplayedNumericDomain(domain, nice),
      range: xRange,
    });
  })();

  const nextYDomain = resolveDisplayedNumericDomain(
    yDomain ?? inferNumericDomain({ data, accessor: yKey }),
    nice,
  );
  const nextYScale =
    yScale === "log"
      ? createLogScale({ domain: nextYDomain, range: yRange, base: logBase })
      : createLinearScale({ domain: nextYDomain, range: yRange });

  return { xScale: nextXScale, yScale: nextYScale };
};

export const useCartesianScales = <TDatum>({
  xKey,
  yKey,
  xScale,
  xDomain,
  yDomain,
  yScale,
  logBase,
  nice = false,
}: CartesianScaleOptions<TDatum>): { xScale: AxisScale; yScale: AxisScale } => {
  const { data, plotArea, xKey: contextXKey, xScale: contextXScale } = useChartContext<TDatum>();
  const resolvedXKey = xKey ?? contextXKey;
  const resolvedXScale = xScale ?? contextXScale;
  const plotWidth = plotArea.width;
  const plotHeight = plotArea.height;

  return useMemo(
    () =>
      createCartesianScales({
        data,
        xKey: resolvedXKey,
        yKey,
        xScale: resolvedXScale,
        xDomain,
        yDomain,
        yScale,
        logBase,
        xRange: [0, plotWidth],
        yRange: [plotHeight, 0],
        nice,
      }),
    [
      data,
      logBase,
      nice,
      plotHeight,
      plotWidth,
      resolvedXKey,
      resolvedXScale,
      xDomain,
      yDomain,
      yKey,
      yScale,
    ],
  );
};

export const getCartesianPoints = <TDatum>(
  data: readonly TDatum[],
  xScale: AxisScale,
  yScale: AxisScale,
  xKey: DataAccessor<TDatum, string | number | Date | null | undefined> | undefined,
  yKey: DataAccessor<TDatum, number | null | undefined>,
): CartesianPoint<TDatum>[] => {
  const readX = normalizeAccessor(xKey ?? indexAccessor);
  const readY = normalizeAccessor(yKey);

  return data.map((datum, index) => {
    const xValue = readX(datum, index);
    const yValue = readY(datum, index);
    const x = xValue == null ? null : (getScalePosition(xScale, xValue as AxisTickValue) ?? null);
    const logarithmic = typeof (yScale as { base?: unknown }).base === "function";
    const plottable =
      typeof yValue === "number" && Number.isFinite(yValue) && (!logarithmic || yValue > 0);
    const y = plottable ? (yScale(yValue as never) ?? null) : null;

    return {
      datum,
      index,
      xValue,
      yValue,
      x,
      y,
      defined:
        typeof x === "number" && typeof y === "number" && Number.isFinite(x) && Number.isFinite(y),
    };
  });
};
