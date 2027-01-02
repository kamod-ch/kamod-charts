import { useCallback, useMemo, useRef, useState } from "preact/hooks";
import { useChartMotionContext } from "../animation/slots";
import { XAxis, YAxis } from "../axes";
import { Chart, normalizeAccessor } from "../core";
import { normalizeMargin } from "../core/chart-layout";
import { createChartKeyboardHandler } from "../interaction";
import { Grid, Legend } from "../primitives";
import {
  CartesianReferenceClippedLayers,
  CartesianReferenceLineLayers,
  CartesianReferencePointLayers,
} from "./cartesian-reference-layers";
import {
  inferCombinedNumericDomain,
  inferStackedDomain,
  LineSeries as StaticLineSeries,
  StackedLineSeries as StaticStackedLineSeries,
} from "../series";
import {
  inferPositiveDomain,
  isLogDomain,
  logBaselineMarkMessage,
  logIncludeZeroMessage,
  logNonPositiveDomainMessage,
} from "../scales";
import { useCartesianIntlAxisTicks } from "./cartesian-axis-formatters";
import { cartesianAxisCollisionProps } from "./cartesian-axis-props";
import { CartesianChartFrame } from "./cartesian-chart-frame";
import { resolveCartesianEmptyState } from "./cartesian-empty-state";
import { resolvePlotAreaFromSize } from "./cartesian-interaction";
import { buildCartesianLayoutModel } from "./cartesian-layout-model";
import { resolveCartesianViewport } from "./resolve-cartesian-viewport";
import { isContinuousCartesianXScale } from "./x-viewport";
import { useCartesianXViewportGestures } from "./use-cartesian-x-viewport-gestures";
import type { ChartSvgProps } from "../core/chart-svg-props";
import { CartesianActiveCrosshair, CartesianActiveOverlay } from "./cartesian-active-layers";
import {
  isCartesianLegendInteractive,
  reportUnsupportedCartesianViewport,
  useControlledHiddenSeries,
} from "./cartesian-controlled";
import { getSeriesId } from "./series-identity";
import { StackGroupSeries } from "./stack-group-series";
import { planChartGeometry } from "./series-geometry";
import { isDefinedStackSeriesIndex } from "../series/stack";
import { domainForResolvedGroups, planStackGroups, seriesUseExplicitStacks } from "./stack-groups";
import { isTooltipEnabled } from "./tooltip-options";
import type { LineChartProps, LineSeriesConfig } from "./types";
import { useCartesianPointerState } from "./use-cartesian-pointer-state";
import { collectEndLabelPoints, planEndLabels, resolveEndLabelOptions } from "./end-labels";
import { EndLabelLayer, EndLabelList } from "./end-label-layer";
import { calloutsUseList, resolveCallouts } from "./callouts";
import { CalloutLayer, CalloutList } from "./callout-layer";

const findSeriesOriginalIndex = <TDatum,>(
  series: readonly LineSeriesConfig<TDatum>[],
  seriesId: string,
): number => series.findIndex((entry, index) => getSeriesId(entry, index) === seriesId);

