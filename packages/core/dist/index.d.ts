export { ChartDescriptionInput, buildChartDescription } from './accessibility/index.js';
export { D as DataTable, a as DataTableColumn, b as DataTableProps } from './data-table-seGqYJct.js';
export { TransitionOptions, barKey, defaultChartAnimate, domainKey, interpolateValue, pointKey, prefersReducedMotion, resolveChartAnimate, scatterPointKey, shouldAnimate, sliceKey, uniquifyKeys, useReducedMotion } from './animation/index.js';
export { C as ChartAnimate, a as ChartAnimateOptions, b as ChartMotionEasing, c as ChartMotionPreset, d as ChartReducedMotionPolicy, R as ResolvedChartAnimate } from './types-vhy5Wa3f.js';
export { AxisScaleOptions, TickFormatOptions, TickFormatter, TickValue, XAxis, XAxisProps, YAxis, YAxisProps, formatTick, inferNumericTickFormatSpecifier, useAxisScale } from './axes/index.js';
export { A as AxisScale, a as AxisTick, b as AxisTickValue, g as getScalePosition, c as getTicks } from './ticks-B_KtcBMN.js';
export { P as PreparedAxisTick, T as TickCollisionOptions, a as TickCollisionStrategy, e as estimateTickLabelWidth, p as prepareAxisTicks, t as truncateTickLabel } from './tick-collision-DmNK1AU3.js';
export { AreaChart } from './charts/area-chart.js';
export { BarChart } from './charts/bar-chart.js';
export { ComposedChart, composedAxisError, composedContinuousBarMessage, composedPointBarMessage } from './charts/composed-chart.js';
export { B as BarStackGroup, s as stackAxisMismatchMessage, a as stackContinuousBarMessage, b as stackGeometryMismatchMessage, c as stackUnitMismatchMessage } from './stack-groups-CM2U3jpm.js';
export { FunnelChart } from './charts/funnel-chart.js';
export { GaugeChart } from './charts/gauge-chart.js';
export { HeatmapChart } from './charts/heatmap-chart.js';
export { TreemapChart, TreemapChartProps } from './charts/treemap-chart.js';
export { WaterfallChart, WaterfallChartProps } from './charts/waterfall-chart.js';
export { ComparisonChart, ComparisonChartProps, ComparisonDomain, ComparisonInput, ComparisonPeriodRow, ComparisonRow, ComparisonSort, ComparisonStatus, ComparisonVariant, DumbbellChart, SlopeChart, comparisonDomain, comparisonFromPeriodRows, formatComparisonDelta, formatComparisonRelative, prepareComparisonRows, serializeComparisonCsv } from './charts/comparison-chart.js';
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
import { A as AreaChartProps, u as CartesianXBrushOptions, L as LineChartProps, k as LineCurve, g as CartesianActiveSelection, h as XViewportChangeReason, v as ChartFormatKind, w as ChartFormatOptions } from './types-BRfFUClc.js';
export { j as AreaFill, x as AreaGradientDirection, y as AreaGradientFill, B as BarChartProps, z as BarDatumContext, l as BarFill, E as BarRenderContext, F as BarSeriesConfig, G as BarValueLabelContext, H as BarValueLabelOptions, I as CalloutPreferredPosition, J as CartesianLegendOptions, K as CartesianReferenceArea, M as CartesianReferenceLine, N as CartesianReferencePoint, O as CartesianReferenceSegment, Q as CartesianReferenceSegmentPoint, T as CartesianSeriesConfig, U as CartesianTooltipContext, V as CartesianTooltipMode, W as CartesianTooltipOptions, Y as CartesianTooltipSeriesValue, Z as ChartAxisFormatOptions, _ as ChartCallout, m as CircularVariant, $ as ComposedAreaSeriesConfig, a0 as ComposedBarSeriesConfig, C as ComposedChartProps, a1 as ComposedLineSeriesConfig, a as ComposedSeriesConfig, a2 as ComposedYAxisConfig, a3 as DEFAULT_INNER_RADIUS_RATIO, a4 as DEFAULT_PIE_ACTIVE_OFFSET, c as DonutCenterContent, d as DonutCenterContext, D as DonutChartProps, e as DonutFormatTotal, b as DonutVariant, a5 as EndLabelOptions, a6 as EndLabelStaleMode, a7 as FULL_PIE_END_ANGLE, a8 as FULL_PIE_START_ANGLE, a9 as HALF_PIE_CENTER_Y_RATIO, aa as HALF_PIE_END_ANGLE, ab as HALF_PIE_START_ANGLE, ac as LineSeriesConfig, ad as MAX_INNER_RADIUS_RATIO, f as PieChartProps, ae as PieDatum, af as PieLabelCollision, ag as PieLabelLineOptions, ah as PieLabelOptions, P as PieLabels, ai as PieLayoutLabelOptions, aj as PieLayoutPlotArea, ak as PieLegendOptions, o as PieRose, al as PieRoseOptions, p as PieSliceContext, n as PieSortComparator, am as PieTooltipOptions, an as PointRenderContext, ao as RenderBar, R as RenderPoint, ap as ResolvePieLayoutOptions, aq as ResolvedPieLayout, ar as ScatterCategoryConfig, q as ScatterCategoryValue, S as ScatterChartProps, as as ScatterPointContext, at as ScatterSeriesConfig, r as ScatterSizeScale, t as StackMissingMode, s as StackSeries, au as StackedValue, av as computeOutsideLabelGeometry, aw as computeOutsideLabelGutter, ax as computeRoseOuterRadius, ay as getSignedStackValues, az as getStackedValues, aA as inferGroupedDomain, aB as inferStackedDomain, aC as isCompleteStackIndex, aD as isDefinedStackBaselineIndex, aE as isDefinedStackSeriesIndex, aF as isFiniteStackValue, aG as layoutPieLabels, aH as normalizePieData, aI as normalizePieValue, aJ as normalizeRoseScale, aK as resolveNextActiveIndexAfterHide, aL as resolvePieLabelOptions, aM as resolvePieLayout, aN as resolvePieOuterRadius, aO as resolvePieRoseOptions, aP as resolveRoseMinRadius, aQ as signedStackExtent } from './types-BRfFUClc.js';
import { N as NumericDataAccessor, b as DomainDataAccessor, C as ChartCartesianScaleKind, D as DataAccessor } from './types-DSgph6Vm.js';
export { A as AccessorFor, c as ChartAccessibilityOptions, d as ChartClippingOptions, e as ChartContextValue, f as ChartDefsSlotOptions, g as ChartDimensionsInput, h as ChartInteraction, a as ChartMargin, i as ChartNullableValue, j as ChartOrientation, k as ChartPlotLayers, l as ChartPrimitiveValue, m as ChartRect, n as ChartRootProps, o as ChartSeries, p as ChartSize, q as ChartSurfaceSvgOptions, r as ChartSvgProps, K as KeysAssignableTo } from './types-DSgph6Vm.js';
import { C as ChartXViewportDomain } from './x-viewport-hoWGuPqn.js';
export { a as CartesianYAutoscale, R as ResolvedTooltipPlacement, T as TooltipPlacement, b as TooltipPlacementInput, c as TooltipPlacementResult, d as calculateTooltipPlacement, e as clampTooltipPosition, f as clampXViewportDomain, g as createTrailingTimeWindowDomain, i as inferContinuousXDomainFromData, h as intersectContinuousXDomains, j as isContinuousCartesianXScale, n as normalizeChartXDomain, p as panXViewportDomain, r as resolveControlledChartXDomain, k as resolveFollowWindow, l as resolveSynchronizedXExtents, u as unionContinuousXDomains, v as viewBoxToContainerPixels, z as zoomXViewportDomain } from './x-viewport-hoWGuPqn.js';
export { PieChart } from './charts/pie-chart.js';
export { DonutChart } from './charts/donut-chart.js';
export { ScatterChart } from './charts/scatter-chart.js';
export { MultiPaneChart, MultiPaneChartPane, MultiPaneChartProps } from './charts/multi-pane-chart.js';
export { SmallMultipleDomain, SmallMultipleLongRow, SmallMultiplePanel, SmallMultipleRow, SmallMultipleYearStatus, SmallMultiples, SmallMultiplesProps, panelSmallMultipleDomain, prepareSmallMultiplePanels, sharedSmallMultipleDomain, smallMultipleYearStatus, smallMultipleYears, syntheticSmallMultiples } from './charts/small-multiples.js';
export { PreparedSurveyEstimate, PreparedSurveyQuestion, SURVEY_NEUTRAL_POLICY, SurveyChart, SurveyChartProps, SurveyEstimateInput, SurveyEstimateStatus, SurveyIntervalChart, SurveyIntervalChartProps, SurveyOptionInput, SurveyOptionShare, SurveyPole, SurveyQuestionInput, SurveyShareStatus, SurveyView, formatPercentagePointChange, formatSurveyPercent, percentagePointChange, prepareSurveyEstimate, prepareSurveyEstimates, prepareSurveyQuestion, prepareSurveyQuestions, roundSurveyPercent, serializeSurveyCsv, serializeSurveyIntervalCsv, surveyEstimateDomain, surveyMetadataLine } from './charts/survey-chart.js';
export { CantonMap, CantonMapProps, HostGeoJsonCollection, HostGeoJsonFeature, JoinedMapRegion, MAP_EMPTY_FILL, MAP_INVALID_FILL, MAP_MISSING_FILL, MAP_ZERO_FILL, MapDatum, MapGeometryKind, MapGeometrySource, MapJoinOptions, MapJoinResult, MapLegendStop, MapNationalValue, MapRegionStatus, MapRing, MapTerritory, MapValueKind, SCHEMATIC_MAP_SOURCE, SCHEMATIC_MAP_VIEWBOX, SWISS_CANTONS, SwissCanton, formatMapValue, joinMapData, ringPath, schematicCantonTerritories, serializeCantonMapCsv, territoriesFromGeoJson, territoriesViewBox, territoryCentroid } from './charts/canton-map.js';
export { Chart, ChartProvider, ChartRoot, ChartSurface, ChartSurfaceProps, NormalizedAccessor, PlotArea, PlotAreaProps, ResponsiveContainer, ResponsiveContainerProps, ResponsiveContainerRenderState, calculatePlotArea, clampDimension, createPlotClipPathId, defaultChartMargin, defaultEmptyState, normalizeAccessor, normalizeMargin, readAccessor, resolveChartSize, useChartContext } from './core/index.js';
export { CartesianHitResult, ChartPointerClientEvent, ChartPointerPosition, KeyboardNavigationOptions, KeyboardNavigationState, createChartKeyboardHandler, findNearestPoint, findNearestProjectedPoint, findNearestProjectedX, getNearestIndexByX, getPointerPosition } from './interaction/index.js';
export { DownsampleOptions, MinMaxDownsampleOptions, MinMaxDownsamplePoint, SegmentedMinMaxDownsampleOptions, SegmentedMinMaxDownsampleResult, SegmentedMinMaxDownsampleSegment, bisectDate, downsampleByStride, downsampleMinMax, downsampleMinMaxSegmented, getLargeDatasetWarning, shouldReduceMarkers } from './performance/index.js';
export { CartesianXBrush, CartesianXBrushChangeReason, CartesianXBrushProps, Crosshair, CrosshairProps, Grid, GridProps, Legend, LegendItem, LegendProps, LiveRegion, LiveRegionProps, ReferenceArea, ReferenceAreaProps, ReferenceLine, ReferenceLineProps, ReferencePoint, ReferencePointLabelPosition, ReferencePointProps, ReferencePointShape, ReferenceSegment, ReferenceSegmentEndpoint, ReferenceSegmentLabelPosition, ReferenceSegmentProps, Tooltip, TooltipProps } from './primitives/index.js';
export { BandChartScale, BandScaleOptions, LinearChartScale, LinearScaleOptions, PointChartScale, PointScaleOptions, TimeChartScale, TimeScaleOptions, createBandScale, createLinearScale, createPointScale, createTimeScale } from './scales/index.js';
export { C as CategoricalDomain, a as ContinuousDomain, b as ContinuousDomainOptions, c as ContinuousDomainValue, D as DomainPadding, N as NumericDomain, S as ScaleKind, T as TimeDomain, e as ensureNumericDomain, i as includeZero, d as inferCategoricalDomain, f as inferNumericDomain, g as inferTimeDomain, t as toNumber } from './domain-BYhrUH8d.js';
export { L as LogChartScale, a as LogScaleOptions, c as createLogScale, i as inferPositiveDomain, b as isLogDomain, l as logBaselineMarkMessage, d as logIncludeZeroMessage, e as logNonPositiveDomainMessage } from './log-scale-SejrysdQ.js';
export { C as CartesianPoint, a as CartesianScaleOptions, i as inferCombinedNumericDomain } from './cartesian-CTdQINbZ.js';
export { A as AreaSeries, a as AreaSeriesProps, B as BarSeries, b as BarSeriesProps, L as LineSeries, c as LineSeriesProps, P as PieSeries, d as PieSeriesProps, S as ScatterSeries, e as ScatterSeriesProps, f as StackedAreaSeries, g as StackedAreaSeriesProps, h as StackedLineSeries, i as StackedLineSeriesEntry, j as StackedLineSeriesProps } from './stacked-line-series-CuAhibiT.js';
export { getStackedSeriesValueAt, stackedLayerToCartesianPoints } from './series/index.js';
export { e as ChartAggregateMetric, f as ChartAggregateOperation, g as ChartAggregatedDataset, h as ChartAggregationIssue, i as ChartBucketedDataset, C as ChartDataScalar, c as ChartDatasetAggregation, a as ChartDatasetTransform, j as ChartDatasetView, k as ChartFilterOperator, l as ChartRollingDataset, d as ChartRollingMetric, m as ChartRollingWindow, n as ChartTimeAnalyticsIssue, b as ChartTimeBucket, o as aggregateChartDataset, p as bucketChartDataset, r as readChartField, q as readChartTimestamp, s as rollingChartDataset, t as transformChartDataset, v as validateChartAggregation, u as validateChartRollingMetric, w as validateChartTimeBucket } from './time-analytics-Deo6u1OE.js';
export { ComputeHistogramBinsOptions, HistogramBin, HistogramBinsResult, computeHistogramBins, formatHistogramBinInterval, histogramBinsToBarData } from './data/index.js';
export { C as ChartCompletenessOptions, a as ChartCompletenessRow, b as ChartCompletenessStatus, e as evaluateChartCompleteness } from './completeness-DOj9W_th.js';
export { ChartController, ChartControllerBindingOptions, ChartControllerOptions, ChartRuntimeAction, ChartRuntimeChange, ChartRuntimeScheduler, ChartRuntimeSnapshot, ChartRuntimeUpdate, createChartController, scheduleChartFrame, useChartController, useChartControllerProps, useChartRuntimeSnapshot } from './runtime/index.js';
export { C as ChartGroupBindingOptions, a as ChartGroupController, b as ChartGroupDomain, c as ChartGroupOptions, d as ChartGroupScale, e as ChartGroupSnapshot, f as ChartGroupX, g as ChartGroupXIndex, h as createChartGroup, i as createChartGroupXIndex, j as inferChartGroupDomain, m as mergeChartGroupDomains, t as toChartGroupViewport, u as useChartGroup, k as useChartGroupProps, l as useChartGroupSnapshot } from './group-preact-xNBKG8dy.js';
export { CHART_SPEC_JSON_SCHEMA, CHART_SPEC_VERSION, ChartRenderer, ChartRendererProps, parseChartSpec } from './spec/index.js';
export { c as CartesianChartSpec, a as ChartSpec, d as ChartSpecCartesianType, e as ChartSpecInteraction, b as ChartSpecIssue, f as ChartSpecLayout, g as ChartSpecResult, C as ChartSpecScale, h as ChartSpecSeries, i as CircularChartSpec, P as PreparedChartDataset, p as prepareChartSpecData } from './prepare-Bk4uHoJW.js';
export { DASHBOARD_SPEC_JSON_SCHEMA, DASHBOARD_SPEC_VERSION, DashboardRenderer, DashboardRendererProps, parseDashboardSpec } from './dashboard/index.js';
export { e as DashboardActiveFilter, f as DashboardChartGroup, D as DashboardDatasets, b as DashboardFilterController, g as DashboardFilterCriteria, h as DashboardFilterDefinition, i as DashboardFilterField, c as DashboardFilterSnapshot, j as DashboardLayout, a as DashboardLimits, k as DashboardPanel, l as DashboardSpec, d as DashboardSpecResult, P as PreparedDashboardPanel, m as PreparedDashboardResult, n as createDashboardFilterController, p as prepareDashboardData, r as resolveDashboardFilterSelection } from './types-BkEiLRzr.js';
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
    initialWidth?: number;
    responsive?: boolean;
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
declare const Sparkline: <TDatum>({ data, valueKey, xKey, xScale, xDomain, width, height, initialWidth, responsive, label, trendSummary, connectNulls, curve, color, class: className, }: SparklineProps<TDatum>) => JSX.Element;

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

