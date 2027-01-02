import { useCallback, useState } from "preact/hooks";
import type { ChartCartesianScaleKind } from "../core";
import type { CartesianLegendOptions, CartesianSeriesConfig } from "./types";
import { getSeriesId } from "./series-identity";
import { isContinuousCartesianXScale } from "./x-viewport";

export const isCartesianLegendInteractive = (legend?: CartesianLegendOptions): boolean =>
  legend?.interactive !== false;

export const sameStringIds = (left: readonly string[], right: readonly string[]): boolean =>
  left.length === right.length && left.every((id, index) => id === right[index]);

export const toggleHiddenSeriesId = (
  current: readonly string[],
  seriesId: string,
): readonly string[] =>
  current.includes(seriesId) ? current.filter((id) => id !== seriesId) : [...current, seriesId];

/**
 * `undefined` keeps the list inside the chart. An array, including `[]`, is controlled:
 * a toggle proposes the next list and lets the parent decide.
 */
export const useControlledHiddenSeries = (
  controlled: readonly string[] | undefined,
  onChange?: (hiddenIds: readonly string[]) => void,
) => {
  const [internal, setInternal] = useState<readonly string[]>([]);
  const hiddenSeries = controlled ?? internal;
  const propose = useCallback(
    (next: readonly string[]) => {
      if (sameStringIds(hiddenSeries, next)) {
        return;
      }
      if (controlled === undefined) {
        setInternal(next);
      }
      onChange?.(next);
    },
    [controlled, hiddenSeries, onChange],
  );
  const toggle = useCallback(
    (seriesId: string) => {
      propose(toggleHiddenSeriesId(hiddenSeries, seriesId));
    },
    [hiddenSeries, propose],
  );
  return { hiddenSeries, propose, toggle };
};

export const stampSeriesIdentity = <TEntry extends { id?: string }>(
  series: readonly TEntry[],
): { entry: TEntry & { id: string }; originalIndex: number }[] =>
  series.map((entry, originalIndex) => ({
    entry: {
      ...entry,
      id: getSeriesId(entry as unknown as CartesianSeriesConfig<never>, originalIndex),
    },
    originalIndex,
  }));

const viewportWasRequested = (requested: {
  xDomain?: unknown;
  yAutoscale?: string;
  xViewportInteraction?: unknown;
}): boolean =>
  requested.xDomain != null ||
  requested.yAutoscale === "visible" ||
  Boolean(requested.xViewportInteraction);

export const reportUnsupportedCartesianViewport = (
  chartName: "LineChart" | "AreaChart" | "ScatterChart",
  xScale: ChartCartesianScaleKind | undefined,
  requested: {
    xDomain?: unknown;
    yAutoscale?: string;
    xViewportInteraction?: unknown;
  },
) => {
  if (!viewportWasRequested(requested) || isContinuousCartesianXScale(xScale)) {
    return;
  }
  console.warn(
    `[kamod-charts] ${chartName} did not apply xDomain, yAutoscale, or xViewportInteraction because xScale is "${xScale ?? "point"}". Continuous viewports require xScale "linear" or "time".`,
  );
};

export const reportBarViewportIgnored = (requested: {
  xDomain?: unknown;
  yAutoscale?: string;
  xViewportInteraction?: unknown;
}) => {
  if (!viewportWasRequested(requested)) {
    return;
  }
  console.warn(
    `[kamod-charts] BarChart did not apply xDomain, yAutoscale, or xViewportInteraction. Bar categories stay on a band scale. Use LineChart, AreaChart, or ScatterChart with xScale "linear" or "time" for a continuous viewport.`,
  );
};
