import { useMemo } from "preact/hooks";
import { useChartContext, type DataAccessor } from "../core";
import type { DomainPadding, ScaleKind } from "../scales";
import { useAxisScale } from "./axis-scale";
import {
  formatTick,
  inferNumericTickFormatSpecifier,
  type TickFormatter,
  type TickValue,
} from "./tick-format";
import type { TickCollisionOptions } from "./tick-collision";
import { prepareAxisTicks } from "./tick-collision";
import { AxisTickText } from "./tick-label";
import { getScalePosition, getTicks } from "./ticks";

export interface YAxisProps<TDatum> extends TickCollisionOptions {
  dataKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  scale?: ScaleKind;
  domain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
  padding?: number | DomainPadding;
  nice?: boolean | number;
  tickCount?: number;
  tickValues?: readonly (string | number | Date)[];
  tickFormatter?: TickFormatter;
  formatSpecifier?: string;
  label?: string;
  class?: string;
  id?: string;
  orientation?: "left" | "right";
}

export const YAxis = <TDatum,>({
  dataKey,
  scale = "linear",
  domain,
  padding,
  nice,
  tickCount = 5,
  tickValues,
  tickFormatter,
  formatSpecifier,
  label,
  tickCollision,
  maxTickLabelLength,
  maxTickLabelWidth,
  class: className,
  id,
  orientation = "left",
}: YAxisProps<TDatum>) => {
  const { plotArea, size } = useChartContext<TDatum>();
  const axisScale = useAxisScale<TDatum>({
    dataKey,
    scale,
    domain,
    padding,
    nice,
    tickCount,
    orientation: "y",
  });
  const ticks = tickValues ?? getTicks(axisScale, tickCount);
  const resolvedFormatSpecifier = useMemo(() => {
    if (formatSpecifier || tickFormatter) {
      return formatSpecifier;
    }

    if (scale === "band" || scale === "point") {
      return formatSpecifier;
    }

    const scaleDomain = "domain" in axisScale ? axisScale.domain() : [];
    if (
      scaleDomain.length >= 2 &&
      typeof scaleDomain[0] === "number" &&
      typeof scaleDomain[1] === "number"
    ) {
      return inferNumericTickFormatSpecifier([scaleDomain[0], scaleDomain[1]]);
    }

    return formatSpecifier;
  }, [axisScale, formatSpecifier, scale, tickFormatter]);

  const formattedTicks = ticks.flatMap((tick, index) => {
    const position = getScalePosition(axisScale, tick);
    if (position == null) {
      return [];
    }
    const labelText = formatTick(tick as TickValue, index, {
      formatter: tickFormatter,
      formatSpecifier: resolvedFormatSpecifier,
    });
    return [{ position, labelText, index, value: tick }];
  });
  const right = orientation === "right";
  const availableLabelWidth = Math.max(
    8,
    right ? size.width - plotArea.x - plotArea.width - 9 : plotArea.x - 9,
  );
  const widestLabel = formattedTicks.reduce(
    (max, entry) => Math.max(max, entry.labelText.length * 9.5),
    0,
  );
  const categorical = scale === "band" || scale === "point";
  const overflowCollision =
    categorical && tickCollision == null && widestLabel > availableLabelWidth + 0.5
      ? {
          tickCollision: "truncate" as const,
          maxTickLabelLength: Math.max(1, Math.floor(availableLabelWidth / 9.5)),
          maxTickLabelWidth: availableLabelWidth,
        }
      : {
          tickCollision,
          maxTickLabelLength,
          maxTickLabelWidth,
        };
  const prepared = prepareAxisTicks(
    formattedTicks.map((entry) => ({ position: entry.position, labelText: entry.labelText })),
    {
      ...overflowCollision,
      orientation: "y",
    },
  );
  return (
    <g
      class={className}
      data-kamod-chart-y-axis=""
      data-kamod-chart-y-axis-id={id}
      data-kamod-chart-y-axis-orientation={orientation}
      transform={right ? `translate(${plotArea.width} 0)` : undefined}
    >
      <line y1={0} y2={plotArea.height} stroke="var(--chart-axis)" />
      {prepared.map((entry, preparedIndex) => {
        if (!entry.visible) {
          return null;
        }
        const raw = formattedTicks[preparedIndex]?.value;

        return (
          <g
            key={`${entry.labelText}-${entry.index}`}
            transform={`translate(0 ${entry.position})`}
            data-kamod-chart-tick=""
            data-kamod-chart-tick-value={raw == null ? undefined : String(raw)}
          >
            <line x2={right ? 6 : -6} stroke="var(--chart-axis)" />
            <AxisTickText
              x={right ? 9 : -9}
              dy="0.32em"
              text-anchor={right ? "start" : "end"}
              displayText={entry.displayText}
              fullText={entry.fullText}
            />
          </g>
        );
      })}
      {label ? (
        <text
          x={right ? plotArea.height / 2 : -plotArea.height / 2}
          y={right ? 36 : -34}
          text-anchor="middle"
          transform={right ? "rotate(90)" : "rotate(-90)"}
          data-kamod-chart-axis-label=""
        >
          {label}
        </text>
      ) : null}
    </g>
  );
};