type ResolvedChartFormatKind = Exclude<ChartFormatKind, "auto">;
declare const mergeChartFormatOptions: (inherited?: ChartFormatOptions | null, override?: ChartFormatOptions) => ChartFormatOptions;
declare const chartFormatIsActive: (format?: ChartFormatOptions) => boolean;
declare const createChartNumberFormatter: (format?: ChartFormatOptions) => Intl.NumberFormat;
declare const createChartYearFormatter: (format?: ChartFormatOptions) => Intl.NumberFormat;
declare const createChartDateFormatter: (format?: ChartFormatOptions) => Intl.DateTimeFormat;
declare const resolveChartFormatKind: (kind: ChartFormatKind | undefined, axis: "x" | "y", value: unknown, xScale?: ChartCartesianScaleKind) => ResolvedChartFormatKind;
/** Shared semantic formatter for axes, tooltips, live regions, and default labels. */
declare const formatChartAxisValue: (value: unknown, options: {
    format?: ChartFormatOptions;
    axis: "x" | "y";
    xScale?: ChartCartesianScaleKind;
}) => string;

type ChartFormatContextValue = ChartFormatOptions;
declare const ChartFormatProvider: ({ value, children, }: {
    value: ChartFormatContextValue;
    children: ComponentChildren;
}) => preact.JSX.Element;
declare const useChartFormat: (override?: ChartFormatOptions) => ChartFormatContextValue;

