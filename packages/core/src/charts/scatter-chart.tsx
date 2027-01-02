import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { XAxis, YAxis } from "../axes";
import { Chart, normalizeAccessor, resolveChartSize } from "../core";
import type { ChartSvgProps } from "../core/chart-svg-props";
import {
  Grid,
  Legend,
  ReferenceArea,
  ReferenceLine,
  ReferencePoint,
  ReferenceSegment,
} from "../primitives";
import { useChartMotionContext } from "../animation/slots";
import {
  inferPositiveDomain,
  isLogDomain,
  logIncludeZeroMessage,
  logNonPositiveDomainMessage,
} from "../scales";
import { inferCombinedNumericDomain, ScatterSeries as StaticScatterSeries } from "../series";
import { CartesianActiveCrosshair, CartesianActiveOverlay } from "./cartesian-active-layers";
import { resolvePlotAreaFromSize } from "./cartesian-interaction";
import {
  isCartesianLegendInteractive,
  reportUnsupportedCartesianViewport,
  stampSeriesIdentity,
  useControlledHiddenSeries,
} from "./cartesian-controlled";
import { getSeriesId } from "./series-identity";
import { resolvePointerPlot } from "./chart-pointer";
import { createScatterCategoryContext, isScatterDatumActiveHidden } from "./scatter-model";
import { readScatterPointId } from "./scatter-point-key";
import {
  buildScatterInteractionCandidates,
  buildScatterInteractionTargets,
  findNearestScatterCandidate,
  isScatterInteractionTargetValid,
  toScatterPointContext,
  type ScatterInteractionCandidate,
} from "./scatter-interaction";
import { useCartesianPointerFrame } from "./use-cartesian-pointer-frame";
import { createScatterKeyboardHandler } from "./scatter-keyboard";
import { DEFAULT_SCATTER_SIZE_SCALE, inferScatterSizeDomain } from "./scatter-size";
import { isTooltipEnabled } from "./tooltip-options";
import { useCartesianIntlAxisTicks } from "./cartesian-axis-formatters";
import { cartesianAxisCollisionProps } from "./cartesian-axis-props";
import { CartesianChartFrame } from "./cartesian-chart-frame";
import { resolveCartesianEmptyState } from "./cartesian-empty-state";
import { resolveCartesianViewport } from "./resolve-cartesian-viewport";
import { isContinuousCartesianXScale } from "./x-viewport";
import { useCartesianXViewportGestures } from "./use-cartesian-x-viewport-gestures";
import type { ScatterChartProps } from "./types";

