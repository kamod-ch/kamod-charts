import { getScalePosition } from "../axes/ticks";
import { useChartContext, type DataAccessor } from "../core";
import { createCartesianScales } from "../series/cartesian";
import {
  calloutsUseList,
  inferCalloutXScale,
  layoutCallouts,
  type OccupiedBox,
  type ResolvedCallout,
} from "./callouts";
import type { ChartXViewportDomain } from "./x-viewport";

export const CalloutLayer = <TDatum,>({
  callouts,
  xKey,
  xScale,
  xDomain,
  yDomain,
  yScale,
  logBase,
  occupied,
}: {
  callouts: readonly ResolvedCallout<TDatum>[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: "linear" | "time" | "band" | "point";
  xDomain?: ChartXViewportDomain;
  yDomain: readonly [number, number];
  yScale?: "linear" | "log";
  logBase?: number;
  occupied?: readonly OccupiedBox[];
}) => {
  const {
    data,
    plotArea,
    size,
    xScale: contextXScale,
    xKey: contextXKey,
  } = useChartContext<TDatum>();
  if (callouts.length === 0 || plotArea.width <= 0 || plotArea.height <= 0) {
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

  const project = (callout: ResolvedCallout<unknown>) => {
    const x = getScalePosition(scales.xScale, callout.x);
    const y = getScalePosition(scales.yScale, callout.y);
    if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) {
      return null;
    }
    return { x, y };
  };

  const listMode = calloutsUseList(size.width);

  if (listMode) {
    return (
      <g data-kamod-chart-callouts="" data-kamod-chart-callout-mode="list" pointer-events="none">
        {callouts.map((callout, index) => {
          const point = project(callout);
          if (!point) {
            return null;
          }
          return (
            <g key={callout.id} data-kamod-chart-callout={callout.id}>
              <circle
                cx={point.x}
                cy={point.y}
                r={8}
                fill="var(--chart-reference-point, #2563eb)"
              />
              <text
                x={point.x}
                y={point.y}
                text-anchor="middle"
                dominant-baseline="central"
                fill="#fff"
                font-size={10}
              >
                {index + 1}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  const placed = layoutCallouts({
    callouts: callouts as readonly ResolvedCallout<unknown>[],
    plotWidth: plotArea.width,
    plotHeight: plotArea.height,
    project,
    occupied,
  });

  return (
    <g data-kamod-chart-callouts="" data-kamod-chart-callout-mode="boxes" pointer-events="none">
      {placed.map((callout) => (
        <g key={callout.id} data-kamod-chart-callout={callout.id}>
          <circle
            cx={callout.plotX}
            cy={callout.plotY}
            r={3.5}
            fill="var(--chart-reference-point, #2563eb)"
          />
          <line
            x1={callout.plotX}
            y1={callout.plotY}
            x2={callout.boxX + callout.boxWidth / 2}
            y2={callout.boxY + callout.boxHeight}
            stroke="var(--chart-axis, #64748b)"
            stroke-width={1}
          />
          <rect
            x={callout.boxX}
            y={callout.boxY}
            width={callout.boxWidth}
            height={callout.boxHeight}
            rx={3}
            fill="var(--chart-tooltip-background, #fff)"
            stroke="var(--chart-tooltip-border, #cbd5e1)"
          />
          {callout.lines.map((line, lineIndex) => (
            <text
              key={`${callout.id}-${lineIndex}`}
              x={callout.boxX + 6}
              y={callout.boxY + 14 + lineIndex * 13}
              fill="var(--chart-tooltip-foreground, #0f172a)"
              font-size={11}
            >
              {line}
            </text>
          ))}
        </g>
      ))}
    </g>
  );
};

export const CalloutList = ({
  callouts,
  forceVisible = false,
}: {
  callouts: readonly ResolvedCallout<unknown>[];
  forceVisible?: boolean;
}) => {
  if (callouts.length === 0) {
    return null;
  }
  return (
    <ol
      data-kamod-chart-callout-list=""
      data-kamod-chart-callout-list-visible={forceVisible ? "true" : undefined}
      style={
        forceVisible
          ? { margin: "0.5rem 0 0", paddingLeft: "1.25rem" }
          : {
              position: "absolute",
              width: "1px",
              height: "1px",
              overflow: "hidden",
              clipPath: "inset(50%)",
            }
      }
    >
      {callouts.map((callout) => (
        <li key={callout.id} data-kamod-chart-callout-item={callout.id}>
          <strong>{callout.title}</strong>
          {": "}
          {callout.mobileText}
        </li>
      ))}
    </ol>
  );
};
