import type { ChartCartesianScaleKind, DataAccessor } from "../core";
import type { NumericDomain } from "../scales";
import {
  type CartesianYAutoscale,
  type ChartXViewportDomain,
  filterDataForVisibleYAutoscale,
  resolveControlledChartXDomain,
  visibleSourceIndices,
} from "./x-viewport";

export const resolveCartesianYData = <TDatum>({
  data,
  xKey,
  xScale,
  resolvedXDomain,
  yAutoscale = "data",
}: {
  data: readonly TDatum[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ChartCartesianScaleKind;
  resolvedXDomain?: ChartXViewportDomain;
  yAutoscale?: CartesianYAutoscale;
}): readonly TDatum[] => {
  if (yAutoscale !== "visible" || resolvedXDomain == null) {
    return data;
  }
  const filtered = filterDataForVisibleYAutoscale(data, xKey, xScale, resolvedXDomain);
  return filtered.length > 0 ? filtered : data;
};

export const resolveCartesianViewport = <TDatum>({
  data,
  xKey,
  xScale,
  xDomain,
  yAutoscale = "data",
}: {
  data: readonly TDatum[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ChartCartesianScaleKind;
  xDomain?: ChartXViewportDomain;
  yAutoscale?: CartesianYAutoscale;
}): {
  resolvedXDomain?: ChartXViewportDomain;
  dataForYDomain: readonly TDatum[];
  /** Original row indexes aligned with `dataForYDomain` when Y uses the visible window. */
  ySourceIndices?: readonly number[];
} => {
  const resolvedXDomain = resolveControlledChartXDomain(xDomain, xScale);
  const ySourceIndices =
    yAutoscale === "visible" && resolvedXDomain
      ? visibleSourceIndices(data, xKey, xScale, resolvedXDomain)
      : undefined;
  const dataForYDomain = resolveCartesianYData({
    data,
    xKey,
    xScale,
    resolvedXDomain,
    yAutoscale,
  });
  return {
    resolvedXDomain,
    dataForYDomain,
    ySourceIndices: ySourceIndices && ySourceIndices.length > 0 ? ySourceIndices : undefined,
  };
};

export type { NumericDomain };
