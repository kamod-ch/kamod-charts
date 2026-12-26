export { ChartDescriptionInput, DataTable, DataTableColumn, DataTableProps, buildChartDescription } from './accessibility/index.js';
export { TransitionOptions, barKey, defaultChartAnimate, domainKey, interpolateValue, pointKey, prefersReducedMotion, resolveChartAnimate, scatterPointKey, shouldAnimate, sliceKey, uniquifyKeys, useReducedMotion } from './animation/index.js';
export { C as ChartAnimate, a as ChartAnimateOptions, b as ChartMotionEasing, c as ChartMotionPreset, d as ChartReducedMotionPolicy, R as ResolvedChartAnimate } from './types-vhy5Wa3f.js';
export { AxisScaleOptions, TickFormatOptions, TickFormatter, TickValue, XAxis, XAxisProps, YAxis, YAxisProps, formatTick, inferNumericTickFormatSpecifier, useAxisScale } from './axes/index.js';
export { A as AxisScale, a as AxisTick, b as AxisTickValue, g as getScalePosition, c as getTicks } from './ticks-B5GwWezP.js';
export { P as PreparedAxisTick, T as TickCollisionOptions, a as TickCollisionStrategy, e as estimateTickLabelWidth, p as prepareAxisTicks, t as truncateTickLabel } from './tick-collision-BnKxhH61.js';
export { AreaChart } from './charts/area-chart.js';
export { BarChart } from './charts/bar-chart.js';
export { ComposedChart, composedAxisError, composedContinuousBarMessage, composedPointBarMessage } from './charts/composed-chart.js';
export { B as BarStackGroup, s as stackAxisMismatchMessage, a as stackContinuousBarMessage, b as stackGeometryMismatchMessage, c as stackUnitMismatchMessage } from './stack-groups-CM2U3jpm.js';
export { FunnelChart } from './charts/funnel-chart.js';
export { GaugeChart } from './charts/gauge-chart.js';
export { HeatmapChart } from './charts/heatmap-chart.js';
export { TreemapChart, TreemapChartProps } from './charts/treemap-chart.js';
export { WaterfallChart, WaterfallChartProps } from './charts/waterfall-chart.js';
export { CandlestickChart, CandlestickChartProps } from './charts/candlestick-chart.js';
export { SankeyChart, SankeyChartProps } from './charts/sankey-chart.js';
export { SunburstChart, SunburstChartProps } from './charts/sunburst-chart.js';
export { BoxPlotChart, BoxPlotChartProps, BoxPlotInput } from './charts/box-plot-chart.js';
export { CalendarHeatmap, CalendarHeatmapProps } from './charts/calendar-heatmap-chart.js';
export { LineChart } from './charts/line-chart.js';
export { RadarChart } from './charts/radar-chart.js';
export { RadialBarChart } from './charts/radial-bar-chart.js';
import * as preact from 'preact';
import { JSX, ComponentChildren } from 'preact';
import { A as AreaChartProps, g as CartesianXBrushOptions, L as LineChartProps, h as LineCurve, i as CartesianActiveSelection, X as XViewportChangeReason, j as ChartFormatOptions } from './types-Dp1ibfR5.js';
export { k as AreaFill, l as AreaGradientDirection, m as AreaGradientFill, B as BarChartProps, n as BarDatumContext, o as BarFill, p as BarRenderContext, q as BarSeriesConfig, r as BarValueLabelContext, s as BarValueLabelOptions, t as CartesianLegendOptions, u as CartesianReferenceArea, v as CartesianReferenceLine, w as CartesianReferencePoint, x as CartesianReferenceSegment, y as CartesianReferenceSegmentPoint, z as CartesianSeriesConfig, E as CartesianTooltipContext, F as CartesianTooltipMode, G as CartesianTooltipOptions, H as CartesianTooltipSeriesValue, I as CircularVariant, J as ComposedAreaSeriesConfig, K as ComposedBarSeriesConfig, C as ComposedChartProps, M as ComposedLineSeriesConfig, a as ComposedSeriesConfig, N as ComposedYAxisConfig, O as DEFAULT_INNER_RADIUS_RATIO, Q as DEFAULT_PIE_ACTIVE_OFFSET, c as DonutCenterContent, d as DonutCenterContext, D as DonutChartProps, e as DonutFormatTotal, b as DonutVariant, R as FULL_PIE_END_ANGLE, T as FULL_PIE_START_ANGLE, U as HALF_PIE_CENTER_Y_RATIO, V as HALF_PIE_END_ANGLE, W as HALF_PIE_START_ANGLE, Y as LineSeriesConfig, Z as MAX_INNER_RADIUS_RATIO, f as PieChartProps, _ as PieDatum, $ as PieLabelCollision, a0 as PieLabelLineOptions, a1 as PieLabelOptions, P as PieLabels, a2 as PieLayoutLabelOptions, a3 as PieLayoutPlotArea, a4 as PieLegendOptions, a5 as PieRose, a6 as PieRoseOptions, a7 as PieSliceContext, a8 as PieSortComparator, a9 as PieTooltipOptions, aa as PointRenderContext, ab as RenderBar, ac as RenderPoint, ad as ResolvePieLayoutOptions, ae as ResolvedPieLayout, af as ScatterCategoryConfig, ag as ScatterCategoryValue, S as ScatterChartProps, ah as ScatterPointContext, ai as ScatterSeriesConfig, aj as ScatterSizeScale, ak as computeOutsideLabelGeometry, al as computeOutsideLabelGutter, am as computeRoseOuterRadius, an as layoutPieLabels, ao as normalizePieData, ap as normalizePieValue, aq as normalizeRoseScale, ar as resolveNextActiveIndexAfterHide, as as resolvePieLabelOptions, at as resolvePieLayout, au as resolvePieOuterRadius, av as resolvePieRoseOptions, aw as resolveRoseMinRadius } from './types-Dp1ibfR5.js';
import { N as NumericDataAccessor, a as DomainDataAccessor, C as ChartCartesianScaleKind, D as DataAccessor } from './types-BCX9PHx4.js';
export { A as AccessorFor, b as ChartAccessibilityOptions, c as ChartClippingOptions, d as ChartContextValue, e as ChartDefsSlotOptions, f as ChartDimensionsInput, g as ChartInteraction, h as ChartMargin, i as ChartNullableValue, j as ChartOrientation, k as ChartPlotLayers, l as ChartPrimitiveValue, m as ChartRect, n as ChartRootProps, o as ChartSeries, p as ChartSize, q as ChartSurfaceSvgOptions, r as ChartSvgProps, K as KeysAssignableTo } from './types-BCX9PHx4.js';
import { C as ChartXViewportDomain } from './x-viewport-mePy9Sfl.js';
export { a as CartesianYAutoscale, R as ResolvedTooltipPlacement, T as TooltipPlacement, b as TooltipPlacementInput, c as TooltipPlacementResult, d as calculateTooltipPlacement, e as clampTooltipPosition, f as clampXViewportDomain, g as createTrailingTimeWindowDomain, i as inferContinuousXDomainFromData, h as intersectContinuousXDomains, j as isContinuousCartesianXScale, n as normalizeChartXDomain, p as panXViewportDomain, r as resolveControlledChartXDomain, k as resolveFollowWindow, l as resolveSynchronizedXExtents, u as unionContinuousXDomains, v as viewBoxToContainerPixels, z as zoomXViewportDomain } from './x-viewport-mePy9Sfl.js';
export { PieChart } from './charts/pie-chart.js';
export { DonutChart } from './charts/donut-chart.js';
export { ScatterChart } from './charts/scatter-chart.js';
export { Chart, ChartProvider, ChartRoot, ChartSurface, ChartSurfaceProps, NormalizedAccessor, PlotArea, PlotAreaProps, ResponsiveContainer, ResponsiveContainerProps, ResponsiveContainerRenderState, calculatePlotArea, clampDimension, createPlotClipPathId, defaultChartMargin, defaultEmptyState, normalizeAccessor, normalizeMargin, readAccessor, resolveChartSize, useChartContext } from './core/index.js';
export { CartesianHitResult, ChartPointerClientEvent, ChartPointerPosition, KeyboardNavigationOptions, KeyboardNavigationState, createChartKeyboardHandler, findNearestPoint, findNearestProjectedPoint, findNearestProjectedX, getNearestIndexByX, getPointerPosition } from './interaction/index.js';
export { DownsampleOptions, MinMaxDownsampleOptions, MinMaxDownsamplePoint, SegmentedMinMaxDownsampleOptions, SegmentedMinMaxDownsampleResult, SegmentedMinMaxDownsampleSegment, bisectDate, downsampleByStride, downsampleMinMax, downsampleMinMaxSegmented, getLargeDatasetWarning, shouldReduceMarkers } from './performance/index.js';
export { CartesianXBrush, CartesianXBrushChangeReason, CartesianXBrushProps, Crosshair, CrosshairProps, Grid, GridProps, Legend, LegendItem, LegendProps, LiveRegion, LiveRegionProps, ReferenceArea, ReferenceAreaProps, ReferenceLine, ReferenceLineProps, ReferencePoint, ReferencePointLabelPosition, ReferencePointProps, ReferencePointShape, ReferenceSegment, ReferenceSegmentEndpoint, ReferenceSegmentLabelPosition, ReferenceSegmentProps, Tooltip, TooltipProps } from './primitives/index.js';
export { BandChartScale, BandScaleOptions, LinearChartScale, LinearScaleOptions, PointChartScale, PointScaleOptions, TimeChartScale, TimeScaleOptions, createBandScale, createLinearScale, createPointScale, createTimeScale } from './scales/index.js';
export { C as CategoricalDomain, a as ContinuousDomain, b as ContinuousDomainOptions, c as ContinuousDomainValue, D as DomainPadding, N as NumericDomain, S as ScaleKind, T as TimeDomain, e as ensureNumericDomain, i as includeZero, d as inferCategoricalDomain, f as inferNumericDomain, g as inferTimeDomain, t as toNumber } from './domain-DRh9lbdv.js';
export { L as LogChartScale, a as LogScaleOptions, c as createLogScale, i as inferPositiveDomain, b as isLogDomain, l as logBaselineMarkMessage, d as logIncludeZeroMessage, e as logNonPositiveDomainMessage } from './log-scale-CzlObBRy.js';
export { C as CartesianPoint, a as CartesianScaleOptions, i as inferCombinedNumericDomain } from './cartesian-uPkFDGqr.js';
export { A as AreaSeries, a as AreaSeriesProps, B as BarSeries, b as BarSeriesProps, L as LineSeries, c as LineSeriesProps, P as PieSeries, d as PieSeriesProps, S as ScatterSeries, e as ScatterSeriesProps, f as StackSeries, g as StackedAreaSeries, h as StackedAreaSeriesProps, i as StackedLineSeries, j as StackedLineSeriesEntry, k as StackedLineSeriesProps, l as StackedValue, m as getSignedStackValues, n as getStackedValues, o as inferGroupedDomain, p as inferStackedDomain, s as signedStackExtent } from './stacked-line-series-1FYLUM5c.js';
export { getStackedSeriesValueAt, stackedLayerToCartesianPoints } from './series/index.js';
import 'd3-scale';
import './hierarchy-DNsWQ8xf.js';