export const ScatterChart = <TDatum,>({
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
  pointSize,
  pointRadius,
  sizeKey,
  sizeScale = DEFAULT_SCATTER_SIZE_SCALE,
  sizeDomain,
  pointRadiusRange,
  categoryKey,
  categories,
  referenceLines = [],
  referenceSegments = [],
  referenceAreas = [],
  referencePoints = [],
  animate,
  yDomain: yDomainProp,
  yScale: yScaleKind = "linear",
  logBase,
  includeZero = false,
  xDomain: xDomainProp,
  yAutoscale = "data",
  xViewportInteraction,
  onXViewportChange,
  activeIndex: controlledActiveIndex,
  onActiveChange,
  hiddenSeriesIds: controlledHiddenSeriesIds,
  onHiddenSeriesChange,
  plotForeground,
  legend,
  margin,
  class: className,
  style: styleProp,
  emptyContent,
  format,
  svgRef,
  pointIdKey,
  svgProps,
  defs,
  clipPlotArea,
  tickCollision,
  maxTickLabelLength,
  maxTickLabelWidth,
  tickRotation,
}: ScatterChartProps<TDatum>) => {
  const motion = useChartMotionContext();
  const ScatterSeries = (motion.slots.ScatterSeries ??
    StaticScatterSeries) as typeof StaticScatterSeries;
  const categoryMode = categoryKey != null;
  const { hiddenSeries, toggle: toggleHiddenSeries } = useControlledHiddenSeries(
    controlledHiddenSeriesIds,
    onHiddenSeriesChange,
  );
  const [hiddenCategoryIds, setHiddenCategoryIds] = useState<readonly string[]>([]);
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
  const commitActiveIndex = (index: number | null) => {
    if (controlledActiveIndex === undefined) {
      setInternalActiveIndex(index);
    }
  };
  const [activeSeriesIndex, setActiveSeriesIndex] = useState(0);
  const cancelPointerFrame = useRef<() => void>(() => {});
  const activeIdentityRef = useRef<{
    seriesId: string;
    index: number;
    id: string | number;
  } | null>(null);
  const categoryContext = useMemo(
    () =>
      categoryMode
        ? createScatterCategoryContext({
            data,
            categoryKey,
            categories,
            hiddenCategoryIds,
          })
        : null,
    [categoryMode, categories, categoryKey, data, hiddenCategoryIds],
  );
  const resolvedSizeDomain = useMemo(
    () => (sizeKey != null ? inferScatterSizeDomain(data, sizeKey, sizeDomain) : undefined),
    [data, sizeDomain, sizeKey],
  );
  const resolvedSeriesIndex =
    visibleSeries.length === 0 ? 0 : Math.min(activeSeriesIndex, visibleSeries.length - 1);
  const activeSeries = visibleSeries[resolvedSeriesIndex];
  const tooltipEnabled = isTooltipEnabled(tooltip);
  const fallbackWidth = width ?? initialWidth ?? 640;
  const chartHeight = resolveChartSize({
    width,
    height,
    initialWidth,
    responsive,
    aspectRatio,
  }).height;
  const sortByRadius = sizeKey != null;
  const fallbackPlotArea = useMemo(
    () => resolvePlotAreaFromSize(fallbackWidth, chartHeight),
    [chartHeight, fallbackWidth],
  );
  reportUnsupportedCartesianViewport("ScatterChart", xScale, {
    xDomain: xDomainProp,
    yAutoscale,
    xViewportInteraction,
  });
  const viewportInteractionEnabled =
    Boolean(xViewportInteraction) && isContinuousCartesianXScale(xScale);
  const viewportGestures = useCartesianXViewportGestures({
    enabled: viewportInteractionEnabled,
    data,
    xKey,
    xScale,
    xDomain: xDomainProp,
    onXViewportChange,
    interaction: typeof xViewportInteraction === "object" ? xViewportInteraction : {},
    plotWidth: fallbackPlotArea.width,
    fallbackWidth,
    chartHeight,
    onPanStart: () => {
      cancelPointerFrame.current();
      commitActiveIndex(null);
    },
  });
  const { resolvedXDomain, dataForYDomain, ySourceIndices } = useMemo(() => {
    const domain = viewportInteractionEnabled ? viewportGestures.effectiveXDomain : xDomainProp;
    return resolveCartesianViewport({
      data,
      xKey,
      xScale,
      xDomain: domain,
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
    return inferCombinedNumericDomain(
      dataForYDomain,
      visibleSeries.map((entry) => entry.key),
      ySourceIndices,
    );
  }, [dataForYDomain, visibleSeries, yScaleKind, ySourceIndices]);
  const yDomain = yDomainProp ?? inferredYDomain;
  const candidateOptions = useMemo(
    () => ({
      data,
      series,
      visibleSeries,
      xKey,
      xScale,
      xDomain: resolvedXDomain,
      yDomain,
      sizeKey,
      sizeScale,
      sizeDomain: resolvedSizeDomain,
      pointRadiusRange,
      pointRadius,
      pointSize,
      categoryKey,
      categories,
      hiddenCategoryIds,
      hiddenSeriesIds: hiddenSeries,
      categoryContext,
      sortByRadius,
      pointIdKey,
    }),
    [
      categories,
      categoryContext,
      categoryKey,
      data,
      hiddenCategoryIds,
      hiddenSeries,
      pointIdKey,
      pointRadius,
      pointRadiusRange,
      pointSize,
      resolvedSizeDomain,
      series,
      sizeKey,
      sizeScale,
      sortByRadius,
      visibleSeries,
      resolvedXDomain,
      xKey,
      xScale,
      yDomain,
    ],
  );
  const interactionCandidates = useMemo(
    () =>
      buildScatterInteractionCandidates({
        ...candidateOptions,
        plotWidth: fallbackPlotArea.width,
        plotHeight: fallbackPlotArea.height,
      }),
    [candidateOptions, fallbackPlotArea.height, fallbackPlotArea.width],
  );
  const sizedCandidateCache = useRef<{
    source: readonly ScatterInteractionCandidate<TDatum>[];
    plotWidth: number;
    plotHeight: number;
    candidates: readonly ScatterInteractionCandidate<TDatum>[];
  } | null>(null);
  const candidatesForPlot = (plotWidth: number, plotHeight: number) => {
    if (plotWidth === fallbackPlotArea.width && plotHeight === fallbackPlotArea.height) {
      return interactionCandidates;
    }

    const cached = sizedCandidateCache.current;
    if (
      cached &&
      cached.source === interactionCandidates &&
      cached.plotWidth === plotWidth &&
      cached.plotHeight === plotHeight
    ) {
      return cached.candidates;
    }

    const candidates = buildScatterInteractionCandidates({
      ...candidateOptions,
      plotWidth,
      plotHeight,
    });
    sizedCandidateCache.current = {
      source: interactionCandidates,
      plotWidth,
      plotHeight,
      candidates,
    };
    return candidates;
  };
  const interactionTargets = useMemo(
    () => buildScatterInteractionTargets(interactionCandidates),
    [interactionCandidates],
  );
  const activeCandidate = useMemo(() => {
    if (activeIndex == null) {
      return null;
    }

    return (
      interactionCandidates.find(
        (candidate) =>
          candidate.index === activeIndex && candidate.seriesIndex === resolvedSeriesIndex,
      ) ?? null
    );
  }, [activeIndex, interactionCandidates, resolvedSeriesIndex]);
  const effectiveActiveIndex =
    activeIndex != null &&
    isScatterInteractionTargetValid(interactionTargets, activeIndex, resolvedSeriesIndex) &&
    !isScatterDatumActiveHidden(data, activeIndex, categoryContext)
      ? activeIndex
      : null;
  const scatterPoint = activeCandidate ? toScatterPointContext(activeCandidate.point, true) : null;

  const pointIdentity = (candidate: ScatterInteractionCandidate<TDatum>) => {
    const accessor = visibleSeries[candidate.seriesIndex]?.pointIdKey ?? pointIdKey;
    return readScatterPointId(candidate.point.datum, candidate.index, accessor);
  };

  useEffect(() => {
    if (controlledActiveIndex !== undefined) {
      return;
    }

    const identity = activeIdentityRef.current;
    if (identity) {
      const match = interactionCandidates.find(
        (candidate) =>
          candidate.seriesId === identity.seriesId && candidate.index === identity.index,
      );
      const nextId = match ? pointIdentity(match) : null;
      if (!match || nextId !== identity.id) {
        activeIdentityRef.current = null;
        commitActiveIndex(null);
      }
      return;
    }

    if (
      activeIndex != null &&
      !isScatterInteractionTargetValid(interactionTargets, activeIndex, resolvedSeriesIndex)
    ) {
      commitActiveIndex(null);
    }
  }, [
    activeIndex,
    controlledActiveIndex,
    interactionCandidates,
    interactionTargets,
    resolvedSeriesIndex,
  ]);

  const proposeSelection = (
    index: number | null,
    seriesIndex: number | null,
    source: "pointer" | "keyboard",
  ) => {
    const seriesId = seriesIndex == null ? null : (visibleSeries[seriesIndex]?.id ?? null);
    if (index === activeIndex && (index == null || seriesIndex === resolvedSeriesIndex)) {
      return;
    }
    if (index == null || seriesIndex == null) {
      activeIdentityRef.current = null;
    } else {
      const candidate = interactionCandidates.find(
        (entry) => entry.index === index && entry.seriesIndex === seriesIndex,
      );
      const id = candidate ? pointIdentity(candidate) : null;
      activeIdentityRef.current =
        candidate && id != null
          ? { seriesId: candidate.seriesId, index: candidate.index, id }
          : null;
    }
    commitActiveIndex(index);
    if (seriesIndex != null) {
      setActiveSeriesIndex(seriesIndex);
    }
    onActiveChange?.({ activeIndex: index, activeSeriesId: seriesId, source });
  };
  const { schedule: schedulePointerFrame, cancel: cancelPointer } = useCartesianPointerFrame(
    (sample: ReturnType<typeof resolvePointerPlot>) => {
      const hit = findNearestScatterCandidate(
        candidatesForPlot(sample.plot.width, sample.plot.height),
        sample.position.plotX,
        sample.position.plotY,
      );
      if (!hit) {
        proposeSelection(null, null, "pointer");
        return;
      }
      proposeSelection(hit.index, hit.seriesIndex, "pointer");
    },
  );
  cancelPointerFrame.current = cancelPointer;

  const toggleCategory = (categoryId: string) => {
    setHiddenCategoryIds((current) => {
      const next = current.includes(categoryId)
        ? current.filter((entry) => entry !== categoryId)
        : [...current, categoryId];

      if (activeIndex != null && categoryContext) {
        const datum = data[activeIndex];
        if (
          datum != null &&
          categoryContext.resolveDatumCategory(datum, activeIndex).categoryId === categoryId
        ) {
          activeIdentityRef.current = null;
          commitActiveIndex(null);
        }
      }

      return next;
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
  const { xTickFormatter, yTickFormatter } = useCartesianIntlAxisTicks(format, xScale);
  const axisCollision = cartesianAxisCollisionProps({
    tickCollision,
    maxTickLabelLength,
    maxTickLabelWidth,
    tickRotation,
  });

  if (yScaleKind === "log" && includeZero) {
    throw new Error(logIncludeZeroMessage);
  }
  if (yScaleKind === "log" && yDomainProp && !isLogDomain(yDomainProp)) {
    throw new Error(logNonPositiveDomainMessage);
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
        margin={margin}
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
            ...(viewportGestures.svgProps as ChartSvgProps),
            onPointerCancel: (event) => {
              if (typeof svgProps === "object" && svgProps) {
                svgProps.onPointerCancel?.(event);
              }
              const gestureCancel = (viewportGestures.svgProps as ChartSvgProps).onPointerCancel;
              gestureCancel?.(event);
              if (tooltipEnabled) {
                cancelPointer();
                proposeSelection(null, null, "pointer");
              }
            },
          } satisfies ChartSvgProps
        }
        defs={defs}
        clipPlotArea={clipPlotArea}
        onPointerMove={
          tooltipEnabled
            ? (event) => {
                schedulePointerFrame(resolvePointerPlot(event, fallbackWidth, chartHeight));
              }
            : undefined
        }
        onPointerLeave={
          tooltipEnabled
            ? () => {
                cancelPointer();
                proposeSelection(null, null, "pointer");
              }
            : undefined
        }
        onKeyDown={(event) => {
          if (viewportGestures.handleViewportKeyboard(event)) {
            if (event.key === "Escape") {
              proposeSelection(null, null, "keyboard");
            }
            return;
          }
          createScatterKeyboardHandler({
            targets: interactionTargets,
            activeIndex: effectiveActiveIndex,
            activeSeriesIndex: resolvedSeriesIndex,
            onChange: (state) => {
              proposeSelection(state.activeIndex, state.activeSeriesIndex, "keyboard");
            },
            onEscape: () => proposeSelection(null, null, "keyboard"),
          })(event);
        }}
        overlay={
          <>
            {showLegend ? (
              <Legend
                items={
                  categoryMode && categoryContext
                    ? categoryContext.categories.map((entry) => ({
                        id: entry.id,
                        label: entry.label,
                        color: entry.color,
                        hidden: categoryContext.isCategoryLegendHidden(entry.id),
                      }))
                    : series.map((entry, index) => {
                        const seriesId = getSeriesId(entry, index);
                        return {
                          id: seriesId,
                          label: entry.label,
                          color: entry.color ?? `var(--chart-${(index % 4) + 1})`,
                          hidden: hiddenSeries.includes(seriesId),
                        };
                      })
                }
                onToggle={
                  isCartesianLegendInteractive(legend)
                    ? (itemId) =>
                        categoryMode ? toggleCategory(itemId) : toggleHiddenSeries(itemId)
                    : undefined
                }
              />
            ) : null}
            <CartesianActiveOverlay
              activeIndex={effectiveActiveIndex}
              activeSeries={activeSeries}
              visibleSeries={visibleSeries}
              xKey={xKey}
              xScale={xScale}
              xDomain={resolvedXDomain}
              yDomain={yDomain}
              yScale={yScaleKind}
              logBase={logBase}
              tooltip={tooltip}
              defaultMode="nearest"
              scatterPoint={scatterPoint}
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
                  id={area.id}
                  x1={area.x1}
                  x2={area.x2}
                  y1={area.y1}
                  y2={area.y2}
                  xKey={area.xKey ?? xKey}
                  yKey={area.yKey}
                  xScale={xScale}
                  xDomain={resolvedXDomain}
                  yDomain={yDomain}
                  label={area.label}
                  fill={area.fill}
                  fillOpacity={area.fillOpacity}
                  class={area.class}
                />
              ))}
              {showGrid ? (
                <Grid
                  xKey={xKey}
                  xScale={xScale}
                  xDomain={resolvedXDomain}
                  yDomain={yDomain}
                  yScale={yScaleKind}
                />
              ) : null}
              {referenceSegments.map((segment, index) => (
                <ReferenceSegment
                  key={segment.id ?? `reference-segment-${index}`}
                  id={segment.id}
                  start={segment.start}
                  end={segment.end}
                  xKey={segment.xKey ?? xKey}
                  yKey={segment.yKey}
                  xScale={xScale}
                  xDomain={resolvedXDomain}
                  yDomain={yDomain}
                  label={segment.label}
                  labelPosition={segment.labelPosition}
                  color={segment.color}
                  strokeWidth={segment.strokeWidth}
                  strokeDasharray={segment.strokeDasharray}
                  class={segment.class}
                />
              ))}
              {visibleSeries.map((entry, index) => (
                <ScatterSeries
                  key={entry.id}
                  id={entry.id}
                  yKey={entry.key}
                  xDomain={resolvedXDomain}
                  yDomain={yDomain}
                  yScale={yScaleKind}
                  logBase={logBase}
                  color={entry.color ?? `var(--chart-${(index % 4) + 1})`}
                  sizeKey={sizeKey}
                  sizeScale={sizeScale}
                  sizeDomain={resolvedSizeDomain}
                  pointRadiusRange={pointRadiusRange}
                  pointRadius={pointRadius}
                  pointSize={pointSize}
                  seriesPointRadius={entry.pointRadius}
                  pointOpacity={entry.pointOpacity}
                  sortByRadius={sortByRadius}
                  pointIdKey={entry.pointIdKey ?? pointIdKey}
                  categoryContext={categoryContext}
                  activeIndex={entry === activeSeries ? effectiveActiveIndex : null}
                  seriesLabel={entry.label}
                  renderPoint={entry.renderPoint}
                  {...(animate === undefined ? {} : { animate })}
                />
              ))}
            </>
          ),
          foreground: (
            <>
              {referencePoints.map((point, index) => (
                <ReferencePoint
                  key={point.id ?? `reference-point-${index}`}
                  id={point.id}
                  x={point.x}
                  y={point.y}
                  xKey={point.xKey ?? xKey}
                  yKey={point.yKey}
                  xScale={xScale}
                  xDomain={resolvedXDomain}
                  yDomain={yDomain}
                  label={point.label}
                  color={point.color}
                  size={point.size}
                  shape={point.shape}
                  labelPosition={point.labelPosition}
                  class={point.class}
                />
              ))}
              <CartesianActiveCrosshair
                activeIndex={effectiveActiveIndex}
                activeSeries={activeSeries}
                visibleSeries={visibleSeries}
                xKey={xKey}
                xScale={xScale}
                xDomain={resolvedXDomain}
                yDomain={yDomain}
                tooltip={tooltip}
                defaultMode="nearest"
              />
              {plotForeground}
            </>
          ),
          axes: (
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
              {referenceLines.map((line, index) => (
                <ReferenceLine
                  key={index}
                  x={line.x}
                  y={line.y}
                  yDomain={yDomain}
                  yScale={yScaleKind}
                  label={line.label}
                  color={line.color}
                  strokeWidth={line.strokeWidth}
                  strokeDasharray={line.strokeDasharray}
                  yKey={line.yKey}
                  xKey={xKey}
                  xScale={xScale}
                  xDomain={resolvedXDomain}
                />
              ))}
            </>
          ),
        }}
      />
    </CartesianChartFrame>
  );
};
