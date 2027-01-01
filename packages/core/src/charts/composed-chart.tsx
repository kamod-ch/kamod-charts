import { useMemo, useState } from "preact/hooks";
import { DataTable } from "../accessibility";
import { useChartMotionContext } from "../animation/slots";
import { XAxis, YAxis } from "../axes";
import { Chart, resolveChartSize, useChartContext, type DataAccessor } from "../core";
import { createChartKeyboardHandler } from "../interaction";
import { Grid, Legend } from "../primitives";
import { barKey } from "../animation/keys";
import { roundedRectPath } from "./bar-path";
import { BarMarks } from "./bar-marks";
import { useCartesianIntlAxisTicks } from "./cartesian-axis-formatters";
import { cartesianAxisCollisionProps } from "./cartesian-axis-props";
import { CartesianChartFrame } from "./cartesian-chart-frame";
import { resolveCartesianEmptyState } from "./cartesian-empty-state";
import { CartesianActiveCrosshair, CartesianActiveOverlay } from "./cartesian-active-layers";
import { isCartesianLegendInteractive, useControlledHiddenSeries } from "./cartesian-controlled";
import {
  CartesianReferenceClippedLayers,
  CartesianReferenceLineLayers,
  CartesianReferencePointLayers,
} from "./cartesian-reference-layers";
import { getSeriesId } from "./series-identity";
import { isTooltipEnabled } from "./tooltip-options";
import { useCartesianPointerState } from "./use-cartesian-pointer-state";
import type { ChartCartesianScaleKind } from "../core";
import type { ChartSvgProps } from "../core/chart-svg-props";
import { groupSeriesByAxis, resolveComposedYAxes } from "./composed-y-axes";
import { StackGroupSeries } from "./stack-group-series";
import {
  barStackGroupsFor,
  domainForResolvedGroups,
  planStackGroups,
  seriesUseExplicitStacks,
  stackContinuousBarMessage,
} from "./stack-groups";
import { getCartesianPoints, useCartesianScales } from "../series/cartesian";
import { AreaSeries as StaticAreaSeries, LineSeries as StaticLineSeries } from "../series";
import type {
  ComposedAreaSeriesConfig,
  ComposedBarSeriesConfig,
  ComposedChartProps,
  ComposedLineSeriesConfig,
  ComposedSeriesConfig,
} from "./types";

export const composedContinuousBarMessage =
  "[kamod-charts] ComposedChart bar series on a linear or time x axis need a positive barSize in pixels.";

export const composedPointBarMessage =
  '[kamod-charts] ComposedChart bar series need xScale "band", or "linear"/"time" with barSize. A point axis has no bar width.';

const hasBarSize = (entry: { barSize?: number }): boolean =>
  typeof entry.barSize === "number" && Number.isFinite(entry.barSize) && entry.barSize > 0;

export const composedAxisError = <TDatum,>(
  xScale: ChartCartesianScaleKind | undefined,
  series: readonly ComposedSeriesConfig<TDatum>[],
): string | null => {
  const bars = series.filter(
    (entry): entry is ComposedBarSeriesConfig<TDatum> => entry.type === "bar",
  );
  if (bars.length === 0) {
    return null;
  }

  if (xScale === "point") {
    return composedPointBarMessage;
  }

  if ((xScale === "linear" || xScale === "time") && bars.some((entry) => !hasBarSize(entry))) {
    return composedContinuousBarMessage;
  }

  return null;
};

const ContinuousComposedBars = <TDatum,>({
  id,
  dataKey,
  xKey,
  xScale,
  xDomain,
  yDomain,
  color,
  barSize,
}: {
  id: string;
  dataKey: DataAccessor<TDatum, number | null | undefined>;
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale: "linear" | "time";
  xDomain?: ComposedChartProps<TDatum>["xDomain"];
  yDomain: readonly [number, number];
  color: string;
  barSize: number;
}) => {
  const { data, xKey: contextXKey } = useChartContext<TDatum>();
  const resolvedXKey = xKey ?? contextXKey;
  const scales = useCartesianScales({
    xKey: resolvedXKey,
    yKey: dataKey,
    xScale,
    xDomain,
    yDomain,
  });
  const points = useMemo(
    () => getCartesianPoints(data, scales.xScale, scales.yScale, resolvedXKey, dataKey),
    [data, dataKey, resolvedXKey, scales.xScale, scales.yScale],
  );
  const zero = scales.yScale(0 as never) ?? 0;

  return (
    <g data-kamod-chart-bar-series="" data-kamod-chart-series-id={id}>
      {points.map((point) => {
        if (!point.defined || point.x == null || point.y == null) {
          return null;
        }

        const x = point.x - barSize / 2;
        const y = Math.min(zero, point.y);
        const height = Math.abs(point.y - zero);
        const key = barKey(id, String(point.xValue ?? point.index));
        return (
          <path
            key={key}
            d={roundedRectPath(x, y, barSize, height, 0)}
            fill={color}
            data-kamod-chart-bar=""
            data-kamod-chart-key={key}
          />
        );
      })}
    </g>
  );
};

