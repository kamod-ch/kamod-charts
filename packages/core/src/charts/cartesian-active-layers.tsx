import type { ComponentChildren } from "preact";
import { useMemo } from "preact/hooks";
import { useChartMotionContext } from "../animation/slots";
import type { ChartCartesianScaleKind, ChartInteraction, DataAccessor } from "../core";
import { normalizeAccessor, useChartContext } from "../core";
import { Crosshair, LiveRegion, Tooltip } from "../primitives";
import type { NumericDomain } from "../scales";
import { projectActiveDatum, type CartesianActivePoint } from "./cartesian-interaction";
import { createCartesianScales } from "../series/cartesian";
import { getSeriesId } from "./series-identity";
import { resolveTooltipOptions } from "./tooltip-options";
import type { CartesianPointerPlot } from "./use-cartesian-pointer-state";
import {
  createChartDateFormatter,
  createChartNumberFormatter,
  useChartFormat,
} from "../formatting/chart-format-context";
import type {
  CartesianTooltipContext,
  CartesianTooltipMode,
  CartesianTooltipOptions,
  CartesianTooltipSeriesValue,
  CartesianSeriesConfig,
  ChartFormatOptions,
  ScatterPointContext,
} from "./types";
import type { StackSeries } from "../series/stack";
import type { ChartXViewportDomain } from "./x-viewport";
import { buildStackLayers, getStackedSeriesValueFromLayers } from "../series/stacked-line-points";

type ActiveLayersProps<TDatum> = {
  activeIndex: number | null;
  activeSeries?: CartesianSeriesConfig<TDatum>;
  visibleSeries: readonly CartesianSeriesConfig<TDatum>[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ChartCartesianScaleKind;
  xDomain?: ChartXViewportDomain;
  yDomain: NumericDomain;
  yScale?: "linear" | "log";
  logBase?: number;
  tooltip?: boolean | CartesianTooltipOptions<TDatum>;
  defaultMode: CartesianTooltipMode;
  activePoint?: CartesianActivePoint | null;
  pointerPlot?: CartesianPointerPlot | null;
  stacked?: boolean;
  stackSeries?: readonly StackSeries<TDatum>[];
  stackBounds?: (seriesId: string, index: number) => { start: number; end: number } | null;
  scatterPoint?: ScatterPointContext<TDatum> | null;
  scatterPlotPosition?: { plotX: number; plotY: number } | null;
  format?: ChartFormatOptions;
};

const clampPlotCoord = (value: number, max: number): number => Math.min(Math.max(value, 0), max);

const missingValue = "–";

const formatDefaultXLabel = (
  value: string | number | Date | null,
  dateFormatter: Intl.DateTimeFormat,
  numberFormatter: Intl.NumberFormat,
): string | null => {
  if (value == null) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : dateFormatter.format(value);
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? numberFormatter.format(value) : null;
  }

  return String(value);
};

const formatDefaultValue = (value: number | null, numberFormatter: Intl.NumberFormat): string => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return missingValue;
  }

  return numberFormatter.format(value);
};

const toAnnouncementText = (value: ComponentChildren, fallback: string): string => {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (typeof value === "boolean") {
    return String(value);
  }

  return fallback;
};

const displayedSeriesValues = <TDatum,>(
  seriesValues: readonly CartesianTooltipSeriesValue<TDatum>[],
  seriesId: string,
  mode: CartesianTooltipMode,
): readonly CartesianTooltipSeriesValue<TDatum>[] => {
  if (mode !== "nearest") {
    return seriesValues;
  }

  const selected = seriesValues.filter((entry) => entry.id === seriesId);
  return selected.length > 0 ? selected : seriesValues;
};

