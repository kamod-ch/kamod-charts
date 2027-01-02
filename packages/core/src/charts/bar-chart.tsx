import { useMemo, useState } from "preact/hooks";
import { useChartMotionContext } from "../animation/slots";
import { XAxis, YAxis } from "../axes";
import { xTickLabelsCollide } from "../axes/tick-collision";
import { Chart, normalizeAccessor, resolveChartSize, useChartContext } from "../core";
import type { ChartSvgProps } from "../core/chart-svg-props";
import { createChartKeyboardHandler } from "../interaction";
import { Grid, Legend, ReferenceArea, ReferenceLine } from "../primitives";
import { inferGroupedDomain, inferStackedDomain } from "../series";
import { barStackGroupsFor, domainForBarStackGroups } from "./stack-groups";
import { CartesianActiveCrosshair, CartesianActiveOverlay } from "./cartesian-active-layers";
import type { CartesianActivePoint } from "./cartesian-interaction";
import { calculatePlotArea, readChartPlotArea } from "../core/chart-layout";
import { resolvePlotAreaFromSize } from "./cartesian-interaction";
import {
  findDefinedBar,
  hitTestBars,
  resolveBarGeometry,
  stepDefinedBar,
  type BarGeometry,
} from "./bar-geometry";
import { BarMarks as StaticBarMarks, useSharedBarGeometry } from "./bar-marks";
import { resolveBarReferenceAreaProps } from "./bar-reference-area";
import { resolvePointerPlot } from "./chart-pointer";
import {
  isCartesianLegendInteractive,
  reportBarViewportIgnored,
  stampSeriesIdentity,
  useControlledHiddenSeries,
} from "./cartesian-controlled";
import { getSeriesId } from "./series-identity";
import { isTooltipEnabled, resolveTooltipOptions } from "./tooltip-options";
import { useCartesianIntlAxisTicks } from "./cartesian-axis-formatters";
import { cartesianAxisCollisionProps } from "./cartesian-axis-props";
import { CartesianChartFrame } from "./cartesian-chart-frame";
import { resolveCartesianEmptyState } from "./cartesian-empty-state";
import { resolveHorizontalBarMargin } from "./horizontal-bar-margin";
import {
  resolveVerticalBarValueLabelMargin,
  resolveVerticalBarValueLabelSides,
} from "./vertical-bar-value-label-margin";
import type { BarChartProps } from "./types";

