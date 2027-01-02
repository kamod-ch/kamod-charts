import { useMemo } from "preact/hooks";
import type { DataAccessor } from "../core";
import { normalizeAccessor, useChartContext } from "../core";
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
  inferPositiveDomain,
} from "../scales";
import {
  inferCategoricalDomain,
  inferNumericDomain,
  inferTimeDomain,
  type DomainPadding,
  type NumericDomain,
  type ScaleKind,
  type TimeDomain,
} from "../scales";
import type { AxisScale } from "./ticks";

export interface AxisScaleOptions<TDatum> {
  dataKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  scale?: ScaleKind;
  domain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
  padding?: number | DomainPadding;
  nice?: boolean | number;
  tickCount?: number;
  orientation: "x" | "y";
}

const defaultNumericDomain: NumericDomain = [0, 1];
const defaultTimeDomain: TimeDomain = [new Date(0), new Date(1)];

export const useAxisScale = <TDatum>({
  dataKey,
  scale,
  domain,
  padding,
  nice,
  orientation,
}: AxisScaleOptions<TDatum>): AxisScale => {
  const { data, plotArea, xKey, xScale } = useChartContext<TDatum>();
  const resolvedDataKey = dataKey ?? (orientation === "x" ? xKey : undefined);
  const resolvedScale = scale ?? (orientation === "x" ? xScale : undefined) ?? "linear";
  const plotWidth = plotArea.width;
  const plotHeight = plotArea.height;

  return useMemo(() => {
    const range: readonly [number, number] =
      orientation === "x"
        ? [0, plotWidth]
        : resolvedScale === "band" || resolvedScale === "point"
          ? [0, plotHeight]
          : [plotHeight, 0];

    if (resolvedScale === "band") {
      const categoricalDomain = inferCategoricalDomain(
        data,
        resolvedDataKey ?? (() => undefined),
        Array.isArray(domain) && typeof domain[0] === "string"
          ? (domain as readonly string[])
          : undefined,
      );

      return createBandScale({ domain: categoricalDomain, range });
    }

    if (resolvedScale === "point") {
      const categoricalDomain = inferCategoricalDomain(
        data,
        resolvedDataKey ?? (() => undefined),
        Array.isArray(domain) && typeof domain[0] === "string"
          ? (domain as readonly string[])
          : undefined,
      );

      return createPointScale({ domain: categoricalDomain, range });
    }

    if (resolvedScale === "log") {
      const numericDomain =
        domain && typeof domain[0] === "number" && typeof domain[1] === "number"
          ? (domain as NumericDomain)
          : inferPositiveDomain(
              resolvedDataKey
                ? data.flatMap((datum, index) => {
                    const raw = normalizeAccessor(resolvedDataKey)(datum, index);
                    return typeof raw === "number" && raw > 0 && Number.isFinite(raw) ? [raw] : [];
                  })
                : [],
            );

      return createLogScale({ domain: numericDomain, range });
    }

    if (resolvedScale === "time") {
      const timeDomain =
        domain && domain[0] instanceof Date && domain[1] instanceof Date
          ? (domain as TimeDomain)
          : resolvedDataKey
            ? inferTimeDomain({
                data,
                accessor: resolvedDataKey as DataAccessor<TDatum, Date | null | undefined>,
                padding,
              })
            : defaultTimeDomain;

      return createTimeScale({
        domain: resolveDisplayedTimeDomain(timeDomain, nice),
        range,
      });
    }

    const numericDomain =
      domain && typeof domain[0] === "number" && typeof domain[1] === "number"
        ? (domain as NumericDomain)
        : resolvedDataKey
          ? inferNumericDomain({
              data,
              accessor: resolvedDataKey as DataAccessor<TDatum, number | null | undefined>,
              padding,
            })
          : defaultNumericDomain;

    return createLinearScale({
      domain: resolveDisplayedNumericDomain(numericDomain, nice),
      range,
    });
  }, [
    data,
    domain,
    nice,
    orientation,
    padding,
    plotHeight,
    plotWidth,
    resolvedDataKey,
    resolvedScale,
  ]);
};
