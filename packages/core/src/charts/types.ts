import type { ComponentChildren } from "preact";
import type { ChartAnimate } from "../animation";
import type {
  AccessorFor,
  ChartCartesianScaleKind,
  DomainDataAccessor,
  NumericDataAccessor,
} from "../core";
import type { ChartChromeProps, CartesianSurfaceChartProps } from "./chart-chrome-props";
import type { TooltipPlacement } from "../primitives/tooltip-placement";
import type {
  AreaFill,
  LineCurve,
  PieLabels,
  PieRose,
  PieSliceContext,
  PieSortComparator,
  RenderBar,
  RenderPoint,
} from "../series";
import type { StackMissingMode } from "../series/stack";
import type { ChartCallout } from "./callouts";
import type { EndLabelOptions } from "./end-labels";
import type { CartesianYAutoscale, ChartXViewportDomain } from "./x-viewport";
import type {
  XViewportChangeReason,
  XViewportInteractionOptions,
} from "./use-cartesian-x-viewport-gestures";

export interface CartesianSeriesConfig<TDatum> {
  key: NumericDataAccessor<NoInfer<TDatum>>;
  id?: string;
  label?: string;
  color?: string;
  hidden?: boolean;
  renderPoint?: RenderPoint<TDatum>;
  /** Localized display for this series. Raw `key` values stay unchanged. */
  valueFormat?: (value: number | null) => string;
  /**
   * Series that share a `stackId`, axis, unit, and compatible geometry use one
   * positive baseline and one negative baseline. `null` is a gap, not zero.
   * The chart-level `stacked` flag is the shorthand for a single group.
   */
  stackId?: string;
  /** Explicit unit. A stack cannot mix different units. */
  unit?: string;
}

export interface BarDatumContext<TDatum> {
  datum: TDatum;
  index: number;
  value: number;
  valueStart: number;
  valueEnd: number;
  seriesId: string;
  seriesIndex: number;
  orientation: "vertical" | "horizontal";
  stacked: boolean;
  active: boolean;
}

export type BarFill<TDatum> = string | ((context: BarDatumContext<TDatum>) => string | undefined);

export interface BarSeriesConfig<TDatum> extends CartesianSeriesConfig<TDatum> {
  fill?: BarFill<TDatum>;
  renderBar?: RenderBar<TDatum>;
  valueLabels?: boolean | BarValueLabelOptions<TDatum>;
}

export interface BarValueLabelContext<TDatum> extends BarDatumContext<TDatum> {
  defaultLabel: string;
}

export interface BarValueLabelOptions<TDatum> {
  position?: "auto" | "inside" | "outside" | "center";
  format?: (value: number, context: BarValueLabelContext<TDatum>) => ComponentChildren;
  renderLabel?: (context: BarValueLabelContext<TDatum>) => ComponentChildren;
  color?: string;
  class?: string;
  offset?: number;
}

export interface LineSeriesConfig<TDatum> extends CartesianSeriesConfig<TDatum> {
  strokeWidth?: number;
  strokeDasharray?: string;
  showPoints?: boolean | "auto";
  pointRadius?: number;
}

export interface CartesianReferenceLine<TDatum> {
  y?: number | Date | string;
  x?: string | number | Date;
  label?: string;
  color?: string;
  strokeWidth?: number;
  strokeDasharray?: string;
  yKey?: DomainDataAccessor<NoInfer<TDatum>>;
  /** ComposedChart y axis id. Omitted lines use the primary axis. */
  yAxisId?: string;
}

export interface CartesianReferenceSegmentPoint {
  x: string | number | Date;
  y: number | Date | string;
}

export interface CartesianReferenceSegment<TDatum> {
  id?: string;
  start: CartesianReferenceSegmentPoint;
  end: CartesianReferenceSegmentPoint;
  label?: string;
  labelPosition?: "start" | "middle" | "end";
  color?: string;
  strokeWidth?: number;
  strokeDasharray?: string;
  class?: string;
  xKey?: DomainDataAccessor<NoInfer<TDatum>>;
  yKey?: DomainDataAccessor<NoInfer<TDatum>>;
  /** ComposedChart y axis id. Omitted segments use the primary axis. */
  yAxisId?: string;
}

export interface CartesianReferencePoint<TDatum> {
  id?: string;
  x: string | number | Date;
  y: number | Date | string;
  label?: string;
  color?: string;
  size?: number;
  shape?: "circle" | "square" | "diamond";
  labelPosition?: "top" | "right" | "bottom" | "left";
  class?: string;
  xKey?: DomainDataAccessor<NoInfer<TDatum>>;
  yKey?: DomainDataAccessor<NoInfer<TDatum>>;
  /** ComposedChart y axis id. Omitted points use the primary axis. */
  yAxisId?: string;
}