export const BarChart = <TDatum,>({
  data,
  xKey,
  xScale = "band",
  series,
  width,
  height,
  initialWidth,
  responsive,
  aspectRatio,
  title,
  description,
  id,
  showGrid = false,
  showLegend = false,
  tooltip = false,
  orientation = "vertical",
  stacked = false,
  grouped = true,
  radius = 0,
  minBarSize = 0,
  maxBarSize,
  valueLabels = false,
  referenceLines = [],
  referenceAreas = [],
  onBarClick,
  animate,
  yDomain: yDomainProp,
  margin,
  class: className,
  style: styleProp,
  emptyContent,
  format,
  activeIndex: controlledActiveIndex,
  onActiveChange,
  hiddenSeriesIds: controlledHiddenSeriesIds,
  onHiddenSeriesChange,
  xDomain: xDomainProp,
  yAutoscale,
  xViewportInteraction,
  plotForeground,
  legend,
  svgRef,
  svgProps,
  defs,
  clipPlotArea,
  tickCollision,
  maxTickLabelLength,
  maxTickLabelWidth,
  tickRotation,
}: BarChartProps<TDatum>) => {
  const motion = useChartMotionContext();
  const BarMarks = (motion.slots.BarMarks ?? StaticBarMarks) as typeof StaticBarMarks;
  const { hiddenSeries, toggle: toggleHiddenSeries } = useControlledHiddenSeries(
    controlledHiddenSeriesIds,
    onHiddenSeriesChange,
  );
  reportBarViewportIgnored({
    xDomain: xDomainProp,
    yAutoscale,
    xViewportInteraction,
  });
  const stampedSeries = useMemo(() => stampSeriesIdentity(series), [series]);
  const visibleSeries = useMemo(
    () =>
      stampedSeries
        .filter(({ entry }) => !entry.hidden && !hiddenSeries.includes(entry.id))
        .map(({ entry }) => entry),
    [hiddenSeries, stampedSeries],
  );
  const [internalActiveIndex, setInternalActiveIndex] = useState<number | null>(null);
  const activeIndex =
    controlledActiveIndex !== undefined ? controlledActiveIndex : internalActiveIndex;
  const setActiveIndex = (index: number | null) => {
    if (controlledActiveIndex === undefined) {
      setInternalActiveIndex(index);
    }
  };
  const [activeSeriesIndex, setActiveSeriesIndex] = useState(0);
  const stackSeries = useMemo(
    () =>
      visibleSeries.map((entry) => ({
        id: entry.id,
        value: entry.key,
      })),
    [visibleSeries],
  );
  const stackPlan = useMemo(() => {
    const diagnosed = barStackGroupsFor(
      stampedSeries.map(({ entry }) => ({
        id: entry.id,
        stackId: entry.stackId,
        unit: entry.unit,
      })),
      stacked,
    );
    const visible = barStackGroupsFor(
      visibleSeries.map((entry) => ({
        id: entry.id,
        stackId: entry.stackId,
        unit: entry.unit,
      })),
      stacked,
    );
    return { error: diagnosed.error ?? visible.error, groups: visible.groups };
  }, [stacked, stampedSeries, visibleSeries]);
  const inferredYDomain = useMemo(
    () =>
      stackPlan.groups
        ? domainForBarStackGroups(data, visibleSeries, stackPlan.groups)
        : stacked
          ? inferStackedDomain(data, stackSeries)
          : inferGroupedDomain(data, stackSeries),
    [data, stackPlan.groups, stacked, stackSeries, visibleSeries],
  );
  const yDomain = yDomainProp ?? inferredYDomain;
  const isHorizontal = orientation === "horizontal";
  const resolvedSeriesIndex =
    visibleSeries.length === 0 ? 0 : Math.min(activeSeriesIndex, visibleSeries.length - 1);
  const activeSeries = visibleSeries[resolvedSeriesIndex];
  const tooltipEnabled = isTooltipEnabled(tooltip);
  const tooltipOptions = resolveTooltipOptions(tooltip, "nearest");
  const fallbackWidth = width ?? initialWidth ?? 640;
  const chartHeight = resolveChartSize({
    width,
    height,
    initialWidth,
    responsive,
    aspectRatio,
  }).height;
  const { xTickFormatter, yTickFormatter } = useCartesianIntlAxisTicks(format, xScale);
  const categoryLabels = useMemo(() => {
    const readX = normalizeAccessor(xKey ?? ((_datum: TDatum, index: number) => index));
    return data.map((datum, index) => {
      const raw = readX(datum, index);
      if (
        xTickFormatter &&
        (typeof raw === "string" || typeof raw === "number" || raw instanceof Date)
      ) {
        return xTickFormatter(raw, index);
      }
      return String(raw ?? "");
    });
  }, [data, xKey, xTickFormatter]);
  const valueLabelSides = useMemo(
    () =>
      isHorizontal
        ? { positive: false, negative: false }
        : resolveVerticalBarValueLabelSides({
            data,
            series: visibleSeries,
            valueLabels,
          }),
    [data, isHorizontal, valueLabels, visibleSeries],
  );
  const chartMargin = (size: { width: number; height: number }) => {
    if (isHorizontal) {
      return resolveHorizontalBarMargin({ size, margin, labels: categoryLabels });
    }
    const resolved = resolveVerticalBarValueLabelMargin({
      margin,
      outsidePositive: valueLabelSides.positive,
      outsideNegative: valueLabelSides.negative,
    });
    const categoryCollision = tickCollision ?? (isHorizontal ? undefined : "rotate");
    if (categoryCollision !== "rotate" || tickRotation || margin?.bottom != null) {
      return resolved;
    }
    const plotWidth = Math.max(0, size.width - resolved.left - resolved.right);
    const step = categoryLabels.length > 0 ? plotWidth / categoryLabels.length : plotWidth;
    const ticks = categoryLabels.map((labelText, index) => ({
      position: step * (index + 0.5),
      labelText,
    }));
    return xTickLabelsCollide(ticks, maxTickLabelWidth)
      ? { ...resolved, bottom: Math.max(resolved.bottom, 72) }
      : resolved;
  };
  const layoutMargin = useMemo(
    () => chartMargin({ width: fallbackWidth, height: chartHeight }),
    [
      categoryLabels,
      chartHeight,
      fallbackWidth,
      isHorizontal,
      margin,
      maxTickLabelWidth,
      tickCollision,
      tickRotation,
      valueLabelSides.negative,
      valueLabelSides.positive,
    ],
  );
  const layoutPlot = useMemo(
    () => calculatePlotArea({ width: fallbackWidth, height: chartHeight }, layoutMargin),
    [chartHeight, fallbackWidth, layoutMargin],
  );
  const cachedBars = useMemo(
    () =>
      resolveBarGeometry({
        data,
        series: visibleSeries,
        xKey,
        yDomain,
        stacked,
        grouped,
        stackGroups: stackPlan.groups ?? undefined,
        horizontal: isHorizontal,
        minBarSize,
        maxBarSize,
        plotWidth: layoutPlot.width,
        plotHeight: layoutPlot.height,
      }),
    [
      data,
      grouped,
      isHorizontal,
      layoutPlot,
      maxBarSize,
      minBarSize,
      stacked,
      stackPlan.groups,
      visibleSeries,
      xKey,
      yDomain,
    ],
  );
  const barsForPlot = (plotWidth: number, plotHeight: number) =>
    plotWidth === layoutPlot.width && plotHeight === layoutPlot.height
      ? cachedBars
      : resolveBarGeometry({
          data,
          series: visibleSeries,
          xKey,
          yDomain,
          stacked,
          grouped,
          stackGroups: stackPlan.groups ?? undefined,
          horizontal: isHorizontal,
          minBarSize,
          maxBarSize,
          plotWidth,
          plotHeight,
        });

  const activateBar = (
    bar: BarGeometry<TDatum> | null,
    source: "pointer" | "keyboard" = "pointer",
  ) => {
    if (!bar) {
      setActiveIndex(null);
      onActiveChange?.({
        activeIndex: null,
        activeSeriesId: null,
        source,
      });
      return;
    }
    setActiveIndex(bar.index);
    setActiveSeriesIndex(bar.seriesIndex);
    const seriesId = visibleSeries[bar.seriesIndex]?.id ?? "";
    onActiveChange?.({
      activeIndex: bar.index,
      activeSeriesId: seriesId,
      source,
    });
  };

  const chartStyle =
    typeof styleProp === "string"
      ? styleProp
      : {
          ...styleProp,
          ...(tooltipEnabled ? { cursor: "crosshair" } : {}),
          touchAction: "pan-y",
        };
  const axisCollision = cartesianAxisCollisionProps({
    tickCollision: tickCollision ?? (isHorizontal ? undefined : "rotate"),
    maxTickLabelLength,
    maxTickLabelWidth,
    tickRotation,
  });
  const axisCollisionY = {
    tickCollision,
    maxTickLabelLength,
    maxTickLabelWidth,
  };
  const horizontalValueAxisCollision =
    isHorizontal && tickCollision == null ? { tickCollision: "hide" as const } : axisCollisionY;

  if (stackPlan.error) {
    throw new Error(stackPlan.error);
  }

  return (
    <CartesianChartFrame format={format}>
      <Chart
        data={data}
        xKey={xKey}
        xScale={xScale}
        width={width}
        height={height}
        initialWidth={initialWidth}
        responsive={responsive}
        aspectRatio={aspectRatio}
        margin={chartMargin}
        class={className}
        title={title}
        description={description}
        id={id}
        emptyState={resolveCartesianEmptyState(emptyContent)}
        tabIndex={0}
        style={chartStyle}
        svgRef={svgRef}
        svgProps={
          {
            ...(typeof svgProps === "object" && svgProps ? svgProps : {}),
            onPointerCancel: (event) => {
              if (typeof svgProps === "object" && svgProps) {
                svgProps.onPointerCancel?.(event);
              }
              if (tooltipEnabled) {
                activateBar(null, "pointer");
              }
            },
          } satisfies ChartSvgProps
        }
        defs={defs}
        clipPlotArea={clipPlotArea}
        onPointerMove={
          tooltipEnabled
            ? (event) => {
                const { plot, position } = resolvePointerPlot(event, fallbackWidth, chartHeight);
                const bars = barsForPlot(plot.width, plot.height);
                const hit = hitTestBars(
                  bars,
                  position.plotX,
                  position.plotY,
                  tooltipOptions?.mode ?? "nearest",
                  isHorizontal,
                );
                if (hit) {
                  activateBar(hit);
                }
              }
            : undefined
        }
        onPointerLeave={tooltipEnabled ? () => activateBar(null, "pointer") : undefined}
        onKeyDown={(event) => {
          const plot =
            readChartPlotArea(event.currentTarget) ??
            resolvePlotAreaFromSize(width ?? fallbackWidth, chartHeight);
          createChartKeyboardHandler({
            pointCount: data.length,
            seriesCount: Math.max(visibleSeries.length, 1),
            activeIndex: activeIndex ?? 0,
            activeSeriesIndex: resolvedSeriesIndex,
            onChange: (state) => {
              const bars = barsForPlot(plot.width, plot.height);
              const stepped = stepDefinedBar(
                bars,
                state.activeIndex,
                state.activeSeriesIndex,
                state.activeIndex - (activeIndex ?? 0),
                state.activeSeriesIndex - resolvedSeriesIndex,
                data.length,
                visibleSeries.length,
              );
              if (!stepped) {
                activateBar(null, "keyboard");
                return;
              }
              setActiveSeriesIndex(stepped.seriesIndex);
              activateBar(
                findDefinedBar(bars, stepped.index, stepped.seriesIndex) ?? null,
                "keyboard",
              );
            },
            onSelect: (state) => {
              if (!onBarClick || !activeSeries) {
                return;
              }
              const bars = barsForPlot(plot.width, plot.height);
              const bar = findDefinedBar(bars, state.activeIndex, state.activeSeriesIndex);
              if (bar && bar.value != null) {
                onBarClick(bar.datum, bar.seriesId, bar.index, bar.value);
              }
            },
            onEscape: () => activateBar(null, "keyboard"),
          })(event);
        }}
        overlay={
          <>
            {showLegend ? (
              <Legend
                items={series.map((entry, index) => {
                  const seriesId = getSeriesId(entry, index);
                  return {
                    id: seriesId,
                    label: entry.label,
                    color: entry.color ?? `var(--chart-${(index % 4) + 1})`,
                    hidden: hiddenSeries.includes(seriesId),
                  };
                })}
                onToggle={
                  isCartesianLegendInteractive(legend)
                    ? (seriesId) => {
                        const activeId = activeSeries?.id ?? null;
                        toggleHiddenSeries(seriesId);
                        if (activeId === seriesId && !hiddenSeries.includes(seriesId)) {
                          setActiveIndex(null);
                        }
                      }
                    : undefined
                }
              />
            ) : null}
            <BarActiveLayers
              data={data}
              xKey={xKey}
              visibleSeries={visibleSeries}
              yDomain={yDomain}
              stacked={stacked}
              grouped={grouped}
              stackGroups={stackPlan.groups ?? undefined}
              horizontal={isHorizontal}
              minBarSize={minBarSize}
              maxBarSize={maxBarSize}
              geometry={cachedBars}
              geometryPlot={layoutPlot}
              activeIndex={activeIndex}
              activeSeries={activeSeries}
              resolvedSeriesIndex={resolvedSeriesIndex}
              tooltip={tooltip}
              format={format}
            />
          </>
        }
        plotLayers={{
          clipped: (
            <>
              {referenceAreas.map((area, index) => (
                <ReferenceArea
                  key={area.id ?? `reference-area-${index}`}
                  {...resolveBarReferenceAreaProps(area, {
                    xKey,
                    xScale,
                    yDomain,
                    horizontal: isHorizontal,
                  })}
                  showLabel={false}
                />
              ))}
              {showGrid ? (
                isHorizontal ? (
                  <Grid xScale="linear" xDomain={yDomain} yKey={xKey} yScale={xScale} />
                ) : (
                  <Grid xKey={xKey} xScale={xScale} yDomain={yDomain} />
                )
              ) : null}
              <BarMarks
                data={data}
                xKey={xKey}
                series={visibleSeries}
                yDomain={yDomain}
                stacked={stacked}
                grouped={grouped}
                stackGroups={stackPlan.groups ?? undefined}
                horizontal={isHorizontal}
                radius={radius}
                minBarSize={minBarSize}
                maxBarSize={maxBarSize}
                valueLabels={valueLabels}
                activeIndex={activeIndex}
                activeSeriesIndex={resolvedSeriesIndex}
                onBarClick={onBarClick}
                geometry={cachedBars}
                geometryPlot={layoutPlot}
                {...(animate === undefined ? {} : { animate })}
              />
            </>
          ),
          foreground: (
            <>
              {referenceAreas.map((area, index) => (
                <ReferenceArea
                  key={`label-${area.id ?? `reference-area-${index}`}`}
                  {...resolveBarReferenceAreaProps(area, {
                    xKey,
                    xScale,
                    yDomain,
                    horizontal: isHorizontal,
                  })}
                  showArea={false}
                />
              ))}
              <BarActiveCrosshair
                data={data}
                xKey={xKey}
                visibleSeries={visibleSeries}
                yDomain={yDomain}
                stacked={stacked}
                grouped={grouped}
                stackGroups={stackPlan.groups ?? undefined}
                horizontal={isHorizontal}
                minBarSize={minBarSize}
                maxBarSize={maxBarSize}
                geometry={cachedBars}
                geometryPlot={layoutPlot}
                activeIndex={activeIndex}
                activeSeries={activeSeries}
                resolvedSeriesIndex={resolvedSeriesIndex}
                tooltip={tooltip}
              />
              {plotForeground}
            </>
          ),
          axes: (
            <>
              {isHorizontal ? (
                <>
                  <XAxis
                    scale="linear"
                    domain={yDomain}
                    tickFormatter={yTickFormatter}
                    {...horizontalValueAxisCollision}
                  />
                  <YAxis
                    dataKey={xKey}
                    scale={xScale}
                    tickFormatter={xTickFormatter}
                    {...axisCollisionY}
                  />
                </>
              ) : (
                <>
                  <XAxis
                    dataKey={xKey}
                    scale={xScale}
                    tickFormatter={xTickFormatter}
                    tickLabelOffset={valueLabelSides.negative ? 26 : undefined}
                    {...axisCollision}
                  />
                  <YAxis domain={yDomain} tickFormatter={yTickFormatter} {...axisCollisionY} />
                </>
              )}
              {referenceLines.map((line, index) => (
                <ReferenceLine
                  key={index}
                  x={line.x}
                  y={line.y}
                  label={line.label}
                  color={line.color}
                  yKey={line.yKey}
                  xKey={xKey}
                  xScale={isHorizontal ? "linear" : xScale}
                  xDomain={isHorizontal ? yDomain : undefined}
                  yScale={isHorizontal ? xScale : "linear"}
                  yDomain={isHorizontal ? undefined : yDomain}
                />
              ))}
            </>
          ),
        }}
      />
    </CartesianChartFrame>
  );
};