export { AreaChartProps, AreaChartWithXBrush, CartesianActiveSelection, CartesianXBrushOptions, ChartCartesianScaleKind, ChartFormatKind, ChartFormatOptions, ChartFormatProvider, ChartXViewportDomain, DataAccessor, DomainDataAccessor, LineChartProps, LineChartWithXBrush, LineCurve, NumericDataAccessor, Sparkline, TimeSeriesBuffer, XViewportChangeReason, chartFormatIsActive, composedConflictingYDomainMessage, composedDuplicateYAxisMessage, composedMissingDefaultYAxisMessage, composedUnknownYAxisMessage, composedYAxisOrientationMessage, createChartDateFormatter, createChartNumberFormatter, createChartYearFormatter, findNearestDatumIndexByX, formatChartAxisValue, mergeChartFormatOptions, resolveChartFormatKind, useChartFormat, useSynchronizedCartesianSelection, useSynchronizedCartesianXDomain, useTimeSeriesBuffer };
export type { AreaChartWithXBrushProps, ResolvedChartFormatKind, SparklineProps, TimeSeriesAppendStats, TimeSeriesBufferMode, TimeSeriesBufferOptions, TimeSeriesBufferView, TimeSeriesDuplicatePolicy, TimeSeriesOutOfOrderPolicy, TimeSeriesTrailingView, TimeSeriesVisualScheduler, UseTimeSeriesBufferOptions, UseTimeSeriesBufferResult };