declare const composedDuplicateYAxisMessage = "[kamod-charts] ComposedChart yAxes ids must be unique.";
declare const composedYAxisOrientationMessage = "[kamod-charts] ComposedChart supports one left y axis and one right y axis.";
declare const composedMissingDefaultYAxisMessage = "[kamod-charts] ComposedChart needs a left y axis when a series or reference omits yAxisId.";
declare const composedConflictingYDomainMessage = "[kamod-charts] ComposedChart yDomain conflicts with the primary y axis domain. Set the domain on that axis.";
declare const composedUnknownYAxisMessage: (id: string) => string;

type LineChartWithXBrushProps<TDatum> = LineChartProps<TDatum> & {
    xBrush: boolean | CartesianXBrushOptions;
};
declare const LineChartWithXBrush: <TDatum>(props: LineChartWithXBrushProps<TDatum>) => preact.JSX.Element;
type AreaChartWithXBrushProps<TDatum> = AreaChartProps<TDatum> & {
    xBrush: boolean | CartesianXBrushOptions;
};
declare const AreaChartWithXBrush: <TDatum>(props: AreaChartWithXBrushProps<TDatum>) => preact.JSX.Element;

interface SparklineProps<TDatum> {
    data: readonly TDatum[];
    valueKey: NumericDataAccessor<NoInfer<TDatum>>;
    xKey?: DomainDataAccessor<NoInfer<TDatum>>;
    xScale?: ChartCartesianScaleKind;
    xDomain?: ChartXViewportDomain;
    width?: number;
    height?: number;
    /** Accessible name for the sparkline chart surface. */
    label: string;
    /** Short trend description (e.g. “Up 3% in the last hour”). */
    trendSummary?: string;
    connectNulls?: boolean;
    curve?: LineCurve;
    color?: string;
    class?: string;
}
/** Compact line preset — same LineChart layout/scales, minimal chrome. */
declare const Sparkline: <TDatum>({ data, valueKey, xKey, xScale, xDomain, width, height, label, trendSummary, connectNulls, curve, color, class: className, }: SparklineProps<TDatum>) => JSX.Element;