type BarActiveProps<TDatum> = {
  data: readonly TDatum[];
  xKey?: BarChartProps<TDatum>["xKey"];
  visibleSeries: readonly BarChartProps<TDatum>["series"][number][];
  yDomain: readonly [number, number];
  stacked: boolean;
  grouped: boolean;
  stackGroups?: ReturnType<typeof barStackGroupsFor>["groups"];
  horizontal: boolean;
  minBarSize: number;
  maxBarSize?: number;
  geometry: readonly BarGeometry<TDatum>[];
  geometryPlot: { width: number; height: number };
  activeIndex: number | null;
  activeSeries?: BarChartProps<TDatum>["series"][number];
  resolvedSeriesIndex: number;
  tooltip: BarChartProps<TDatum>["tooltip"];
  format?: BarChartProps<TDatum>["format"];
};

const useBarActivePoint = <TDatum,>(props: BarActiveProps<TDatum>): CartesianActivePoint | null => {
  const { plotArea } = useChartContext<TDatum>();
  const bars = useSharedBarGeometry(
    {
      data: props.data,
      series: props.visibleSeries,
      xKey: props.xKey,
      yDomain: props.yDomain,
      stacked: props.stacked,
      grouped: props.grouped,
      stackGroups: props.stackGroups ?? undefined,
      horizontal: props.horizontal,
      minBarSize: props.minBarSize,
      maxBarSize: props.maxBarSize,
      plotWidth: plotArea.width,
      plotHeight: plotArea.height,
    },
    props.geometry,
    props.geometryPlot,
  );
  if (props.activeIndex == null || !props.activeSeries) {
    return null;
  }

  const bar = findDefinedBar(bars, props.activeIndex, props.resolvedSeriesIndex);
  if (!bar) {
    return null;
  }

  const categoryX = props.horizontal ? bar.anchorX : bar.categoryCenter;
  const categoryY = props.horizontal ? bar.categoryCenter : bar.anchorY;
  return {
    plotX: categoryX,
    plotY: categoryY,
    surfaceX: plotArea.x + categoryX,
    surfaceY: plotArea.y + categoryY,
  };
};