export interface CartesianReferenceArea<TDatum> {
  id?: string;
  x1?: string | number | Date;
  x2?: string | number | Date;
  y1?: number | Date | string;
  y2?: number | Date | string;
  label?: string;
  fill?: string;
  fillOpacity?: number;
  class?: string;
  xKey?: DomainDataAccessor<NoInfer<TDatum>>;
  yKey?: DomainDataAccessor<NoInfer<TDatum>>;
  /** ComposedChart y axis id. Omitted areas use the primary axis. */
  yAxisId?: string;
}

export type CartesianTooltipMode = "axis" | "nearest";
export type { TooltipPlacement };

export interface CartesianTooltipSeriesValue<TDatum> {
  id: string;
  label: string;
  color?: string;
  value: number | null;
  /** Localized text. `value` stays the raw number. */
  displayValue?: string;
  series: CartesianSeriesConfig<TDatum>;
  stackStart?: number;
  stackEnd?: number;
  /** When true, the tooltip prints the stack bounds next to the raw value. */
  announceStackBounds?: boolean;
}

export interface CartesianTooltipContext<TDatum> {
  datum: TDatum;
  index: number;
  xValue: string | number | Date | null;
  xLabel: string | null;
  seriesId: string;
  seriesLabel?: string;
  seriesValues: readonly CartesianTooltipSeriesValue<TDatum>[];
  x: number;
  y: number;
  scatterPoint?: ScatterPointContext<TDatum>;
}

export interface CartesianTooltipOptions<TDatum> {
  mode?: CartesianTooltipMode;
  placement?: TooltipPlacement;
  offset?: number;
  render?: (context: CartesianTooltipContext<TDatum>) => ComponentChildren;
  formatValue?: (
    value: number | null,
    context: CartesianTooltipContext<TDatum>,
  ) => ComponentChildren | null | undefined;
  formatLabel?: (
    xValue: string | number | Date | null,
    context: CartesianTooltipContext<TDatum>,
  ) => ComponentChildren | null | undefined;
}

