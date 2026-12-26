import type { ChartCartesianScaleKind, ChartMargin, DataAccessor } from "../core";
import { calculatePlotArea, normalizeMargin } from "../core/chart-layout";
import {
  inferCategoricalDomain,
  inferNumericDomain,
  inferTimeDomain,
  type NumericDomain,
  type TimeDomain,
} from "../scales";
import { buildCartesianXIndex, type CartesianXIndex } from "./cartesian-x-index";
import type { ChartXViewportDomain } from "./x-viewport";

const indexAccessor = <TDatum>(_datum: TDatum, index: number): number => index;

export type CartesianResolvedXDomain =
  | { kind: "linear"; domain: NumericDomain }
  | { kind: "time"; domain: TimeDomain }
  | { kind: "band" | "point"; domain: readonly string[] };

export type CartesianLayoutModel = {
  /** Plot rectangle in chart pixels. Scales are built in this width and height. */
  plot: { x: number; y: number; width: number; height: number };
  plotWidth: number;
  plotHeight: number;
  xScaleKind: ChartCartesianScaleKind;
  xDomain: CartesianResolvedXDomain;
  /** Value domain passed in. Callers apply `nice` before this model, not inside it. */
  yDomain: NumericDomain;
  /** Unit-space index (0..1). Hit tests scale it by the live plot width. */
  xIndex: CartesianXIndex | null;
};

export const buildCartesianLayoutModel = <TDatum>({
  data,
  xKey,
  xScale,
  xDomain,
  yDomain,
  width,
  height,
  margin,
  primarySeriesKey,
}: {
  data: readonly TDatum[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ChartCartesianScaleKind;
  xDomain?: ChartXViewportDomain | readonly string[];
  yDomain: NumericDomain;
  width: number;
  height: number;
  margin?: Partial<ChartMargin>;
  primarySeriesKey?: DataAccessor<TDatum, number | null | undefined>;
}): CartesianLayoutModel => {
  const plot = calculatePlotArea({ width, height }, normalizeMargin(margin));
  const xScaleKind = xScale ?? "linear";
  const resolvedXKey = xKey ?? indexAccessor;
  const resolvedXDomain = resolveXDomain({
    data,
    xKey: resolvedXKey,
    xScale: xScaleKind,
    xDomain,
  });
  const xIndex =
    primarySeriesKey != null
      ? buildCartesianXIndex({
          data,
          xKey,
          xScale: xScaleKind,
          xDomain: continuousDomain(resolvedXDomain, xDomain),
          yDomain,
          plotWidth: 1,
          seriesKey: primarySeriesKey,
          coordinates: "unit",
        })
      : null;

  return {
    plot,
    plotWidth: plot.width,
    plotHeight: plot.height,
    xScaleKind,
    xDomain: resolvedXDomain,
    yDomain,
    xIndex,
  };
};

const resolveXDomain = <TDatum>({
  data,
  xKey,
  xScale,
  xDomain,
}: {
  data: readonly TDatum[];
  xKey: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale: ChartCartesianScaleKind;
  xDomain?: ChartXViewportDomain | readonly string[];
}): CartesianResolvedXDomain => {
  if (xScale === "band" || xScale === "point") {
    return {
      kind: xScale,
      domain: inferCategoricalDomain(
        data,
        xKey,
        Array.isArray(xDomain) && typeof xDomain[0] === "string" ? xDomain : undefined,
      ),
    };
  }

  if (xScale === "time") {
    return {
      kind: "time",
      domain:
        xDomain && xDomain[0] instanceof Date && xDomain[1] instanceof Date
          ? (xDomain as TimeDomain)
          : inferTimeDomain({
              data,
              accessor: xKey as DataAccessor<TDatum, Date | null | undefined>,
            }),
    };
  }

  return {
    kind: "linear",
    domain:
      xDomain && typeof xDomain[0] === "number" && typeof xDomain[1] === "number"
        ? (xDomain as NumericDomain)
        : inferNumericDomain({
            data,
            accessor: xKey as DataAccessor<TDatum, number | null | undefined>,
          }),
  };
};

const continuousDomain = (
  resolved: CartesianResolvedXDomain,
  explicit: ChartXViewportDomain | readonly string[] | undefined,
): ChartXViewportDomain | undefined => {
  if (resolved.kind === "linear" || resolved.kind === "time") {
    if (explicit && (typeof explicit[0] === "number" || explicit[0] instanceof Date)) {
      return explicit as ChartXViewportDomain;
    }
    return resolved.domain;
  }

  return undefined;
};