const BarActiveLayers = <TDatum,>(props: BarActiveProps<TDatum>) => {
  const activePoint = useBarActivePoint(props);
  return (
    <CartesianActiveOverlay
      activeIndex={props.activeIndex}
      activeSeries={props.activeSeries}
      visibleSeries={props.visibleSeries}
      xKey={props.xKey}
      xScale="band"
      yDomain={props.yDomain}
      tooltip={props.tooltip}
      defaultMode="nearest"
      activePoint={activePoint}
      stackBounds={
        props.stackGroups
          ? (seriesId, index) => {
              const bar = props.geometry.find(
                (entry) => entry.seriesId === seriesId && entry.index === index && entry.defined,
              );
              return bar ? { start: bar.valueStart, end: bar.valueEnd } : null;
            }
          : undefined
      }
    />
  );
};

const BarActiveCrosshair = <TDatum,>(props: BarActiveProps<TDatum>) => {
  const activePoint = useBarActivePoint(props);
  return (
    <CartesianActiveCrosshair
      activeIndex={props.activeIndex}
      activeSeries={props.activeSeries}
      visibleSeries={props.visibleSeries}
      xKey={props.xKey}
      xScale="band"
      yDomain={props.yDomain}
      tooltip={props.tooltip}
      defaultMode="nearest"
      activePoint={activePoint}
    />
  );
};