type SyncX = string | number | Date | null | undefined;
/**
 * Row index for a shared X selection.
 *
 * `point` and `band` match the canonical category exactly (string, or the
 * decimal form of a finite number). They never call `Date.parse`.
 * `linear` uses numeric distance and ignores `maxDeltaMs`.
 * `time` uses finite timestamps and `maxDeltaMs`.
 * Equal distances keep the earliest row. Invalid rows are skipped.
 *
 * When `xScale` is omitted, strings that `Date.parse` accepts are still
 * compared as timestamps. Year labels such as "2026" therefore snap to the
 * nearest parsed year; pass `point` or `band` for categories.
 */
declare const findNearestDatumIndexByX: <TDatum>(data: readonly TDatum[], xKey: DataAccessor<TDatum, SyncX>, targetX: SyncX, options?: {
    maxDeltaMs?: number;
    xScale?: ChartCartesianScaleKind;
}) => number | null;

type UseSynchronizedCartesianSelectionOptions = {
    initialXValue?: string | number | Date | null;
    maxDeltaMs?: number;
};
/**
 * Shared X selection for multiple cartesian charts (nearest timestamp by default).
 */
declare const useSynchronizedCartesianSelection: ({ initialXValue, maxDeltaMs, }?: UseSynchronizedCartesianSelectionOptions) => {
    xValue: string | number | Date | null;
    setXValue: (next: string | number | Date | null) => void;
    createChartHandlers: <TDatum>({ data, xKey, xScale, onActiveChange, }: {
        data: readonly TDatum[];
        xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
        xScale?: ChartCartesianScaleKind;
        onActiveChange?: (selection: CartesianActiveSelection) => void;
    }) => {
        activeIndex: number | null;
        onActiveChange: (selection: CartesianActiveSelection) => void;
    };
};

