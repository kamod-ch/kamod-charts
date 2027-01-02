import { getScalePosition } from "../axes/ticks";
import { useChartContext, type DataAccessor } from "../core";
import { createCartesianScales } from "../series/cartesian";
import type { ChartXViewportDomain } from "./x-viewport";
import { inferCalloutXScale } from "./callouts";
import {
  formatEndLabelText,
  layoutEndLabels,
  type EndLabelOptions,
  type EndLabelPoint,
} from "./end-labels";

export const EndLabelLayer = <TDatum,>({
  points,
  options,
  xKey,
  xScale,
  xDomain,
  yDomain,
  yScale,
  logBase,
}: {
  points: readonly EndLabelPoint<TDatum>[];
  options: EndLabelOptions;
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: "linear" | "time" | "band" | "point";
  xDomain?: ChartXViewportDomain;
  yDomain: readonly [number, number];
  yScale?: "linear" | "log";
  logBase?: number;
}) => {
  const { data, plotArea, xScale: contextXScale, xKey: contextXKey } = useChartContext<TDatum>();
  if (points.length === 0 || plotArea.width <= 0 || plotArea.height <= 0) {
    return null;
  }

  const scales = createCartesianScales({
    data,
    xKey: (xKey ?? contextXKey) as never,
    yKey: ((_datum: TDatum) => 0) as never,
    xScale: inferCalloutXScale(data, xKey ?? contextXKey, xScale ?? contextXScale),
    xDomain,
    yDomain,
    yScale,
    logBase,
    xRange: [0, plotArea.width],
    yRange: [plotArea.height, 0],
  });

  const laidOut = layoutEndLabels({
    points: points as readonly EndLabelPoint<unknown>[],
    labelOptions: options,
    plotWidth: plotArea.width,
    plotHeight: plotArea.height,
    project: (point) => {
      const x = getScalePosition(scales.xScale, point.xValue);
      const y = getScalePosition(scales.yScale, point.yValue);
      if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) {
        return null;
      }
      return { x, y };
    },
  });

  return (
    <g data-kamod-chart-end-labels="" pointer-events="none">
      {laidOut.map((item) => (
        <g key={item.seriesId} data-kamod-chart-end-label={item.seriesId}>
          <line
            x1={item.x}
            y1={item.y}
            x2={item.labelX - 4}
            y2={item.labelY}
            stroke={item.color}
            stroke-width={1}
          />
          <text
            x={item.labelX}
            y={item.labelY}
            fill="currentColor"
            font-size={11}
            dominant-baseline="middle"
          >
            {item.text}
          </text>
        </g>
      ))}
    </g>
  );
};

export const EndLabelList = ({
  points,
  options,
}: {
  points: readonly EndLabelPoint<unknown>[];
  options: EndLabelOptions;
}) => {
  if (points.length === 0) {
    return null;
  }
  return (
    <ul data-kamod-chart-end-label-list="" style={{ margin: "0.5rem 0 0", paddingLeft: "1.25rem" }}>
      {points.map((point) => (
        <li key={point.seriesId} data-kamod-chart-end-label-item={point.seriesId}>
          <span
            aria-hidden="true"
            style={{
              display: "inline-block",
              width: "0.65rem",
              height: "0.65rem",
              marginRight: "0.4rem",
              background: point.color,
            }}
          />
          {formatEndLabelText(point, options)}
        </li>
      ))}
    </ul>
  );
};