export interface ChartMargin {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export type ChartFormatKind = "auto" | "number" | "year" | "date";

export interface ChartAxisFormatOptions {
  /**
   * Semantic axis kind. `auto` keeps Date values and `xScale="time"` as dates
   * and never infers a date from numeric magnitude.
   */
  kind?: ChartFormatKind;
  /**
   * Appended after the formatted value unless `number.style` already includes a symbol.
   * Use this for `%` when the stored value is already 23 rather than 0.23.
   */
  unit?: string;
}

export interface ChartFormatOptions {
  locale?: string;
  timeZone?: string;
  number?: Intl.NumberFormatOptions;
  x?: ChartAxisFormatOptions;
  y?: ChartAxisFormatOptions;
}

export interface CartesianLegendOptions {
  /** When `false`, legend items render but do not propose visibility changes. */
  interactive?: boolean;
}

export interface CartesianActiveSelection {
  activeIndex: number | null;
  activeSeriesId: string | null;
  source?: "pointer" | "keyboard" | "external";
}

export type { CartesianYAutoscale, ChartXViewportDomain };
export type {
  XViewportChangeReason,
  XViewportInteractionOptions,
} from "./use-cartesian-x-viewport-gestures";

export interface CartesianXBrushOptions {
  /** Height of the overview strip (default 72). */
  overviewHeight?: number;
  minSpan?: number;
  /** Min-max downsample budget for overview series (default 320). */
  overviewPointBudget?: number;
}

export interface CommonCartesianChartProps<TDatum> extends CartesianSurfaceChartProps {
  data: readonly TDatum[];
  xKey?: DomainDataAccessor<NoInfer<TDatum>>;
  xScale?: ChartCartesianScaleKind;
  /**
   * Controlled X viewport for `linear` / `time` scales.
   * On `point` or `band`, the chart warns and does not apply it.
   * `BarChart` warns and keeps its categorical axis.
   */
  xDomain?: ChartXViewportDomain;
  /** When `xDomain` is set, choose whether Y inference uses all rows or only rows inside the window. Default `data`. */
  yAutoscale?: CartesianYAutoscale;
  /** Opt-in drag pan / wheel zoom on linear or time X axes. */
  xViewportInteraction?: boolean | XViewportInteractionOptions;
  /** User-driven viewport updates (not fired when `xDomain` changes from props). */
  onXViewportChange?: (domain: ChartXViewportDomain, reason: XViewportChangeReason) => void;
  /** Fixed numeric Y domain; overrides inference when set. */
  yDomain?: readonly [number, number];
  margin?: ChartMargin;
  /** Shown when `data` is empty (chart-level empty state). */
  emptyContent?: ComponentChildren;
  format?: ChartFormatOptions;
  showGrid?: boolean;
  showLegend?: boolean;
  tooltip?: boolean | CartesianTooltipOptions<TDatum>;
  animate?: ChartAnimate;
  /** Controlled active datum index (cartesian row). */
  activeIndex?: number | null;
  /** Fires on user-driven selection changes only. */
  onActiveChange?: (selection: CartesianActiveSelection) => void;
  /** Controlled hidden series ids (legend toggles). `undefined` is internal. */
  hiddenSeriesIds?: readonly string[];
  onHiddenSeriesChange?: (hiddenIds: readonly string[]) => void;
  /** Legend toggle behavior. Categories on a scatter chart stay separate from series ids. */
  legend?: CartesianLegendOptions;
  /** Extra SVG content in the foreground plot layer (inside clip when enabled). */
  plotForeground?: ComponentChildren;
}

export interface ComposedYAxisConfig {
  /** Stable id referenced by series and y references. */
  id: string;
  orientation?: "left" | "right";
  /** Fixed domain for this axis. Overrides inference. */
  domain?: readonly [number, number];
  /**
   * When true, the inferred domain includes 0.
   * Defaults to true when a visible bar uses this axis.
   */
  includeZero?: boolean;
  /** `log` accepts positive values only. Defaults to linear. */
  scale?: "linear" | "log";
  logBase?: number;
  /** Appended after the formatted number unless the format style already includes a symbol. */
  unit?: string;
  label?: string;
  format?: ChartFormatOptions;
  tickFormatter?: (value: number, index: number) => string;
  /** Explicit tick values. Use this when a formatted value must sit on a tick. */
  ticks?: readonly number[];
}

export interface ComposedBarSeriesConfig<TDatum> extends BarSeriesConfig<TDatum> {
  type: "bar";
  /** Pixel width. Required when `xScale` is `linear` or `time`. On a band axis it caps the bar. */
  barSize?: number;
  yAxisId?: string;
}

export interface ComposedLineSeriesConfig<TDatum> extends LineSeriesConfig<TDatum> {
  type: "line";
  curve?: LineCurve;
  connectNulls?: boolean;
  yAxisId?: string;
}

export interface ComposedAreaSeriesConfig<TDatum> extends LineSeriesConfig<TDatum> {
  type: "area";
  curve?: LineCurve;
  opacity?: number;
  fill?: AreaFill;
  baseline?: number;
  yAxisId?: string;
}

export type ComposedSeriesConfig<TDatum> =
  | ComposedBarSeriesConfig<TDatum>
  | ComposedLineSeriesConfig<TDatum>
  | ComposedAreaSeriesConfig<TDatum>;

export interface ComposedChartProps<TDatum> extends CommonCartesianChartProps<TDatum> {
  series: readonly ComposedSeriesConfig<TDatum>[];
  /**
   * Left and right y axes. Omit for the single primary axis.
   * `yDomain` then applies only to that primary axis and conflicts with its `domain`.
   */
  yAxes?: readonly ComposedYAxisConfig[];
  referenceLines?: readonly CartesianReferenceLine<TDatum>[];
  referenceAreas?: readonly CartesianReferenceArea<TDatum>[];
  referencePoints?: readonly CartesianReferencePoint<TDatum>[];
  referenceSegments?: readonly CartesianReferenceSegment<TDatum>[];
}

export interface SeriesDownsampleConfig {
  /** Drawable numeric points reserved per pixel of plot width. Default 2. */
  pointsPerPixel?: number;
  /** Hard cap applied after the width budget. */
  maxPoints?: number;
  /**
   * Split the path when X increases by more than this between consecutive finite
   * rows in X order. Never inferred.
   */
  gapThreshold?: number;
}

export type { StackMissingMode };

export interface LineChartProps<TDatum> extends CommonCartesianChartProps<TDatum> {
  series: readonly LineSeriesConfig<TDatum>[];
  stacked?: boolean;
  /**
   * Default `zero` keeps the historical stack baseline: missing values count as 0
   * and are not confirmed measurements. `gap` breaks a missing series and any
   * series stacked above it. A fully measured lower series stays visible.
   */
  stackMissing?: StackMissingMode;
  /**
   * Opt-in min/max geometry for wide series. Tables, export, keyboard, and tooltips
   * keep the original rows. Stacks share one X sample or fall back to every row.
   */
  downsample?: boolean | SeriesDownsampleConfig;
  /** Numeric y scale. `log` plots positive values only. The default remains linear. */
  yScale?: "linear" | "log";
  logBase?: number;
  /** Rejected when `yScale` is `log`. */
  includeZero?: boolean;
  curve?: LineCurve;
  connectNulls?: boolean;
  strokeWidth?: number;
  strokeDasharray?: string;
  showPoints?: boolean | "auto";
  pointRadius?: number;
  /** When false, omit axis ticks and spines. Sparklines use this for compact chrome. */
  showAxes?: boolean;
  referenceLines?: readonly CartesianReferenceLine<TDatum>[];
  referenceAreas?: readonly CartesianReferenceArea<TDatum>[];
  referencePoints?: readonly CartesianReferencePoint<TDatum>[];
  referenceSegments?: readonly CartesianReferenceSegment<TDatum>[];
  /**
   * Direct labels at the last visible original point of each visible series.
   * Narrow charts fall back to a list under the plot. Off by default.
   */
  endLabels?: boolean | EndLabelOptions;
  /** Editorial notes anchored to data. Missing values and out-of-window anchors are omitted. */
  callouts?: readonly ChartCallout<TDatum>[];
}

export interface AreaChartProps<TDatum> extends CommonCartesianChartProps<TDatum> {
  series: readonly CartesianSeriesConfig<TDatum>[];
  stacked?: boolean;
  /** Same missing-value stack modes as {@link LineChartProps.stackMissing}. */
  stackMissing?: StackMissingMode;
  /** Same opt-in as {@link LineChartProps.downsample}. */
  downsample?: boolean | SeriesDownsampleConfig;
  baseline?: number;
  opacity?: number;
  fill?: AreaFill;
  outline?: boolean;
  strokeWidth?: number;
  strokeDasharray?: string;
  showPoints?: boolean | "auto";
  pointRadius?: number;
  curve?: LineCurve;
  referenceLines?: readonly CartesianReferenceLine<TDatum>[];
  referenceAreas?: readonly CartesianReferenceArea<TDatum>[];
  referencePoints?: readonly CartesianReferencePoint<TDatum>[];
  referenceSegments?: readonly CartesianReferenceSegment<TDatum>[];
  /** Same callouts as {@link LineChartProps.callouts}. */
  callouts?: readonly ChartCallout<TDatum>[];
}

export interface BarChartProps<TDatum> extends CommonCartesianChartProps<TDatum> {
  series: readonly BarSeriesConfig<TDatum>[];
  orientation?: "vertical" | "horizontal";
  stacked?: boolean;
  grouped?: boolean;
  radius?: number;
  minBarSize?: number;
  maxBarSize?: number;
  valueLabels?: boolean | BarValueLabelOptions<TDatum>;
  referenceLines?: readonly CartesianReferenceLine<TDatum>[];
  referenceAreas?: readonly CartesianReferenceArea<TDatum>[];
  onBarClick?: (datum: TDatum, seriesId: string, index: number, value: number) => void;
}

export interface PieChartProps<TDatum> extends ChartChromeProps {
  data: readonly TDatum[];
  valueKey: NumericDataAccessor<NoInfer<TDatum>>;
  labelKey?: DomainDataAccessor<NoInfer<TDatum>>;
  innerRadius?: number;
  outerRadius?: number;
  padAngle?: number;
  cornerRadius?: number;
  sort?: boolean | PieSortComparator<TDatum>;
  labels?: PieLabels<TDatum>;
  rose?: PieRose;
  colors?: readonly string[];
  centerContent?: ComponentChildren;
  /** Shown when data exists but no slice has a finite value > 0. Omit for no fallback text. */
  emptyContent?: ComponentChildren;
  activeOffset?: number;
  tooltip?: boolean | PieTooltipOptions<TDatum>;
  showLegend?: boolean;
  legend?: PieLegendOptions;
  onSegmentClick?: (datum: TDatum, index: number, value: number) => void;
  animate?: ChartAnimate;
}

export type DonutVariant = "full" | "half";

export interface DonutCenterContext<TDatum> {
  data: readonly TDatum[];
  variant: DonutVariant;
  total: number;
  grandTotal: number;
  visibleCount: number;
  segmentCount: number;
}

export type DonutCenterContent<TDatum> =
  | ComponentChildren
  | ((context: DonutCenterContext<TDatum>) => ComponentChildren);

export type DonutFormatTotal<TDatum> = (
  total: number,
  context: DonutCenterContext<TDatum>,
) => ComponentChildren;

export interface DonutChartProps<TDatum> extends ChartChromeProps {
  data: readonly TDatum[];
  valueKey: NumericDataAccessor<NoInfer<TDatum>>;
  labelKey?: DomainDataAccessor<NoInfer<TDatum>>;
  variant?: DonutVariant;
  innerRadiusRatio?: number;
  outerRadius?: number;
  padAngle?: number;
  cornerRadius?: number;
  sort?: boolean | PieSortComparator<TDatum>;
  labels?: PieLabels<TDatum>;
  colors?: readonly string[];
  showTotal?: boolean;
  formatTotal?: DonutFormatTotal<TDatum>;
  centerContent?: DonutCenterContent<TDatum>;
  /** Shown when data exists but no slice has a finite value > 0. Omit for no fallback text. */
  emptyContent?: ComponentChildren;
  activeOffset?: number;
  tooltip?: boolean | PieTooltipOptions<TDatum>;
  showLegend?: boolean;
  legend?: PieLegendOptions;
  onSegmentClick?: (datum: TDatum, index: number, value: number) => void;
  animate?: ChartAnimate;
}

export interface PieLegendOptions {
  /** When `false`, legend items render without toggle behavior. Defaults to interactive toggling. */
  interactive?: boolean;
}

export type { PieSliceContext };

export type {
  PieLabelCollision,
  PieLabelLineOptions,
  PieLabelOptions,
  PieLabels,
  PieRose,
  PieRoseOptions,
} from "../series";

export interface PieTooltipOptions<TDatum> {
  placement?: TooltipPlacement;
  offset?: number;
  render?: (context: PieSliceContext<TDatum>) => ComponentChildren;
  formatValue?: (
    value: number,
    context: PieSliceContext<TDatum>,
  ) => ComponentChildren | null | undefined;
  formatPercentage?: (
    percentage: number,
    context: PieSliceContext<TDatum>,
  ) => ComponentChildren | null | undefined;
}

export type ScatterSizeScale = "sqrt" | "linear";

export type ScatterCategoryValue = string | number;

export interface ScatterCategoryConfig {
  value: ScatterCategoryValue;
  id?: string;
  label?: string;
  color?: string;
  hidden?: boolean;
}

export interface ScatterSeriesConfig<TDatum> extends CartesianSeriesConfig<TDatum> {
  pointRadius?: number | ((datum: TDatum, index: number) => number);
  pointOpacity?: number | ((datum: TDatum, index: number) => number);
  /** Stable point id. Unique within the series. Overrides the chart `pointIdKey`. */
  pointIdKey?: AccessorFor<NoInfer<TDatum>, string | number | null | undefined>;
}

export interface ScatterPointContext<TDatum> {
  datum: TDatum;
  index: number;
  seriesId: string;
  seriesLabel: string | undefined;
  xValue: string | number | Date | null;
  yValue: number | null;
  sizeValue: number | null;
  radius: number;
  categoryValue: ScatterCategoryValue | null;
  categoryId: string | null;
  categoryLabel: string | null;
  color: string;
  active: boolean;
}

export interface ScatterChartProps<TDatum> extends CommonCartesianChartProps<TDatum> {
  series: readonly ScatterSeriesConfig<TDatum>[];
  /**
   * Legacy alias for a fixed marker radius when `sizeKey` is not set.
   * Prefer `pointRadius` for new code.
   */
  pointSize?: number | ((datum: TDatum, index: number) => number);
  pointRadius?: number | ((datum: TDatum, index: number) => number);
  sizeKey?: NumericDataAccessor<NoInfer<TDatum>>;
  sizeScale?: ScatterSizeScale;
  sizeDomain?: readonly [number, number];
  pointRadiusRange?: readonly [number, number];
  categoryKey?: AccessorFor<NoInfer<TDatum>, ScatterCategoryValue | null | undefined>;
  /**
   * Stable id for each point. Y updates keep the SVG node and change its position.
   * Ids are unique within a series; duplicates get a deterministic `#1`, `#2` suffix.
   * Omit it to keep the x/index/y key.
   */
  pointIdKey?: AccessorFor<NoInfer<TDatum>, string | number | null | undefined>;
  yScale?: "linear" | "log";
  logBase?: number;
  /** Rejected when `yScale` is `log`. */
  includeZero?: boolean;
  categories?: readonly ScatterCategoryConfig[];
  referenceLines?: readonly CartesianReferenceLine<TDatum>[];
  referenceSegments?: readonly CartesianReferenceSegment<TDatum>[];
  referenceAreas?: readonly CartesianReferenceArea<TDatum>[];
  referencePoints?: readonly CartesianReferencePoint<TDatum>[];
}