type UseSynchronizedCartesianXDomainOptions = {
    initialXDomain?: ChartXViewportDomain;
};
/**
 * Shared X viewport (timestamps / numeric domain) for multiple cartesian charts.
 * Emits only on user-driven `onXViewportChange`; `setXDomain` from the parent does not echo.
 */
declare const useSynchronizedCartesianXDomain: ({ initialXDomain, }?: UseSynchronizedCartesianXDomainOptions) => {
    xDomain: ChartXViewportDomain | undefined;
    setXDomain: (next: ChartXViewportDomain | undefined) => void;
    createChartViewportHandlers: <TDatum>({ data, xKey, xScale, onXViewportChange, peerExtents, }: {
        data: readonly TDatum[];
        xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
        xScale?: ChartCartesianScaleKind;
        onXViewportChange?: (domain: ChartXViewportDomain, reason: XViewportChangeReason) => void;
        /** Additional chart extents included when clamping user gestures (unequal sampling / widths). */
        peerExtents?: readonly (ChartXViewportDomain | null)[];
    }) => {
        xDomain: ChartXViewportDomain | undefined;
        onXViewportChange: (domain: ChartXViewportDomain, reason: XViewportChangeReason) => void;
        chartExtents: ChartXViewportDomain | null;
        syncExtents: ChartXViewportDomain | null;
    };
    resolveSharedExtents: (chartExtentsList: readonly (ChartXViewportDomain | null)[], xScale?: ChartCartesianScaleKind) => ChartXViewportDomain | null;
};