const useActiveInteraction = <TDatum,>({
  activeIndex,
  activeSeries,
  visibleSeries,
  xKey,
  xScale,
  xDomain,
  yDomain,
  yScale,
  logBase,
  activePoint: activePointOverride,
  pointerPlot,
  tooltip,
  defaultMode,
  stacked = false,
  stackSeries = [],
  stackBounds,
  scatterPoint = null,
  scatterPlotPosition = null,
  format: formatOverride,
}: ActiveLayersProps<TDatum>): {
  interaction: ChartInteraction<TDatum> | null;
  plotInteraction: ChartInteraction<TDatum> | null;
  context: CartesianTooltipContext<TDatum> | null;
} => {
  const { data, plotArea } = useChartContext<TDatum>();
  const formatOptions = useChartFormat(formatOverride);
  const numberFormatter = useMemo(
    () => createChartNumberFormatter(formatOptions),
    [formatOptions.locale, formatOptions.number, formatOptions.timeZone],
  );
  const dateFormatter = useMemo(
    () => createChartDateFormatter(formatOptions),
    [formatOptions.locale, formatOptions.timeZone],
  );
  const stackLayers = useMemo(
    () => (stacked && stackSeries.length > 0 ? buildStackLayers(data, stackSeries) : null),
    [data, stacked, stackSeries],
  );
  const scaleValueKey = stacked ? stackSeries[0]?.value : activeSeries?.key;
  const activeScales = useMemo(() => {
    if (scaleValueKey == null || plotArea.width <= 0 || plotArea.height <= 0) {
      return null;
    }

    return createCartesianScales({
      data,
      xKey,
      yKey: scaleValueKey,
      xScale,
      xDomain,
      yDomain,
      yScale,
      logBase,
      xRange: [0, plotArea.width],
      yRange: [plotArea.height, 0],
    });
  }, [
    data,
    logBase,
    plotArea.height,
    plotArea.width,
    scaleValueKey,
    xDomain,
    xKey,
    xScale,
    yDomain,
    yScale,
  ]);
  const tooltipMode = resolveTooltipOptions(tooltip, defaultMode)?.mode ?? defaultMode;
  const useSmoothPointer = pointerPlot != null && tooltipMode === "axis";
  const activeDatum = activeIndex == null ? undefined : data[activeIndex];
  const activeValue =
    activeDatum && activeSeries && activeIndex != null
      ? normalizeAccessor(activeSeries.key)(activeDatum, activeIndex)
      : null;
  const activePoint =
    activePointOverride !== undefined
      ? activePointOverride
      : scatterPlotPosition
        ? {
            plotX: scatterPlotPosition.plotX,
            plotY: scatterPlotPosition.plotY,
            surfaceX: plotArea.x + scatterPlotPosition.plotX,
            surfaceY: plotArea.y + scatterPlotPosition.plotY,
          }
        : activeIndex == null || !activeSeries || !activeScales || activeDatum == null
          ? null
          : projectActiveDatum({
              datum: activeDatum,
              index: activeIndex,
              xKey,
              yValue:
                stacked && stackLayers
                  ? (getStackedSeriesValueFromLayers(
                      stackLayers,
                      stackSeries,
                      getSeriesId(activeSeries, Math.max(visibleSeries.indexOf(activeSeries), 0)),
                      activeIndex,
                    )?.y1 ?? Number.NaN)
                  : typeof activeValue === "number"
                    ? activeValue
                    : Number.NaN,
              xScale: activeScales.xScale,
              yScale: activeScales.yScale,
              plotOffsetX: plotArea.x,
              plotOffsetY: plotArea.y,
            });

  const readX = normalizeAccessor(xKey ?? ((_datum: TDatum, index: number) => index));
  const xValue =
    activeDatum && activeIndex != null ? (readX(activeDatum, activeIndex) ?? null) : null;
  const xLabel = formatDefaultXLabel(xValue, dateFormatter, numberFormatter);

  const seriesValues: CartesianTooltipSeriesValue<TDatum>[] =
    activeDatum && activeIndex != null
      ? visibleSeries.map((entry, seriesIndex) => {
          const raw = normalizeAccessor(entry.key)(activeDatum, activeIndex);
          const seriesId = getSeriesId(entry, seriesIndex);
          const stackPoint =
            stacked && stackLayers
              ? getStackedSeriesValueFromLayers(stackLayers, stackSeries, seriesId, activeIndex)
              : null;
          const bounds = stackBounds?.(seriesId, activeIndex) ?? null;

          const numeric = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
          return {
            id: seriesId,
            label: entry.label ?? seriesId,
            color: entry.color,
            value: numeric,
            displayValue: entry.valueFormat ? entry.valueFormat(numeric) : undefined,
            series: entry,
            ...(stackPoint
              ? { stackStart: stackPoint.y0, stackEnd: stackPoint.y1 }
              : bounds
                ? {
                    stackStart: bounds.start,
                    stackEnd: bounds.end,
                    announceStackBounds: true,
                  }
                : {}),
          };
        })
      : [];

  if (!activeDatum || !activeSeries || !activePoint || activeIndex == null) {
    return { interaction: null, plotInteraction: null, context: null };
  }

  const seriesId = getSeriesId(activeSeries, Math.max(visibleSeries.indexOf(activeSeries), 0));
  const plotX = useSmoothPointer
    ? clampPlotCoord(pointerPlot.plotX, plotArea.width)
    : activePoint.plotX;
  const plotY = useSmoothPointer
    ? clampPlotCoord(pointerPlot.plotY, plotArea.height)
    : activePoint.plotY;
  const surfaceX = useSmoothPointer ? plotArea.x + plotX : activePoint.surfaceX;
  const surfaceY = useSmoothPointer ? plotArea.y + plotY : activePoint.surfaceY;

  const interaction: ChartInteraction<TDatum> = {
    datum: activeDatum,
    seriesId,
    label: activeSeries.label,
    index: activeIndex,
    value: typeof activeValue === "number" ? activeValue : null,
    x: surfaceX,
    y: surfaceY,
  };

  return {
    interaction,
    plotInteraction: { ...interaction, x: plotX, y: plotY },
    context: {
      datum: activeDatum,
      index: activeIndex,
      xValue,
      xLabel,
      seriesId,
      seriesLabel: activeSeries.label,
      seriesValues,
      x: surfaceX,
      y: surfaceY,
      ...(scatterPoint ? { scatterPoint } : {}),
    },
  };
};

