import type {
  ComponentChildren,
  CSSProperties,
  KeyboardEventHandler,
  PointerEventHandler,
} from "preact";
import type { ChartClippingOptions, ChartDefsSlotOptions, ChartPlotLayers } from "./chart-layers";
import type { ChartSurfaceSvgOptions } from "./chart-svg-props";

export type ChartPrimitiveValue = string | number | Date;
export type ChartNullableValue<TValue extends ChartPrimitiveValue = ChartPrimitiveValue> =
  | TValue
  | null
  | undefined;

/**
 * Low-level accessor. A key is any string or number property, including fields
 * whose runtime value does not match `TValue`. Chart props use {@link AccessorFor}
 * instead, so a string field cannot be passed as a numeric series key.
 */
export type DataAccessor<TDatum, TValue = ChartPrimitiveValue> =
  | Extract<keyof TDatum, string | number>
  | ((datum: TDatum, index: number) => TValue);

/** Property names whose values are assignable to `TValue`, including `null` and optional fields. */
export type KeysAssignableTo<TDatum, TValue> = {
  [Key in keyof TDatum]-?: TDatum[Key] extends TValue ? Extract<Key, string | number> : never;
}[keyof TDatum];

/**
 * A matching property name or a function. `number | null | undefined` accepts
 * `number`, `number | null`, and optional numeric fields. Function accessors,
 * readonly rows, and numeric property names stay valid. An unmatched key does
 * not widen `TDatum` when the chart props wrap it in `NoInfer`.
 */
export type AccessorFor<TDatum, TValue> =
  | KeysAssignableTo<TDatum, TValue>
  | ((datum: TDatum, index: number) => TValue);

export type NumericDataAccessor<TDatum> = AccessorFor<TDatum, number | null | undefined>;
export type DomainDataAccessor<TDatum> = AccessorFor<TDatum, ChartNullableValue>;

export interface ChartSeries<TDatum> {
  id: string;
  label?: string;
  value: NumericDataAccessor<NoInfer<TDatum>>;
  color?: string;
  hidden?: boolean;
}

export interface ChartMargin {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ChartSize {
  width: number;
  height: number;
}

export interface ChartRect extends ChartSize {
  x: number;
  y: number;
}

export type ChartOrientation = "vertical" | "horizontal";
export type ChartCartesianScaleKind = "linear" | "time" | "band" | "point";

export interface ChartInteraction<TDatum> {
  datum: TDatum;
  seriesId: string;
  index: number;
  value: number | null;
  x: number;
  y: number;
  /** Optional human-readable series label for tooltips / live regions. */
  label?: string;
  nativeEvent?: PointerEvent | KeyboardEvent;
}

export interface ChartAccessibilityOptions {
  id?: string;
  title?: string;
  description?: string;
  labelledBy?: string;
  describedBy?: string;
  role?: "img" | "group";
}

export interface ChartDimensionsInput {
  width?: number;
  /** Ignored when `aspectRatio` is set on a responsive chart. */
  height?: number;
  initialWidth?: number;
  responsive?: boolean;
  /** width / height; derives height from measured width when `responsive` is true. */
  aspectRatio?: number;
}

export interface ChartRootProps<TDatum>
  extends
    ChartDimensionsInput,
    ChartAccessibilityOptions,
    ChartSurfaceSvgOptions,
    ChartDefsSlotOptions,
    ChartClippingOptions {
  data: readonly TDatum[];
  margin?: Partial<ChartMargin> | ((size: ChartSize) => Partial<ChartMargin> | undefined);
  xKey?: DomainDataAccessor<NoInfer<TDatum>>;
  xScale?: ChartCartesianScaleKind;
  children?: ComponentChildren;
  /**
   * Explicit cartesian layer content. When set, `children` are not rendered in the plot
   * (use `children` only for unstructured low-level charts).
   */
  plotLayers?: ChartPlotLayers;
  class?: string;
  style?: CSSProperties | string;
  tabIndex?: number;
  onKeyDown?: KeyboardEventHandler<SVGSVGElement>;
  onPointerMove?: PointerEventHandler<SVGSVGElement>;
  onPointerLeave?: PointerEventHandler<SVGSVGElement>;
  overlay?: ComponentChildren;
  emptyState?: ComponentChildren;
}

export interface ChartContextValue<TDatum> {
  data: readonly TDatum[];
  ids: {
    root: string;
    title: string;
    description: string;
    plotClipPath?: string;
  };
  margin: ChartMargin;
  size: ChartSize;
  plotArea: ChartRect;
  isEmpty: boolean;
  xKey?: DomainDataAccessor<NoInfer<TDatum>>;
  xScale?: ChartCartesianScaleKind;
}
