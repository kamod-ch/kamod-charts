import type { ChartCartesianScaleKind, DataAccessor } from "../core";
import type { NumericDomain } from "../scales";
import { buildCartesianXIndex, type CartesianXIndex } from "./cartesian-x-index";
import type { ChartXViewportDomain } from "./x-viewport";

export type CartesianLayoutModel = {
  plotWidth: number;
  plotHeight: number;
  yDomain: NumericDomain;
  xIndex: CartesianXIndex | null;
};

export const buildCartesianLayoutModel = <TDatum>({
  data,
  xKey,
  xScale,
  xDomain,
  yDomain,
  width: _width,
  height: _height,
  primarySeriesKey,
}: {
  data: readonly TDatum[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ChartCartesianScaleKind;
  xDomain?: ChartXViewportDomain;
  yDomain: NumericDomain;
  width: number;
  height: number;
  primarySeriesKey?: DataAccessor<TDatum, number | null | undefined>;
}): CartesianLayoutModel => {
  const xIndex =
    primarySeriesKey != null
      ? buildCartesianXIndex({
          data,
          xKey,
          xScale,
          xDomain,
          yDomain,
          plotWidth: 1,
          seriesKey: primarySeriesKey,
          coordinates: "unit",
        })
      : null;

  return {
    plotWidth: 0,
    plotHeight: 0,
    yDomain,
    xIndex,
  };
};