const formatScatterSeriesValue = (
  value: number | null,
  scatterPoint: ScatterPointContext<unknown> | null | undefined,
  numberFormatter: Intl.NumberFormat,
): string => {
  const formattedValue = formatDefaultValue(value, numberFormatter);
  if (
    scatterPoint?.sizeValue == null ||
    typeof scatterPoint.sizeValue !== "number" ||
    !Number.isFinite(scatterPoint.sizeValue)
  ) {
    return formattedValue;
  }

  return `${formattedValue} · ${numberFormatter.format(scatterPoint.sizeValue)}`;
};

const resolveScatterTooltipRow = <TDatum,>(
  series: CartesianTooltipSeriesValue<TDatum>,
  scatterPoint: ScatterPointContext<TDatum> | null | undefined,
  numberFormatter: Intl.NumberFormat,
): { label: string; color?: string; value: string } => ({
  label: scatterPoint?.categoryLabel ?? series.label,
  color: scatterPoint?.categoryLabel ? scatterPoint.color : series.color,
  value: formatScatterSeriesValue(series.value, scatterPoint, numberFormatter),
});

const localizedSeriesValue = <TDatum,>(
  series: CartesianTooltipSeriesValue<TDatum>,
): string | null => {
  if (series.displayValue === undefined) {
    return null;
  }
  return series.displayValue === "" ? missingValue : series.displayValue;
};

const resolveFormattedChild = (
  formatted: ComponentChildren | null | undefined,
  fallback: string,
): ComponentChildren => (formatted == null ? fallback : formatted);