type TimeSeriesDuplicatePolicy = "reject" | "replace" | "allow";
/** How late-arriving points are handled (never silently re-sorts the whole buffer). */
type TimeSeriesOutOfOrderPolicy = "reject" | "drop" | "reorder-window";
interface TimeSeriesBufferOptions<T> {
    capacity: number;
    readTime: (item: T) => number;
    /** Drop points older than `newest - retentionMs` after each append. */
    retentionMs?: number;
    duplicatePolicy?: TimeSeriesDuplicatePolicy;
    outOfOrderPolicy?: TimeSeriesOutOfOrderPolicy;
    /** Only used with `reorder-window`; late points older than this span are dropped. */
    reorderWindowMs?: number;
}
interface TimeSeriesAppendStats {
    accepted: number;
    rejected: number;
    dropped: number;
    replaced: number;
}
interface TimeSeriesTrailingView<T> {
    items: readonly T[];
    domain: readonly [Date, Date];
    /**
     * True when a sample older than the inclusive window start is still stored,
     * or was evicted by capacity or retention. False for an empty buffer, after
     * `clear()`, and when every evicted sample still falls inside the window.
     */
    clippedStart: boolean;
}
declare class TimeSeriesBuffer<T> {
    private readonly options;
    private items;
    private times;
    /** Oldest timestamp removed from the front by capacity or retention. */
    private evictedTime;
    /** Newest timestamp removed from the front by capacity or retention. */
    private newestEvicted;
    constructor(options: TimeSeriesBufferOptions<T>);
    get size(): number;
    get newestTime(): number | null;
    get oldestTime(): number | null;
    get oldestEvictedTime(): number | null;
    get newestEvictedTime(): number | null;
    /** Returns the internal ordered snapshot (new array reference). */
    toArray(): readonly T[];
    clear(): void;
    append(batch: readonly T[]): TimeSeriesAppendStats;
    appendOne(item: T): keyof TimeSeriesAppendStats;
    private insert;
    viewTrailing(windowMs: number, endMs?: number): TimeSeriesTrailingView<T>;
    private findDuplicateIndex;
    private insertAt;
    private trim;
}

type TimeSeriesBufferMode = "live" | "paused";
/** Clock and one-shot timer used to coalesce visual refreshes. */
interface TimeSeriesVisualScheduler {
    now: () => number;
    request: (callback: () => void, delayMs: number) => number;
    cancel: (id: number) => void;
}
interface UseTimeSeriesBufferOptions<T> extends TimeSeriesBufferOptions<T> {
    /** Trailing window for live follow (default 5 minutes). */
    windowMs?: number;
    /** Max visual refresh rate while live (default 30 fps). */
    maxUpdateFps?: number;
    now?: () => number;
    /** Replaces animation frames and timeouts. Tests pass a manual clock. */
    scheduler?: TimeSeriesVisualScheduler;
}
interface TimeSeriesBufferView<T> {
    data: readonly T[];
    xDomain: ChartXViewportDomain;
    clippedStart: boolean;
}
interface UseTimeSeriesBufferResult<T> {
    view: TimeSeriesBufferView<T>;
    mode: TimeSeriesBufferMode;
    pause: () => void;
    resumeLive: () => void;
    append: (batch: readonly T[]) => TimeSeriesAppendStats;
    clear: () => void;
    /**
     * True when retention or capacity discarded a sample that belonged to the
     * frozen pause window. A series that simply starts inside the window stays false.
     */
    historyTruncated: boolean;
}
declare const useTimeSeriesBuffer: <T>({ windowMs, maxUpdateFps, now, scheduler, ...bufferOptions }: UseTimeSeriesBufferOptions<T>) => UseTimeSeriesBufferResult<T>;