export const ComposedChart = <TDatum,>({
  data,
  xKey,
  xScale,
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
  referenceLines = [],
  referenceAreas = [],
  referencePoints = [],
  referenceSegments = [],
  yDomain: yDomainProp,
  yAxes,
  margin,
  class: className,
  style: styleProp,
  emptyContent,
  format,
  activeIndex: controlledActiveIndex,
  onActiveChange,
  hiddenSeriesIds: controlledHiddenSeriesIds,
  onHiddenSeriesChange,
  legend,
  svgRef,
  svgProps,
  defs,
  clipPlotArea,
  plotForeground,
  tickCollision,
  maxTickLabelLength,
  maxTickLabelWidth,
  tickRotation,
  animate,
  xDomain,
}: ComposedChartProps<TDatum>) => {
  const motion = useChartMotionContext();
  const LineSeries = (motion.slots.LineSeries ?? StaticLineSeries) as typeof StaticLineSeries;
  const AreaSeries = (motion.slots.AreaSeries ?? StaticAreaSeries) as typeof StaticAreaSeries;
  const { hiddenSeries, toggle: toggleHiddenSeries } = useControlledHiddenSeries(
    controlledHiddenSeriesIds,
    onHiddenSeriesChange,
  );
  const visibleEntries = useMemo(
    () =>
      series
        .map((entry, originalIndex) => ({ entry, originalIndex }))
        .filter(
          ({ entry, originalIndex }) =>
            !entry.hidden && !hiddenSeries.includes(getSeriesId(entry, originalIndex)),
        ),
    [hiddenSeries, series],
  );
  const visibleSeries = useMemo(() => visibleEntries.map(({ entry }) => entry), [visibleEntries]);
  const hasBar = series.some((entry) => entry.type === "bar");
  const resolvedXScale = xScale ?? (hasBar ? "band" : "linear");
  const axisError = composedAxisError(resolvedXScale, series);
  const [activeSeriesIndex, setActiveSeriesIndex] = useState(0);
  const tooltipEnabled = isTooltipEnabled(tooltip);
  const fallbackWidth = width ?? initialWidth ?? 640;
  const yAxesResolved = useMemo(() => {
    const resolved = resolveComposedYAxes({
      data,
      series,
      visibleSeries,
      yAxes,
      yDomain: yDomainProp,
      format,
      margin,
      width: fallbackWidth,
      tickCollision,
      referenceAxisIds: [
        ...referenceLines.map((entry) => entry.yAxisId),
        ...referenceAreas.map((entry) => entry.yAxisId),
        ...referencePoints.map((entry) => entry.yAxisId),
        ...referenceSegments.map((entry) => entry.yAxisId),
      ],
    });
    if (resolved.error) {
      return resolved;
    }
    const members = series.map((entry, index) => ({
      id: getSeriesId(entry, index),
      stackId: entry.stackId,
      axisId: entry.yAxisId ?? resolved.primary.id,
      unit: entry.unit,
      geometry: entry.type,
    }));
    const planned = planStackGroups(members);
    if (planned.error) {
      return { ...resolved, error: planned.error };
    }
    const continuous = resolvedXScale === "linear" || resolvedXScale === "time";
    if (continuous && series.some((entry) => entry.type === "bar" && entry.stackId)) {
      return { ...resolved, error: stackContinuousBarMessage };
    }
    const explicitDomain = new Set(
      (yAxes ?? []).filter((axis) => axis.domain != null).map((axis) => axis.id),
    );
    const locked = yAxes == null && yDomainProp != null;
    if (!seriesUseExplicitStacks(series) || locked) {
      return resolved;
    }
    const axes = resolved.axes.map((axis) => {
      if (explicitDomain.has(axis.id)) {
        return axis;
      }
      const onAxis = visibleEntries.filter(
        ({ entry }) => (entry.yAxisId ?? resolved.primary.id) === axis.id,
      );
      if (!seriesUseExplicitStacks(onAxis.map(({ entry }) => entry))) {
        return axis;
      }
      const axisPlan = planStackGroups(
        onAxis.map(({ entry, originalIndex }) => ({
          id: getSeriesId(entry, originalIndex),
          stackId: entry.stackId,
          axisId: axis.id,
          unit: entry.unit,
          geometry: entry.type,
        })),
      );
      const seriesById = new Map(
        onAxis.map(({ entry, originalIndex }) => [
          getSeriesId(entry, originalIndex),
          { key: entry.key },
        ]),
      );
      const next = domainForResolvedGroups(data, seriesById, axisPlan.groups);
      return {
        ...axis,
        domain: [Math.min(axis.domain[0], next[0]), Math.max(axis.domain[1], next[1])] as [
          number,
          number,
        ],
      };
    });
    return { ...resolved, axes, primary: axes.find((axis) => axis.primary) ?? axes[0]! };
  }, [
    data,
    fallbackWidth,
    format,
    margin,
    referenceAreas,
    referenceLines,
    referencePoints,
    referenceSegments,
    resolvedXScale,
    series,
    tickCollision,
    visibleEntries,
    visibleSeries,
    yAxes,
    yDomainProp,
  ]);
  const yDomain = yAxesResolved.primary.domain;
  const chartHeight = resolveChartSize({
    width,
    height,
    initialWidth,
    responsive,
    aspectRatio,
  }).height;
  const resolvedSeriesIndex =
    visibleSeries.length === 0 ? 0 : Math.min(activeSeriesIndex, visibleSeries.length - 1);
  const activeSeries = visibleSeries[resolvedSeriesIndex];
  const {
    activeIndex,
    setActiveIndex,
    pointerPlot,
    onPointerMove,
    onPointerLeave,
    onPointerCancel,
    resetPointerPlot,
  } = useCartesianPointerState({
    data,
    xKey,
    xScale: resolvedXScale,
    fallbackWidth,
    height: chartHeight,
    xDomain,
    yDomain,
    seriesKey: visibleSeries[0]?.key,
    controlledActiveIndex,
    onActiveIndexChange: (index) => {
      onActiveChange?.({
        activeIndex: index,
        activeSeriesId: activeSeries ? getSeriesId(activeSeries, resolvedSeriesIndex) : null,
        source: "pointer",
      });
    },
  });
  const userSvgProps: ChartSvgProps = typeof svgProps === "object" && svgProps ? svgProps : {};
  const mergedSvgProps: ChartSvgProps = {
    ...userSvgProps,
    onPointerCancel: (event) => {
      userSvgProps.onPointerCancel?.(event);
      onPointerCancel();
    },
    onKeyDown: (event) => {
      userSvgProps.onKeyDown?.(event);
      createChartKeyboardHandler({
        pointCount: data.length,
        seriesCount: Math.max(visibleSeries.length, 1),
        activeIndex: activeIndex ?? 0,
        activeSeriesIndex: resolvedSeriesIndex,
        onChange: (state) => {
          resetPointerPlot();
          setActiveIndex(state.activeIndex);
          setActiveSeriesIndex(state.activeSeriesIndex);
          const nextSeries = visibleSeries[state.activeSeriesIndex];
          onActiveChange?.({
            activeIndex: state.activeIndex,
            activeSeriesId: nextSeries ? getSeriesId(nextSeries, state.activeSeriesIndex) : null,
            source: "keyboard",
          });
        },
        onEscape: () => {
          resetPointerPlot();
          setActiveIndex(null);
          onActiveChange?.({ activeIndex: null, activeSeriesId: null, source: "keyboard" });
        },
      })(event);
    },
  };
  const chartStyle =
    typeof styleProp === "string"
      ? styleProp
      : {
          ...styleProp,
          ...(tooltipEnabled ? { cursor: "crosshair" } : {}),
          touchAction: "pan-y",
        };
  const { xTickFormatter, yTickFormatter } = useCartesianIntlAxisTicks(format, resolvedXScale);
  const axisCollision = cartesianAxisCollisionProps({
    tickCollision,
    maxTickLabelLength,
    maxTickLabelWidth,
    tickRotation,
  });
  const continuousX = resolvedXScale === "linear" || resolvedXScale === "time";
  const bandScale = resolvedXScale === "band" ? "band" : resolvedXScale;
  const barSeries = visibleEntries.filter(
    (entry): entry is { entry: ComposedBarSeriesConfig<TDatum>; originalIndex: number } =>
      entry.entry.type === "bar",
  );
  const areaSeries = visibleEntries.filter(
    (entry): entry is { entry: ComposedAreaSeriesConfig<TDatum>; originalIndex: number } =>
      entry.entry.type === "area",
  );
  const lineSeries = visibleEntries.filter(
    (entry): entry is { entry: ComposedLineSeriesConfig<TDatum>; originalIndex: number } =>
      entry.entry.type === "line",
  );
  const tableColumns = [
    {
      id: "x",
      header: "X",
      accessor: xKey ?? ((_: TDatum, index: number) => index),
    },
    ...series.map((entry, index) => ({
      id: getSeriesId(entry, index),
      header: entry.label ?? getSeriesId(entry, index),
      accessor: entry.key,
      format: yAxesResolved.explicit
        ? (value: string | number | Date | null | undefined) =>
            axisFor(entry.yAxisId).formatValue(typeof value === "number" ? value : null)
        : undefined,
    })),
  ];

  if (axisError || yAxesResolved.error) {
    throw new Error(axisError ?? yAxesResolved.error ?? "");
  }

  const pathEntries = [...areaSeries, ...lineSeries];
  const pathPlan = planStackGroups(
    pathEntries.map(({ entry, originalIndex }) => ({
      id: getSeriesId(entry, originalIndex),
      stackId: entry.stackId,
      axisId: entry.yAxisId ?? yAxesResolved.primary.id,
      unit: entry.unit,
      geometry: entry.type,
    })),
  );
  const stackedPathIds = new Set(
    pathPlan.groups.filter((group) => group.stacked).flatMap((group) => group.memberIds),
  );

  const axisFor = (yAxisId?: string) =>
    yAxesResolved.axes.find((axis) => axis.id === (yAxisId ?? yAxesResolved.primary.id)) ??
    yAxesResolved.primary;
  const activeAxis = activeSeries ? axisFor(activeSeries.yAxisId) : yAxesResolved.primary;
  const tooltipSeries = yAxesResolved.explicit
    ? visibleSeries.map((entry) => ({
        ...entry,
        valueFormat: axisFor(entry.yAxisId).formatValue,
      }))
    : visibleSeries;

  const colorFor = (entry: ComposedSeriesConfig<TDatum>, originalIndex: number) =>
    entry.color ?? `var(--chart-${(originalIndex % 4) + 1})`;
  const seriesMotion = animate === undefined ? {} : { animate };

  return (
    <CartesianChartFrame format={format}>
      <Chart
        data={data}
        xKey={xKey}
        xScale={resolvedXScale}
        width={width}
        height={height}
        initialWidth={initialWidth}
        responsive={responsive}
        aspectRatio={aspectRatio}
        margin={yAxesResolved.margin ?? margin}
        class={className}
        title={title}
        description={description}
        id={id}
        emptyState={resolveCartesianEmptyState(emptyContent)}
        tabIndex={0}
        style={chartStyle}
        svgRef={svgRef}
        svgProps={mergedSvgProps}
        defs={defs}
        clipPlotArea={clipPlotArea}
        onPointerMove={tooltipEnabled ? onPointerMove : undefined}
        onPointerLeave={tooltipEnabled ? onPointerLeave : undefined}
        overlay={
          <>
            {showLegend ? (
              <Legend
                items={series.map((entry, index) => {
                  const seriesId = getSeriesId(entry, index);
                  return {
                    id: seriesId,
                    label: entry.label,
                    color: colorFor(entry, index),
                    hidden: hiddenSeries.includes(seriesId),
                  };
                })}
                onToggle={isCartesianLegendInteractive(legend) ? toggleHiddenSeries : undefined}
              />
            ) : null}
            <CartesianActiveOverlay
              activeIndex={activeIndex}
              activeSeries={activeSeries}
              visibleSeries={tooltipSeries}
              xKey={xKey}
              xScale={resolvedXScale}
              xDomain={continuousX ? xDomain : undefined}
              yDomain={activeAxis.domain}
              yScale={activeAxis.scale}
              logBase={activeAxis.logBase}
              tooltip={tooltip}
              defaultMode="axis"
              pointerPlot={pointerPlot}
              format={format}
            />
            <DataTable
              data={data}
              columns={tableColumns}
              caption={title ?? "Chart data"}
              visuallyHidden
              activeIndex={activeIndex}
            />
          </>
        }
        plotLayers={{
          clipped: (
            <>
              {showGrid ? (
                <Grid
                  xKey={xKey}
                  xScale={resolvedXScale}
                  xDomain={continuousX ? xDomain : undefined}
                  yDomain={yDomain}
                  yScale={yAxesResolved.primary.scale}
                />
              ) : null}
              <g data-kamod-chart-composed-layer="areas">
                {areaSeries
                  .filter(
                    ({ entry, originalIndex }) =>
                      !stackedPathIds.has(getSeriesId(entry, originalIndex)),
                  )
                  .map(({ entry, originalIndex }) => (
                    <AreaSeries
                      key={getSeriesId(entry, originalIndex)}
                      id={getSeriesId(entry, originalIndex)}
                      dataKey={entry.key}
                      xScale={bandScale}
                      xDomain={continuousX ? xDomain : undefined}
                      yDomain={axisFor(entry.yAxisId).domain}
                      color={colorFor(entry, originalIndex)}
                      opacity={entry.opacity}
                      fill={entry.fill}
                      curve={entry.curve}
                      baseline={entry.baseline}
                      activeIndex={activeIndex}
                      seriesLabel={entry.label}
                      renderPoint={entry.renderPoint}
                      {...seriesMotion}
                    />
                  ))}
              </g>
              <g data-kamod-chart-composed-layer="bars">
                {continuousX
                  ? barSeries.map(({ entry, originalIndex }) => (
                      <ContinuousComposedBars
                        key={getSeriesId(entry, originalIndex)}
                        id={getSeriesId(entry, originalIndex)}
                        dataKey={entry.key}
                        xKey={xKey}
                        xScale={resolvedXScale === "time" ? "time" : "linear"}
                        xDomain={xDomain}
                        yDomain={axisFor(entry.yAxisId).domain}
                        color={colorFor(entry, originalIndex)}
                        barSize={entry.barSize ?? 0}
                      />
                    ))
                  : [...groupSeriesByAxis(barSeries, yAxesResolved.primary.id)].map(
                      ([axisId, group]) => (
                        <BarMarks
                          key={axisId}
                          data={data}
                          xKey={xKey}
                          series={group.map(({ entry }) => {
                            const format = (value: number) => axisFor(axisId).formatValue(value);
                            if (entry.valueLabels === true) {
                              return { ...entry, valueLabels: { format } };
                            }
                            if (
                              entry.valueLabels &&
                              typeof entry.valueLabels === "object" &&
                              entry.valueLabels.format == null
                            ) {
                              return { ...entry, valueLabels: { ...entry.valueLabels, format } };
                            }
                            return entry;
                          })}
                          yDomain={axisFor(axisId).domain}
                          stacked={false}
                          grouped={group.length > 1}
                          stackGroups={
                            barStackGroupsFor(
                              group.map(({ entry }, index) => ({
                                id: getSeriesId(entry, index),
                                stackId: entry.stackId,
                                unit: entry.unit,
                              })),
                            ).groups ?? undefined
                          }
                          horizontal={false}
                          radius={0}
                          minBarSize={0}
                          maxBarSize={
                            group.find((entry) => entry.entry.barSize != null)?.entry.barSize
                          }
                          valueLabels={false}
                          activeIndex={activeIndex}
                          activeSeriesIndex={0}
                        />
                      ),
                    )}
              </g>
              <g data-kamod-chart-composed-layer="lines">
                {pathPlan.groups
                  .filter((group) => group.stacked)
                  .map((group) => {
                    const members = group.memberIds.flatMap((id) => {
                      const found = pathEntries.find(
                        ({ entry, originalIndex }) => getSeriesId(entry, originalIndex) === id,
                      );
                      if (!found) {
                        return [];
                      }
                      return [
                        {
                          id,
                          key: found.entry.key,
                          color: colorFor(found.entry, found.originalIndex),
                        },
                      ];
                    });
                    const axisId = pathEntries.find(
                      ({ entry, originalIndex }) =>
                        getSeriesId(entry, originalIndex) === group.memberIds[0],
                    )?.entry.yAxisId;
                    return (
                      <StackGroupSeries
                        key={group.id}
                        members={members}
                        xScale={bandScale}
                        xDomain={continuousX ? xDomain : undefined}
                        yDomain={axisFor(axisId).domain}
                      />
                    );
                  })}
                {lineSeries
                  .filter(
                    ({ entry, originalIndex }) =>
                      !stackedPathIds.has(getSeriesId(entry, originalIndex)),
                  )
                  .map(({ entry, originalIndex }) => (
                    <LineSeries
                      key={getSeriesId(entry, originalIndex)}
                      id={getSeriesId(entry, originalIndex)}
                      dataKey={entry.key}
                      xScale={bandScale}
                      xDomain={continuousX ? xDomain : undefined}
                      yDomain={axisFor(entry.yAxisId).domain}
                      yScale={axisFor(entry.yAxisId).scale}
                      logBase={axisFor(entry.yAxisId).logBase}
                      color={colorFor(entry, originalIndex)}
                      curve={entry.curve}
                      connectNulls={entry.connectNulls}
                      strokeWidth={entry.strokeWidth}
                      strokeDasharray={entry.strokeDasharray}
                      showPoints={entry.showPoints ?? true}
                      pointRadius={entry.pointRadius}
                      activeIndex={activeIndex}
                      seriesLabel={entry.label}
                      renderPoint={entry.renderPoint}
                      {...seriesMotion}
                    />
                  ))}
              </g>
            </>
          ),
          foreground: (
            <>
              <g data-kamod-chart-composed-layer="references">
                {yAxesResolved.axes.map((axis) => (
                  <g key={axis.id} data-kamod-chart-y-axis-id={axis.id}>
                    <CartesianReferenceClippedLayers
                      xKey={xKey}
                      xScale={resolvedXScale}
                      xDomain={continuousX ? xDomain : undefined}
                      yDomain={axis.domain}
                      referenceAreas={referenceAreas.filter(
                        (entry) => (entry.yAxisId ?? yAxesResolved.primary.id) === axis.id,
                      )}
                      referenceSegments={referenceSegments.filter(
                        (entry) => (entry.yAxisId ?? yAxesResolved.primary.id) === axis.id,
                      )}
                    />
                    <CartesianReferenceLineLayers
                      xKey={xKey}
                      xScale={resolvedXScale}
                      xDomain={continuousX ? xDomain : undefined}
                      yDomain={axis.domain}
                      referenceLines={referenceLines.filter(
                        (entry) => (entry.yAxisId ?? yAxesResolved.primary.id) === axis.id,
                      )}
                    />
                    <CartesianReferencePointLayers
                      xKey={xKey}
                      xScale={resolvedXScale}
                      xDomain={continuousX ? xDomain : undefined}
                      yDomain={axis.domain}
                      referencePoints={referencePoints.filter(
                        (entry) => (entry.yAxisId ?? yAxesResolved.primary.id) === axis.id,
                      )}
                    />
                  </g>
                ))}
              </g>
              <g data-kamod-chart-composed-layer="focus">
                <CartesianActiveCrosshair
                  activeIndex={activeIndex}
                  activeSeries={activeSeries}
                  visibleSeries={visibleSeries}
                  xKey={xKey}
                  xScale={resolvedXScale}
                  xDomain={continuousX ? xDomain : undefined}
                  yDomain={activeAxis.domain}
                  yScale={activeAxis.scale}
                  logBase={activeAxis.logBase}
                  tooltip={tooltip}
                  defaultMode="axis"
                  pointerPlot={pointerPlot}
                />
              </g>
              {plotForeground}
            </>
          ),
          axes: (
            <>
              <XAxis
                dataKey={xKey}
                scale={resolvedXScale}
                domain={continuousX ? xDomain : undefined}
                tickFormatter={xTickFormatter}
                {...axisCollision}
              />
              {yAxesResolved.axes.map((axis) => (
                <YAxis
                  key={axis.id}
                  id={yAxesResolved.explicit ? axis.id : undefined}
                  orientation={axis.orientation}
                  domain={axis.domain}
                  scale={axis.scale}
                  label={axis.label}
                  tickValues={axis.tickValues}
                  tickFormatter={
                    yAxesResolved.explicit
                      ? (value) => axis.formatValue(typeof value === "number" ? value : null)
                      : yTickFormatter
                  }
                  tickCollision={axis.tickCollision ?? tickCollision}
                  maxTickLabelLength={maxTickLabelLength}
                  maxTickLabelWidth={axis.maxTickLabelWidth ?? maxTickLabelWidth}
                />
              ))}
            </>
          ),
        }}
      />
    </CartesianChartFrame>
  );
};