const DefaultTooltipContent = <TDatum,>({
  context,
  options,
  numberFormatter,
}: {
  context: CartesianTooltipContext<TDatum>;
  options: CartesianTooltipOptions<TDatum>;
  numberFormatter: Intl.NumberFormat;
}) => {
  const mode = options.mode ?? "axis";
  const rows = displayedSeriesValues(context.seriesValues, context.seriesId, mode);
  const formattedLabel = options.formatLabel
    ? resolveFormattedChild(options.formatLabel(context.xValue, context), missingValue)
    : context.xLabel;
  const AnimatedNumber = useChartMotionContext().slots.AnimatedNumber;

  return (
    <div data-kamod-chart-tooltip-content="">
      {formattedLabel ? <div data-kamod-chart-tooltip-label="">{formattedLabel}</div> : null}
      {rows.map((series) => {
        const row = resolveScatterTooltipRow(series, context.scatterPoint, numberFormatter);
        const localized = localizedSeriesValue(series);
        const formattedValue = options.formatValue ? (
          resolveFormattedChild(options.formatValue(series.value, context), missingValue)
        ) : localized != null ? (
          localized
        ) : AnimatedNumber && context.scatterPoint?.sizeValue == null ? (
          <AnimatedNumber value={series.value} />
        ) : (
          row.value
        );

        return (
          <div key={series.id} data-kamod-chart-tooltip-row="">
            <span
              aria-hidden="true"
              data-kamod-chart-tooltip-swatch=""
              style={{ background: row.color ?? "currentColor" }}
            />
            <span>
              {row.label}: {formattedValue}
              {series.announceStackBounds && series.stackStart != null && series.stackEnd != null
                ? ` [${numberFormatter.format(series.stackStart)}–${numberFormatter.format(series.stackEnd)}]`
                : null}
            </span>
          </div>
        );
      })}
    </div>
  );
};

const announceTooltip = <TDatum,>(
  context: CartesianTooltipContext<TDatum>,
  options: CartesianTooltipOptions<TDatum>,
  numberFormatter: Intl.NumberFormat,
): string => {
  const mode = options.mode ?? "axis";
  const rows = displayedSeriesValues(context.seriesValues, context.seriesId, mode);
  const formattedLabel = options.formatLabel
    ? resolveFormattedChild(options.formatLabel(context.xValue, context), missingValue)
    : context.xLabel;
  const labelText = formattedLabel
    ? toAnnouncementText(formattedLabel, context.xLabel ?? missingValue)
    : null;
  const rowText = rows
    .map((series) => {
      const row = resolveScatterTooltipRow(series, context.scatterPoint, numberFormatter);
      const localized = localizedSeriesValue(series);
      const formattedValue = options.formatValue
        ? resolveFormattedChild(options.formatValue(series.value, context), missingValue)
        : (localized ?? row.value);
      return `${row.label}: ${toAnnouncementText(formattedValue, row.value)}`;
    })
    .join(", ");

  return labelText ? `${labelText}: ${rowText}` : rowText;
};

export const CartesianActiveCrosshair = <TDatum,>(props: ActiveLayersProps<TDatum>) => {
  const { plotInteraction } = useActiveInteraction(props);
  if (!resolveTooltipOptions(props.tooltip, props.defaultMode)) {
    return null;
  }
  return <Crosshair interaction={plotInteraction} />;
};

export const CartesianActiveOverlay = <TDatum,>(props: ActiveLayersProps<TDatum>) => {
  const { interaction, context } = useActiveInteraction(props);
  const options = resolveTooltipOptions(props.tooltip, props.defaultMode);
  const formatOptions = useChartFormat(props.format);
  const numberFormatter = useMemo(
    () => createChartNumberFormatter(formatOptions),
    [formatOptions.locale, formatOptions.number, formatOptions.timeZone],
  );

  return (
    <>
      {options && context ? (
        <Tooltip interaction={interaction} placement={options.placement} offset={options.offset}>
          {() =>
            options.render ? (
              options.render(context)
            ) : (
              <DefaultTooltipContent
                context={context}
                options={options}
                numberFormatter={numberFormatter}
              />
            )
          }
        </Tooltip>
      ) : null}
      <LiveRegion
        interaction={interaction}
        format={() =>
          context && options ? announceTooltip(context, options, numberFormatter) : ""
        }
      />
    </>
  );
};