export const LineChart = <TDatum,>({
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
  showAxes = true,
  tooltip = false,
  stacked = false,
  stackMissing = "zero",
  yScale: yScaleKind = "linear",
  logBase,
  includeZero = false,
  curve = "linear",
  connectNulls = false,
  strokeWidth,
  strokeDasharray,
  showPoints = "auto",
  pointRadius,
  downsample = false,
  referenceLines = [],
  referenceAreas = [],
  referencePoints = [],
  referenceSegments = [],
  endLabels,
  callouts = [],
  animate,
  xDomain: xDomainProp,
  yAutoscale = "data",
  xViewportInteraction,
  onXViewportChange,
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
}: LineChartProps<TDatum>) => {
  const motion = useChartMotionContext();
  const LineSeries = (motion.slots.LineSeries ?? StaticLineSeries) as typeof StaticLineSeries;
  const StackedLineSeries = (motion.slots.StackedLineSeries ??
    StaticStackedLineSeries) as typeof StaticStackedLineSeries;
  const { hiddenSeries, toggle: toggleHiddenSeries } = useControlledHiddenSeries(
    controlledHiddenSeriesIds,
    onHiddenSeriesChange,
  );
  reportUnsupportedCartesianViewport("LineChart", xScale, {
    xDomain: xDomainProp,
    yAutoscale,
    xViewportInteraction,
  });
  const visibleEntries = useMemo(
    () =>
      series
        .map((entry, originalIndex) => ({ entry, originalIndex }))
        .filter(
          ({ entry, originalIndex }) =>
            !entry.hidden && !hiddenSeries.includes(getSeriesId(entry, originalIndex)),
        ),
    [series, hiddenSeries],
  );
  const visibleSeries = useMemo(() => visibleEntries.map(({ entry }) => entry), [visibleEntries]);
  const [activeSeriesIndex, setActiveSeriesIndex] = useState(0);
  const stackSeries = useMemo(
    () =>
      visibleEntries.map(({ entry, originalIndex }) => ({
        id: getSeriesId(entry, originalIndex),
        value: entry.key,
        color: entry.color,
        strokeWidth: entry.strokeWidth,
        strokeDasharray: entry.strokeDasharray,
        showPoints: entry.showPoints,
        pointRadius: entry.pointRadius,
        label: entry.label,
        renderPoint: entry.renderPoint,
      })),
    [visibleEntries],
  );
  const tooltipEnabled = isTooltipEnabled(tooltip);
  const fallbackWidth = width ?? initialWidth ?? 640;
  const chartHeight = height ?? 320;
  const plotWidth = useMemo(
    () => resolvePlotAreaFromSize(fallbackWidth, chartHeight).width,
    [chartHeight, fallbackWidth],
  );
  const viewportInteractionEnabled =
    Boolean(xViewportInteraction) && isContinuousCartesianXScale(xScale);
  const dismissPointerRef = useRef<() => void>(() => {});
  const viewportGestures = useCartesianXViewportGestures({
    enabled: viewportInteractionEnabled,
    data,
    xKey,
    xScale,
    xDomain: xDomainProp,
    onXViewportChange,
    interaction: typeof xViewportInteraction === "object" ? xViewportInteraction : {},
    plotWidth,
    fallbackWidth,
    chartHeight,
    onPanStart: () => dismissPointerRef.current(),
  });
  const { resolvedXDomain, dataForYDomain, ySourceIndices } = useMemo(() => {
    if (viewportInteractionEnabled) {
      return resolveCartesianViewport({
        data,
        xKey,
        xScale,
        xDomain: viewportGestures.effectiveXDomain,
        yAutoscale,
      });
    }
    return resolveCartesianViewport({
      data,
      xKey,
      xScale,
      xDomain: xDomainProp,
      yAutoscale,
    });
  }, [
    data,
    viewportGestures.effectiveXDomain,
    viewportInteractionEnabled,
    xDomainProp,
    xKey,
    xScale,
    yAutoscale,
  ]);
  const explicitStacks = seriesUseExplicitStacks(series);
  const lineStackPlan = useMemo(() => {
    if (!explicitStacks) {
      return null;
    }
    return planStackGroups(
      visibleEntries.map(({ entry, originalIndex }) => ({
        id: getSeriesId(entry, originalIndex),
        stackId: entry.stackId,
        unit: entry.unit,
        geometry: "line" as const,
      })),
      { chartStacked: stacked },
    );
  }, [explicitStacks, stacked, visibleEntries]);
  const geometry = useMemo(() => {
    if (!downsample) {
      return null;
    }
    const options = downsample === true ? {} : downsample;
    const readRawX = normalizeAccessor(xKey ?? ((_datum: TDatum, index: number) => index));
    const readX = (datum: TDatum, index: number) => {
      const value = readRawX(datum, index);
      return typeof value === "number" || value instanceof Date ? value : null;
    };
    const numericWindow =
      resolvedXDomain &&
      (typeof resolvedXDomain[0] === "number" || resolvedXDomain[0] instanceof Date)
        ? (resolvedXDomain as readonly [number, number] | readonly [Date, Date])
        : undefined;
    return planChartGeometry({
      data,
      readX,
      readYs: visibleSeries.map((entry, seriesIndex) => {
        const read = normalizeAccessor(entry.key);
        return (datum: TDatum, index: number) => {
          if (
            stacked &&
            !explicitStacks &&
            stackMissing === "gap" &&
            !isDefinedStackSeriesIndex(datum, index, stackSeries, seriesIndex)
          ) {
            return null;
          }
          return read(datum, index);
        };
      }),
      stacked: stacked || explicitStacks,
      plotWidth,
      window: xScale === "linear" || xScale === "time" ? numericWindow : undefined,
      pointsPerPixel: options.pointsPerPixel,
      maxPoints: options.maxPoints,
      gapThreshold: options.gapThreshold,
    });
  }, [
    data,
    downsample,
    explicitStacks,
    plotWidth,
    resolvedXDomain,
    stackMissing,
    stackSeries,
    stacked,
    visibleSeries,
    xKey,
    xScale,
  ]);
  const inferredYDomain = useMemo(() => {
    if (yScaleKind === "log") {
      const positive: number[] = [];
      for (const entry of visibleSeries) {
        const read = normalizeAccessor(entry.key);
        for (let position = 0; position < dataForYDomain.length; position += 1) {
          const index = ySourceIndices?.[position] ?? position;
          const raw = read(dataForYDomain[position]!, index);
          if (typeof raw === "number" && raw > 0 && Number.isFinite(raw)) {
            positive.push(raw);
          }
        }
      }
      return inferPositiveDomain(positive);
    }
    if (lineStackPlan && !lineStackPlan.error) {
      return domainForResolvedGroups(
        dataForYDomain,
        new Map(stackSeries.map((entry) => [entry.id, { key: entry.value }])),
        lineStackPlan.groups,
      );
    }
    return stacked
      ? inferStackedDomain(dataForYDomain, stackSeries, ySourceIndices, stackMissing)
      : inferCombinedNumericDomain(
          dataForYDomain,
          visibleSeries.map((entry) => entry.key),
          ySourceIndices,
        );
  }, [
    dataForYDomain,
    lineStackPlan,
    stacked,
    stackMissing,
    stackSeries,
    visibleSeries,
    yScaleKind,
    ySourceIndices,
  ]);
  const yDomain = yDomainProp ?? inferredYDomain;
  const endLabelOptions = resolveEndLabelOptions(endLabels);
  const endLabelPoints = useMemo(
    () =>
      collectEndLabelPoints({
        data,
        xKey,
        series,
        hiddenSeriesIds: hiddenSeries,
        xDomain: resolvedXDomain,
      }),
    [data, hiddenSeries, resolvedXDomain, series, xKey],
  );
  const endLabelPlan = planEndLabels({
    enabled: Boolean(endLabelOptions),
    chartWidth: fallbackWidth,
    chartHeight,
    marginRight: normalizeMargin(margin).right,
    marginLeft: normalizeMargin(margin).left,
    points: endLabelPoints,
    labelOptions: endLabelOptions ?? {},
  });
  const chartMargin =
    endLabelPlan.mode === "labels"
      ? {
          ...margin,
          right: Math.max(normalizeMargin(margin).right, endLabelPlan.reservedRight),
        }
      : margin;
  const resolvedCallouts = useMemo(
    () =>
      resolveCallouts({
        data,
        xKey,
        series,
        callouts,
        hiddenSeriesIds: hiddenSeries,
        xDomain: resolvedXDomain,
      }),
    [callouts, data, hiddenSeries, resolvedXDomain, series, xKey],
  );
  const resolvedSeriesIndex =
    visibleSeries.length === 0 ? 0 : Math.min(activeSeriesIndex, visibleSeries.length - 1);
  const activeSeriesEntry = visibleEntries[resolvedSeriesIndex];
  const activeSeries = activeSeriesEntry?.entry;
  const activeSeriesId = activeSeriesEntry
    ? getSeriesId(activeSeriesEntry.entry, activeSeriesEntry.originalIndex)
    : null;
  const primarySeriesKey = visibleSeries[0]?.key;
  const layout = useMemo(
    () =>
      buildCartesianLayoutModel({
        data,
        xKey,
        xScale,
        xDomain: resolvedXDomain,
        yDomain,
        width: fallbackWidth,
        height: chartHeight,
        margin: chartMargin,
        primarySeriesKey,
      }),
    [
      chartHeight,
      chartMargin,
      data,
      fallbackWidth,
      primarySeriesKey,
      resolvedXDomain,
      xKey,
      xScale,
      yDomain,
    ],
  );
  const { xIndex } = layout;
  const notifyActiveChange = useCallback(
    (index: number | null, source: "pointer" | "keyboard") => {
      onActiveChange?.({
        activeIndex: index,
        activeSeriesId: activeSeriesId,
        source,
      });
    },
    [activeSeriesId, onActiveChange],
  );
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
    xScale,
    fallbackWidth,
    height: chartHeight,
    xIndex,
    xDomain: resolvedXDomain,
    yDomain,
    seriesKey: primarySeriesKey,
    controlledActiveIndex,
    onActiveIndexChange: (index) => notifyActiveChange(index, "pointer"),
  });
  dismissPointerRef.current = onPointerLeave;
  const tooltipPointerMove = useCallback(
    (event: Parameters<typeof onPointerMove>[0]) => {
      if (!viewportGestures.isPanActive()) {
        onPointerMove(event);
      }
    },
    [onPointerMove, viewportGestures],
  );
  const userSvgProps: ChartSvgProps = typeof svgProps === "object" && svgProps ? svgProps : {};
  const gestureSvgProps = viewportGestures.svgProps as ChartSvgProps;
  const mergedSvgProps: ChartSvgProps = {
    ...userSvgProps,
    ...gestureSvgProps,
    ...(geometry
      ? {
          "data-kamod-chart-raw-count": String(geometry.rawCount),
          "data-kamod-chart-visible-count": String(geometry.visibleCount),
          "data-kamod-chart-geometry-count": String(geometry.geometryCount),
          "data-kamod-chart-geometry-mode": geometry.mode,
          "data-kamod-chart-budget-exceeded": geometry.budgetExceeded ? "true" : "false",
        }
      : {}),
    onPointerCancel: (event) => {
      userSvgProps.onPointerCancel?.(event);
      gestureSvgProps.onPointerCancel?.(event);
      onPointerCancel();
    },
    onKeyDown: (event) => {
      if (viewportGestures.handleViewportKeyboard(event)) {
        if (event.key === "Escape") {
          resetPointerPlot();
          setActiveIndex(null);
          notifyActiveChange(null, "keyboard");
        }
        return;
      }
      createChartKeyboardHandler({
        pointCount: data.length,
        seriesCount: Math.max(visibleSeries.length, 1),
        activeIndex: activeIndex ?? 0,
        activeSeriesIndex: resolvedSeriesIndex,
        onChange: (state) => {
          resetPointerPlot();
          setActiveIndex(state.activeIndex);
          notifyActiveChange(state.activeIndex, "keyboard");
          setActiveSeriesIndex(state.activeSeriesIndex);
        },
        onEscape: () => {
          resetPointerPlot();
          setActiveIndex(null);
          notifyActiveChange(null, "keyboard");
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
  const { xTickFormatter, yTickFormatter } = useCartesianIntlAxisTicks(format, xScale);
  const axisCollision = cartesianAxisCollisionProps({
    tickCollision,
    maxTickLabelLength,
    maxTickLabelWidth,
    tickRotation,
  });

  const geometryPropsFor = (seriesId: string) => {
    if (!geometry || geometry.mode === "fallback") {
      return {};
    }
    const visibleIndex = visibleEntries.findIndex(
      ({ entry, originalIndex }) => getSeriesId(entry, originalIndex) === seriesId,
    );
    const plan = geometry.series[visibleIndex] ?? geometry.series[0];
    return {
      geometryIndices: geometry.sharedIndices ?? plan?.indices,
      geometryGapXs: plan?.gapXs,
    };
  };

  if (lineStackPlan?.error) {
    throw new Error(lineStackPlan.error);
  }
  if (yScaleKind === "log" && (stacked || explicitStacks)) {
    throw new Error(logBaselineMarkMessage);
  }
  if (yScaleKind === "log" && includeZero) {
    throw new Error(logIncludeZeroMessage);
  }
  if (yScaleKind === "log" && yDomainProp && !isLogDomain(yDomainProp)) {
    throw new Error(logNonPositiveDomainMessage);
  }

  const stackedLineIds = new Set(
    (lineStackPlan?.groups ?? [])
      .filter((group) => group.stacked)
      .flatMap((group) => group.memberIds),
  );

  const chart = (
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
        svgProps={mergedSvgProps}
        defs={defs}
        clipPlotArea={clipPlotArea}
        onPointerMove={tooltipEnabled ? tooltipPointerMove : undefined}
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
                    color: entry.color ?? `var(--chart-${(index % 4) + 1})`,
                    hidden: hiddenSeries.includes(seriesId),
                  };
                })}
                onToggle={
                  isCartesianLegendInteractive(legend)
                    ? (seriesId) => {
                        const togglingHide = !hiddenSeries.includes(seriesId);
                        const toggledOriginalIndex = findSeriesOriginalIndex(series, seriesId);
                        const currentActiveOriginalIndex = activeSeriesEntry?.originalIndex ?? null;

                        toggleHiddenSeries(seriesId);

                        if (togglingHide) {
                          if (activeSeriesId === seriesId) {
                            setActiveIndex(null);
                          } else if (
                            toggledOriginalIndex >= 0 &&
                            currentActiveOriginalIndex != null &&
                            toggledOriginalIndex < currentActiveOriginalIndex
                          ) {
                            setActiveSeriesIndex((current) => Math.max(0, current - 1));
                          }
                          return;
                        }

                        if (
                          toggledOriginalIndex >= 0 &&
                          currentActiveOriginalIndex != null &&
                          toggledOriginalIndex < currentActiveOriginalIndex
                        ) {
                          setActiveSeriesIndex((current) =>
                            Math.min(current + 1, Math.max(visibleSeries.length, 1)),
                          );
                        }
                      }
                    : undefined
                }
              />
            ) : null}
            <CartesianActiveOverlay
              activeIndex={activeIndex}
              activeSeries={activeSeries}
              visibleSeries={visibleSeries}
              xKey={xKey}
              xScale={xScale}
              xDomain={resolvedXDomain}
              yDomain={yDomain}
              yScale={yScaleKind}
              logBase={logBase}
              tooltip={tooltip}
              defaultMode="axis"
              pointerPlot={pointerPlot}
              stacked={stacked}
              stackMissing={stackMissing}
              stackSeries={stacked ? stackSeries : undefined}
              format={format}
            />
          </>
        }
        plotLayers={{
          clipped: (
            <>
              <CartesianReferenceClippedLayers
                xKey={xKey}
                xScale={xScale}
                xDomain={resolvedXDomain}
                yDomain={yDomain}
                yScale={yScaleKind}
                referenceAreas={referenceAreas}
                referenceSegments={referenceSegments}
              />
              {showGrid ? (
                <Grid
                  xKey={xKey}
                  xScale={xScale}
                  xDomain={resolvedXDomain}
                  yDomain={yDomain}
                  yScale={yScaleKind}
                />
              ) : null}
              {explicitStacks ? (
                <>
                  {(lineStackPlan?.groups ?? [])
                    .filter((group) => group.stacked)
                    .map((group) => (
                      <StackGroupSeries
                        key={group.id}
                        members={group.memberIds.flatMap((id) => {
                          const found = visibleEntries.find(
                            ({ entry, originalIndex }) => getSeriesId(entry, originalIndex) === id,
                          );
                          return found
                            ? [{ id, key: found.entry.key, color: found.entry.color }]
                            : [];
                        })}
                        xKey={xKey}
                        xScale={xScale}
                        xDomain={resolvedXDomain}
                        yDomain={yDomain}
                        geometryIndices={
                          geometry && geometry.mode !== "fallback"
                            ? geometry.sharedIndices
                            : undefined
                        }
                        stackMissing={stackMissing}
                      />
                    ))}
                  {visibleEntries
                    .filter(
                      ({ entry, originalIndex }) =>
                        !stackedLineIds.has(getSeriesId(entry, originalIndex)),
                    )
                    .map(({ entry, originalIndex }) => (
                      <LineSeries
                        key={getSeriesId(entry, originalIndex)}
                        id={getSeriesId(entry, originalIndex)}
                        dataKey={entry.key}
                        xDomain={resolvedXDomain}
                        yDomain={yDomain}
                        yScale={yScaleKind}
                        logBase={logBase}
                        color={entry.color ?? `var(--chart-${(originalIndex % 4) + 1})`}
                        curve={curve}
                        connectNulls={connectNulls}
                        strokeWidth={entry.strokeWidth ?? strokeWidth}
                        strokeDasharray={entry.strokeDasharray ?? strokeDasharray}
                        showPoints={entry.showPoints ?? showPoints}
                        pointRadius={entry.pointRadius ?? pointRadius}
                        activeIndex={
                          activeSeriesId === getSeriesId(entry, originalIndex) ? activeIndex : null
                        }
                        seriesLabel={entry.label}
                        renderPoint={entry.renderPoint}
                        {...geometryPropsFor(getSeriesId(entry, originalIndex))}
                        {...(animate === undefined ? {} : { animate })}
                      />
                    ))}
                </>
              ) : stacked ? (
                <StackedLineSeries
                  series={stackSeries}
                  xKey={xKey}
                  xScale={xScale}
                  xDomain={resolvedXDomain}
                  yDomain={yDomain}
                  curve={curve}
                  connectNulls={connectNulls}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                  showPoints={showPoints}
                  pointRadius={pointRadius}
                  activeIndex={activeIndex}
                  activeSeriesId={activeSeriesId}
                  geometryIndices={
                    geometry && geometry.mode !== "fallback" ? geometry.sharedIndices : undefined
                  }
                  geometryGapXs={geometry?.series[0]?.gapXs}
                  stackMissing={stackMissing}
                  {...(animate === undefined ? {} : { animate })}
                />
              ) : (
                visibleEntries.map(({ entry, originalIndex }) => (
                  <LineSeries
                    key={getSeriesId(entry, originalIndex)}
                    id={getSeriesId(entry, originalIndex)}
                    dataKey={entry.key}
                    xDomain={resolvedXDomain}
                    yDomain={yDomain}
                    yScale={yScaleKind}
                    logBase={logBase}
                    color={entry.color ?? `var(--chart-${(originalIndex % 4) + 1})`}
                    curve={curve}
                    connectNulls={connectNulls}
                    strokeWidth={entry.strokeWidth ?? strokeWidth}
                    strokeDasharray={entry.strokeDasharray ?? strokeDasharray}
                    showPoints={entry.showPoints ?? showPoints}
                    pointRadius={entry.pointRadius ?? pointRadius}
                    activeIndex={
                      activeSeriesId === getSeriesId(entry, originalIndex) ? activeIndex : null
                    }
                    seriesLabel={entry.label}
                    renderPoint={entry.renderPoint}
                    {...geometryPropsFor(getSeriesId(entry, originalIndex))}
                    {...(animate === undefined ? {} : { animate })}
                  />
                ))
              )}
            </>
          ),
          foreground: (
            <>
              <CartesianActiveCrosshair
                activeIndex={activeIndex}
                activeSeries={activeSeries}
                visibleSeries={visibleSeries}
                xKey={xKey}
                xScale={xScale}
                xDomain={resolvedXDomain}
                yDomain={yDomain}
                yScale={yScaleKind}
                logBase={logBase}
                tooltip={tooltip}
                defaultMode="axis"
                pointerPlot={pointerPlot}
                stacked={stacked}
                stackMissing={stackMissing}
                stackSeries={stacked ? stackSeries : undefined}
              />
              <CartesianReferencePointLayers
                xKey={xKey}
                xScale={xScale}
                xDomain={resolvedXDomain}
                yDomain={yDomain}
                yScale={yScaleKind}
                referencePoints={referencePoints}
              />
              {endLabelPlan.mode === "labels" && endLabelOptions ? (
                <EndLabelLayer
                  points={endLabelPoints}
                  options={endLabelOptions}
                  xKey={xKey}
                  xScale={xScale}
                  xDomain={resolvedXDomain}
                  yDomain={yDomain}
                  yScale={yScaleKind}
                  logBase={logBase}
                />
              ) : null}
              {resolvedCallouts.length > 0 ? (
                <CalloutLayer
                  callouts={resolvedCallouts}
                  xKey={xKey}
                  xScale={xScale}
                  xDomain={resolvedXDomain}
                  yDomain={yDomain}
                  yScale={yScaleKind}
                  logBase={logBase}
                />
              ) : null}
              {plotForeground}
            </>
          ),
          axes: (
            <>
              {showAxes ? (
                <>
                  <XAxis
                    dataKey={xKey}
                    scale={xScale}
                    domain={resolvedXDomain}
                    tickFormatter={xTickFormatter}
                    {...axisCollision}
                  />
                  <YAxis
                    domain={yDomain}
                    scale={yScaleKind}
                    tickFormatter={yTickFormatter}
                    tickCollision={tickCollision}
                    maxTickLabelLength={maxTickLabelLength}
                    maxTickLabelWidth={maxTickLabelWidth}
                  />
                </>
              ) : null}
              <CartesianReferenceLineLayers
                xKey={xKey}
                xScale={xScale}
                xDomain={resolvedXDomain}
                yDomain={yDomain}
                yScale={yScaleKind}
                referenceLines={referenceLines}
              />
            </>
          ),
        }}
      />
    </CartesianChartFrame>
  );

  if (endLabelPlan.mode !== "list" && resolvedCallouts.length === 0) {
    return chart;
  }

  return (
    <div data-kamod-chart-annotation-host="">
      {chart}
      {endLabelPlan.mode === "list" && endLabelOptions ? (
        <EndLabelList points={endLabelPoints} options={endLabelOptions} />
      ) : null}
      {resolvedCallouts.length > 0 ? (
        <CalloutList callouts={resolvedCallouts} forceVisible={calloutsUseList(fallbackWidth)} />
      ) : null}
    </div>
  );
};