type ChartFormatContextValue = ChartFormatOptions;
declare const ChartFormatProvider: ({ value, children, }: {
    value: ChartFormatContextValue;
    children: ComponentChildren;
}) => preact.JSX.Element;
declare const useChartFormat: (override?: ChartFormatOptions) => ChartFormatContextValue;
declare const createChartNumberFormatter: (format?: ChartFormatOptions) => Intl.NumberFormat;
declare const createChartDateFormatter: (format?: ChartFormatOptions) => Intl.DateTimeFormat;

type HistogramBin = {
    index: number;
    /** Left edge (inclusive). */
    left: number;
    /** Right edge: exclusive for interior bins; inclusive for the last bin. */
    right: number;
    count: number;
};
type HistogramBinsResult = {
    bins: HistogramBin[];
    /** Valid numeric samples assigned to exactly one bin. */
    assignedCount: number;
    /** Ignored `null`, `undefined`, and non-finite numbers. */
    skippedCount: number;
    edges: readonly number[];
};
type ComputeHistogramBinsOptions = {
    /**
     * Number of equal-width bins when `edges` is omitted.
     * Ignored when `edges` is provided.
     */
    binCount?: number;
    /** Monotonic bin edges (`length = binCount + 1`). Overrides `binCount`. */
    edges?: readonly number[];
};
/**
 * Count-based histogram binning.
 * Interval rule: `[left, right)` for all bins except the last, which is `[left, right]` (right inclusive).
 */
declare const computeHistogramBins: (values: readonly (number | null | undefined)[], options?: ComputeHistogramBinsOptions) => HistogramBinsResult;
declare const formatHistogramBinInterval: (bin: HistogramBin, isLast: boolean) => string;
declare const histogramBinsToBarData: (result: HistogramBinsResult) => Array<{
    bin: string;
    count: number;
    left: number;
    right: number;
}>;

export { AreaChartProps, AreaChartWithXBrush, CartesianActiveSelection, CartesianXBrushOptions, ChartCartesianScaleKind, ChartFormatOptions, ChartFormatProvider, ChartXViewportDomain, DataAccessor, DomainDataAccessor, LineChartProps, LineChartWithXBrush, LineCurve, NumericDataAccessor, Sparkline, TimeSeriesBuffer, XViewportChangeReason, composedConflictingYDomainMessage, composedDuplicateYAxisMessage, composedMissingDefaultYAxisMessage, composedUnknownYAxisMessage, composedYAxisOrientationMessage, computeHistogramBins, createChartDateFormatter, createChartNumberFormatter, findNearestDatumIndexByX, formatHistogramBinInterval, histogramBinsToBarData, useChartFormat, useSynchronizedCartesianSelection, useSynchronizedCartesianXDomain, useTimeSeriesBuffer };
export type { AreaChartWithXBrushProps, ComputeHistogramBinsOptions, HistogramBin, HistogramBinsResult, SparklineProps, TimeSeriesAppendStats, TimeSeriesBufferMode, TimeSeriesBufferOptions, TimeSeriesBufferView, TimeSeriesDuplicatePolicy, TimeSeriesOutOfOrderPolicy, TimeSeriesTrailingView, TimeSeriesVisualScheduler, UseTimeSeriesBufferOptions, UseTimeSeriesBufferResult };
