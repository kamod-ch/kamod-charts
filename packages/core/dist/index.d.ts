export { ChartDescriptionInput, DataTable, DataTableColumn, DataTableProps, buildChartDescription } from './accessibility/index.js';
export { TransitionOptions, barKey, defaultChartAnimate, domainKey, interpolateValue, pointKey, prefersReducedMotion, resolveChartAnimate, scatterPointKey, shouldAnimate, sliceKey, uniquifyKeys, useReducedMotion } from './animation/index.js';
export { C as ChartAnimate, a as ChartAnimateOptions, b as ChartMotionEasing, c as ChartMotionPreset, d as ChartReducedMotionPolicy, R as ResolvedChartAnimate } from './types-vhy5Wa3f.js';
export { AxisScaleOptions, TickFormatOptions, TickFormatter, TickValue, XAxis, XAxisProps, YAxis, YAxisProps, formatTick, inferNumericTickFormatSpecifier, useAxisScale } from './axes/index.js';
export { A as AxisScale, a as AxisTick, b as AxisTickValue, g as getScalePosition, c as getTicks } from './ticks-CCA8_fQW.js';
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
import { A as AreaChartProps, j as CartesianXBrushOptions, L as LineChartProps, k as LineCurve, g as CartesianActiveSelection, h as XViewportChangeReason, l as ChartFormatOptions } from './types-L4PWCe1o.js';
export { m as AreaFill, n as AreaGradientDirection, o as AreaGradientFill, B as BarChartProps, p as BarDatumContext, q as BarFill, r as BarRenderContext, s as BarSeriesConfig, t as BarValueLabelContext, u as BarValueLabelOptions, v as CartesianLegendOptions, w as CartesianReferenceArea, x as CartesianReferenceLine, y as CartesianReferencePoint, z as CartesianReferenceSegment, E as CartesianReferenceSegmentPoint, F as CartesianSeriesConfig, G as CartesianTooltipContext, H as CartesianTooltipMode, I as CartesianTooltipOptions, J as CartesianTooltipSeriesValue, K as CircularVariant, M as ComposedAreaSeriesConfig, N as ComposedBarSeriesConfig, C as ComposedChartProps, O as ComposedLineSeriesConfig, a as ComposedSeriesConfig, Q as ComposedYAxisConfig, R as DEFAULT_INNER_RADIUS_RATIO, T as DEFAULT_PIE_ACTIVE_OFFSET, c as DonutCenterContent, d as DonutCenterContext, D as DonutChartProps, e as DonutFormatTotal, b as DonutVariant, U as FULL_PIE_END_ANGLE, V as FULL_PIE_START_ANGLE, W as HALF_PIE_CENTER_Y_RATIO, Y as HALF_PIE_END_ANGLE, Z as HALF_PIE_START_ANGLE, _ as LineSeriesConfig, $ as MAX_INNER_RADIUS_RATIO, f as PieChartProps, a0 as PieDatum, a1 as PieLabelCollision, a2 as PieLabelLineOptions, a3 as PieLabelOptions, P as PieLabels, a4 as PieLayoutLabelOptions, a5 as PieLayoutPlotArea, a6 as PieLegendOptions, a7 as PieRose, a8 as PieRoseOptions, a9 as PieSliceContext, aa as PieSortComparator, ab as PieTooltipOptions, ac as PointRenderContext, ad as RenderBar, ae as RenderPoint, af as ResolvePieLayoutOptions, ag as ResolvedPieLayout, ah as ScatterCategoryConfig, ai as ScatterCategoryValue, S as ScatterChartProps, aj as ScatterPointContext, ak as ScatterSeriesConfig, al as ScatterSizeScale, am as computeOutsideLabelGeometry, an as computeOutsideLabelGutter, ao as computeRoseOuterRadius, ap as layoutPieLabels, aq as normalizePieData, ar as normalizePieValue, as as normalizeRoseScale, at as resolveNextActiveIndexAfterHide, au as resolvePieLabelOptions, av as resolvePieLayout, aw as resolvePieOuterRadius, ax as resolvePieRoseOptions, ay as resolveRoseMinRadius } from './types-L4PWCe1o.js';
import { N as NumericDataAccessor, b as DomainDataAccessor, C as ChartCartesianScaleKind, D as DataAccessor } from './types-BaIKWa9O.js';
export { A as AccessorFor, c as ChartAccessibilityOptions, d as ChartClippingOptions, e as ChartContextValue, f as ChartDefsSlotOptions, g as ChartDimensionsInput, h as ChartInteraction, a as ChartMargin, i as ChartNullableValue, j as ChartOrientation, k as ChartPlotLayers, l as ChartPrimitiveValue, m as ChartRect, n as ChartRootProps, o as ChartSeries, p as ChartSize, q as ChartSurfaceSvgOptions, r as ChartSvgProps, K as KeysAssignableTo } from './types-BaIKWa9O.js';
import { C as ChartXViewportDomain } from './x-viewport-Deevp09F.js';
export { a as CartesianYAutoscale, R as ResolvedTooltipPlacement, T as TooltipPlacement, b as TooltipPlacementInput, c as TooltipPlacementResult, d as calculateTooltipPlacement, e as clampTooltipPosition, f as clampXViewportDomain, g as createTrailingTimeWindowDomain, i as inferContinuousXDomainFromData, h as intersectContinuousXDomains, j as isContinuousCartesianXScale, n as normalizeChartXDomain, p as panXViewportDomain, r as resolveControlledChartXDomain, k as resolveFollowWindow, l as resolveSynchronizedXExtents, u as unionContinuousXDomains, v as viewBoxToContainerPixels, z as zoomXViewportDomain } from './x-viewport-Deevp09F.js';
export { PieChart } from './charts/pie-chart.js';
export { DonutChart } from './charts/donut-chart.js';
export { ScatterChart } from './charts/scatter-chart.js';
export { MultiPaneChart, MultiPaneChartPane, MultiPaneChartProps } from './charts/multi-pane-chart.js';
export { Chart, ChartProvider, ChartRoot, ChartSurface, ChartSurfaceProps, NormalizedAccessor, PlotArea, PlotAreaProps, ResponsiveContainer, ResponsiveContainerProps, ResponsiveContainerRenderState, calculatePlotArea, clampDimension, createPlotClipPathId, defaultChartMargin, defaultEmptyState, normalizeAccessor, normalizeMargin, readAccessor, resolveChartSize, useChartContext } from './core/index.js';
export { CartesianHitResult, ChartPointerClientEvent, ChartPointerPosition, KeyboardNavigationOptions, KeyboardNavigationState, createChartKeyboardHandler, findNearestPoint, findNearestProjectedPoint, findNearestProjectedX, getNearestIndexByX, getPointerPosition } from './interaction/index.js';
export { DownsampleOptions, MinMaxDownsampleOptions, MinMaxDownsamplePoint, SegmentedMinMaxDownsampleOptions, SegmentedMinMaxDownsampleResult, SegmentedMinMaxDownsampleSegment, bisectDate, downsampleByStride, downsampleMinMax, downsampleMinMaxSegmented, getLargeDatasetWarning, shouldReduceMarkers } from './performance/index.js';
export { CartesianXBrush, CartesianXBrushChangeReason, CartesianXBrushProps, Crosshair, CrosshairProps, Grid, GridProps, Legend, LegendItem, LegendProps, LiveRegion, LiveRegionProps, ReferenceArea, ReferenceAreaProps, ReferenceLine, ReferenceLineProps, ReferencePoint, ReferencePointLabelPosition, ReferencePointProps, ReferencePointShape, ReferenceSegment, ReferenceSegmentEndpoint, ReferenceSegmentLabelPosition, ReferenceSegmentProps, Tooltip, TooltipProps } from './primitives/index.js';
export { BandChartScale, BandScaleOptions, LinearChartScale, LinearScaleOptions, PointChartScale, PointScaleOptions, TimeChartScale, TimeScaleOptions, createBandScale, createLinearScale, createPointScale, createTimeScale } from './scales/index.js';
export { C as CategoricalDomain, a as ContinuousDomain, b as ContinuousDomainOptions, c as ContinuousDomainValue, D as DomainPadding, N as NumericDomain, S as ScaleKind, T as TimeDomain, e as ensureNumericDomain, i as includeZero, d as inferCategoricalDomain, f as inferNumericDomain, g as inferTimeDomain, t as toNumber } from './domain-C6C0YPQr.js';
export { L as LogChartScale, a as LogScaleOptions, c as createLogScale, i as inferPositiveDomain, b as isLogDomain, l as logBaselineMarkMessage, d as logIncludeZeroMessage, e as logNonPositiveDomainMessage } from './log-scale-CinSsH9h.js';
export { C as CartesianPoint, a as CartesianScaleOptions, i as inferCombinedNumericDomain } from './cartesian-BMPsTyFG.js';
export { A as AreaSeries, a as AreaSeriesProps, B as BarSeries, b as BarSeriesProps, L as LineSeries, c as LineSeriesProps, P as PieSeries, d as PieSeriesProps, S as ScatterSeries, e as ScatterSeriesProps, f as StackSeries, g as StackedAreaSeries, h as StackedAreaSeriesProps, i as StackedLineSeries, j as StackedLineSeriesEntry, k as StackedLineSeriesProps, l as StackedValue, m as getSignedStackValues, n as getStackedValues, o as inferGroupedDomain, p as inferStackedDomain, s as signedStackExtent } from './stacked-line-series-CWodKo3r.js';
export { getStackedSeriesValueAt, stackedLayerToCartesianPoints } from './series/index.js';
export { e as ChartAggregateMetric, f as ChartAggregateOperation, g as ChartAggregatedDataset, h as ChartAggregationIssue, i as ChartBucketedDataset, d as ChartDataScalar, b as ChartDatasetAggregation, C as ChartDatasetTransform, j as ChartDatasetView, k as ChartFilterOperator, l as ChartRollingDataset, c as ChartRollingMetric, m as ChartRollingWindow, n as ChartTimeAnalyticsIssue, a as ChartTimeBucket, o as aggregateChartDataset, p as bucketChartDataset, r as readChartField, q as readChartTimestamp, s as rollingChartDataset, t as transformChartDataset, v as validateChartAggregation, u as validateChartRollingMetric, w as validateChartTimeBucket } from './time-analytics-DH4BV5Ke.js';
export { ComputeHistogramBinsOptions, HistogramBin, HistogramBinsResult, computeHistogramBins, formatHistogramBinInterval, histogramBinsToBarData } from './data/index.js';
export { ChartController, ChartControllerBindingOptions, ChartControllerOptions, ChartRuntimeAction, ChartRuntimeChange, ChartRuntimeScheduler, ChartRuntimeSnapshot, ChartRuntimeUpdate, createChartController, scheduleChartFrame, useChartController, useChartControllerProps, useChartRuntimeSnapshot } from './runtime/index.js';
export { C as ChartGroupBindingOptions, a as ChartGroupController, b as ChartGroupDomain, c as ChartGroupOptions, d as ChartGroupScale, e as ChartGroupSnapshot, f as ChartGroupX, g as ChartGroupXIndex, h as createChartGroup, i as createChartGroupXIndex, j as inferChartGroupDomain, m as mergeChartGroupDomains, t as toChartGroupViewport, u as useChartGroup, k as useChartGroupProps, l as useChartGroupSnapshot } from './group-preact-CaOSFfeH.js';
export { CHART_SPEC_JSON_SCHEMA, CHART_SPEC_VERSION, ChartRenderer, ChartRendererProps, parseChartSpec } from './spec/index.js';
export { c as CartesianChartSpec, a as ChartSpec, d as ChartSpecCartesianType, e as ChartSpecInteraction, b as ChartSpecIssue, f as ChartSpecLayout, g as ChartSpecResult, C as ChartSpecScale, h as ChartSpecSeries, i as CircularChartSpec, P as PreparedChartDataset, p as prepareChartSpecData } from './prepare-CU87Mpuf.js';
export { DASHBOARD_SPEC_JSON_SCHEMA, DASHBOARD_SPEC_VERSION, DashboardRenderer, DashboardRendererProps, parseDashboardSpec } from './dashboard/index.js';
export { e as DashboardActiveFilter, f as DashboardChartGroup, D as DashboardDatasets, b as DashboardFilterController, g as DashboardFilterCriteria, h as DashboardFilterDefinition, i as DashboardFilterField, c as DashboardFilterSnapshot, j as DashboardLayout, a as DashboardLimits, k as DashboardPanel, l as DashboardSpec, d as DashboardSpecResult, P as PreparedDashboardPanel, m as PreparedDashboardResult, n as createDashboardFilterController, p as prepareDashboardData, r as resolveDashboardFilterSelection } from './types-BIBoLViG.js';
export { OpenUIChartHost, OpenUIChartHostProps, parseOpenUIChartDocument } from './openui/index.js';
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

export { AreaChartProps, AreaChartWithXBrush, CartesianActiveSelection, CartesianXBrushOptions, ChartCartesianScaleKind, ChartFormatOptions, ChartFormatProvider, ChartXViewportDomain, DataAccessor, DomainDataAccessor, LineChartProps, LineChartWithXBrush, LineCurve, NumericDataAccessor, Sparkline, TimeSeriesBuffer, XViewportChangeReason, composedConflictingYDomainMessage, composedDuplicateYAxisMessage, composedMissingDefaultYAxisMessage, composedUnknownYAxisMessage, composedYAxisOrientationMessage, createChartDateFormatter, createChartNumberFormatter, findNearestDatumIndexByX, useChartFormat, useSynchronizedCartesianSelection, useSynchronizedCartesianXDomain, useTimeSeriesBuffer };
export type { AreaChartWithXBrushProps, SparklineProps, TimeSeriesAppendStats, TimeSeriesBufferMode, TimeSeriesBufferOptions, TimeSeriesBufferView, TimeSeriesDuplicatePolicy, TimeSeriesOutOfOrderPolicy, TimeSeriesTrailingView, TimeSeriesVisualScheduler, UseTimeSeriesBufferOptions, UseTimeSeriesBufferResult };
