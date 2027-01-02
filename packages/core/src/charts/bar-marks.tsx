import { useMemo } from "preact/hooks";
import { barKey } from "../animation/keys";
import { useChartContext } from "../core";
import type { BarRenderContext } from "../series/mark-slots";
import { renderBarSlot } from "../series/mark-slots";
import { resolveBarGeometryFill } from "./bar-fill";
import {
  resolveBarGeometry,
  type BarGeometry,
  type ResolveBarGeometryOptions,
} from "./bar-geometry";
import { roundedRectPath } from "./bar-path";
import { resolveBarValueLabelPresentation } from "./bar-value-label";
import { chartFormatIsActive, formatChartAxisValue } from "../formatting/chart-format";
import { useChartFormat } from "../formatting/chart-format-context";
import type { BarChartProps } from "./types";

export interface BarMarksProps<TDatum> {
  data: readonly TDatum[];
  xKey?: BarChartProps<TDatum>["xKey"];
  series: readonly BarChartProps<TDatum>["series"][number][];
  yDomain: readonly [number, number];
  stacked: boolean;
  grouped: boolean;
  stackGroups?: ResolveBarGeometryOptions<TDatum>["stackGroups"];
  horizontal: boolean;
  radius: number;
  minBarSize: number;
  maxBarSize?: number;
  valueLabels: BarChartProps<TDatum>["valueLabels"];
  activeIndex: number | null;
  activeSeriesIndex: number;
  onBarClick?: BarChartProps<TDatum>["onBarClick"];
  animate?: import("../animation").ChartAnimate;
  /** Plot geometry already resolved for `geometryPlot`. Skips a second build when the plot matches. */
  geometry?: readonly BarGeometry<TDatum>[];
  geometryPlot?: { width: number; height: number };
}

export const useSharedBarGeometry = <TDatum,>(
  options: ResolveBarGeometryOptions<TDatum>,
  geometry?: readonly BarGeometry<TDatum>[],
  geometryPlot?: { width: number; height: number },
): readonly BarGeometry<TDatum>[] =>
  useMemo(() => {
    if (
      geometry &&
      geometryPlot &&
      geometryPlot.width === options.plotWidth &&
      geometryPlot.height === options.plotHeight
    ) {
      return geometry;
    }

    return resolveBarGeometry(options);
  }, [
    geometry,
    geometryPlot,
    options.data,
    options.grouped,
    options.horizontal,
    options.maxBarSize,
    options.minBarSize,
    options.plotHeight,
    options.plotWidth,
    options.series,
    options.stacked,
    options.stackGroups,
    options.xKey,
    options.yDomain,
  ]);

export const BarMarks = <TDatum,>({
  data,
  xKey,
  series,
  yDomain,
  stacked,
  grouped,
  stackGroups,
  horizontal,
  radius,
  minBarSize,
  maxBarSize,
  valueLabels,
  activeIndex,
  activeSeriesIndex,
  onBarClick,
  geometry,
  geometryPlot,
}: BarMarksProps<TDatum>) => {
  const { plotArea } = useChartContext<TDatum>();
  const format = useChartFormat();
  const formatValue = chartFormatIsActive(format)
    ? (value: number) => formatChartAxisValue(value, { format, axis: "y" })
    : undefined;
  const bars = useSharedBarGeometry(
    {
      data,
      series,
      xKey,
      yDomain,
      stacked,
      grouped,
      stackGroups,
      horizontal,
      minBarSize,
      maxBarSize,
      plotWidth: plotArea.width,
      plotHeight: plotArea.height,
    },
    geometry,
    geometryPlot,
  );
  const visibleLabelKeys = useMemo(() => {
    const placed: Array<{ x: number; y: number; width: number; height: number }> = [];
    const visible = new Set<string>();
    for (const bar of bars) {
      if (!bar.defined) {
        continue;
      }
      const label = resolveBarValueLabelPresentation(bar, bars, bar, {
        chartValueLabels: valueLabels,
        horizontal,
        stacked,
        active: activeIndex === bar.index && activeSeriesIndex === bar.seriesIndex,
        formatValue,
      });
      if (!label || label.content == null || typeof label.content === "object") {
        if (label) {
          visible.add(barKey(bar.seriesId, bar.category));
        }
        continue;
      }
      const text = String(label.content);
      const width = Math.max(8, text.length * 6.4);
      const height = 12;
      const anchor = label.layout.textAnchor;
      const x =
        anchor === "start"
          ? label.layout.x
          : anchor === "end"
            ? label.layout.x - width
            : label.layout.x - width / 2;
      const y = label.layout.y - height;
      const overlaps = placed.some(
        (other) =>
          x < other.x + other.width + 3 &&
          x + width + 3 > other.x &&
          y < other.y + other.height + 2 &&
          y + height + 2 > other.y,
      );
      if (!overlaps) {
        placed.push({ x, y, width, height });
        visible.add(barKey(bar.seriesId, bar.category));
      }
    }
    return visible;
  }, [activeIndex, activeSeriesIndex, bars, formatValue, horizontal, stacked, valueLabels]);

  return (
    <g data-kamod-chart-bars="">
      {bars.map((bar) => {
        if (!bar.defined) {
          return null;
        }

        const key = barKey(bar.seriesId, bar.category);
        const isActive = activeIndex === bar.index && activeSeriesIndex === bar.seriesIndex;
        const fill = resolveBarGeometryFill(bar, {
          orientation: horizontal ? "horizontal" : "vertical",
          stacked,
          active: isActive,
        });
        const label = visibleLabelKeys.has(key)
          ? resolveBarValueLabelPresentation(bar, bars, bar, {
              chartValueLabels: valueLabels,
              horizontal,
              stacked,
              active: isActive,
              formatValue,
            })
          : null;
        const path = roundedRectPath(bar.x, bar.y, bar.width, bar.height, radius);
        const barContext: BarRenderContext<TDatum> = {
          datum: bar.datum,
          index: bar.index,
          value: bar.value as number,
          valueStart: bar.valueStart,
          valueEnd: bar.valueEnd,
          seriesId: bar.seriesId,
          seriesIndex: bar.seriesIndex,
          seriesLabel: bar.series.label,
          orientation: horizontal ? "horizontal" : "vertical",
          stacked,
          active: isActive,
          x: bar.x,
          y: bar.y,
          width: bar.width,
          height: bar.height,
          fill,
          opacity: 1,
          key,
        };
        const handleClick =
          onBarClick && bar.value != null
            ? () => onBarClick(bar.datum, bar.seriesId, bar.index, bar.value as number)
            : undefined;

        return (
          <g
            key={key}
            data-kamod-chart-key={key}
            data-kamod-chart-series-id={bar.seriesId}
            data-kamod-chart-index={String(bar.index)}
            data-kamod-chart-value={bar.value ?? ""}
            data-kamod-chart-stack-start={bar.valueStart}
            data-kamod-chart-stack-end={bar.valueEnd}
          >
            {renderBarSlot(barContext, path, bar.series.renderBar, handleClick)}
            {label ? (
              <text
                x={label.layout.x}
                y={label.layout.y}
                text-anchor={label.layout.textAnchor}
                dominant-baseline={label.layout.dominantBaseline}
                fill={label.color}
                class={label.class}
                data-kamod-chart-value-label=""
              >
                {label.content}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
};
