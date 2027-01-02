import { useMemo } from "preact/hooks";
import { AreaChart } from "../charts/area-chart";
import { BarChart } from "../charts/bar-chart";
import { DonutChart } from "../charts/donut-chart";
import { LineChart } from "../charts/line-chart";
import { PieChart } from "../charts/pie-chart";
import { ScatterChart } from "../charts/scatter-chart";
import { readChartField } from "../data/dataset";
import { readChartTimestamp } from "../data/time-analytics";
import { useChartGroupProps } from "../runtime/group-preact";
import type { ChartGroupController } from "../runtime/group";
import type { ChartCallout } from "../charts/callouts";
import type { EndLabelOptions } from "../charts/end-labels";
import type {
  ChartFormatOptions,
  CommonCartesianChartProps,
  LineSeriesConfig,
} from "../charts/types";
import { prepareChartSpecData } from "./prepare";
import type { CartesianChartSpec, ChartSpec } from "./types";
import { parseChartSpec } from "./validate";

export interface ChartRendererProps<TDatum extends object> {
  /** A validated ChartSpec or raw JSON. Unsupported input renders an accessible error. */
  spec: unknown;
  data?: readonly TDatum[];
  datasets?: Readonly<Record<string, readonly TDatum[]>>;
}

const numeric = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const label = (value: unknown) =>
  typeof value === "string" || (typeof value === "number" && Number.isFinite(value))
    ? value
    : value instanceof Date && Number.isFinite(value.getTime())
      ? value
      : null;
export const createSpecXAccessor = (spec: CartesianChartSpec) => (row: object) => {
  const value = readChartField(row, spec.x.field);
  switch (spec.x.scale) {
    case "time": {
      const time = readChartTimestamp(value);
      return time == null ? null : new Date(time);
    }
    case "linear":
      return numeric(value);
    default:
      return label(value);
  }
};
const error = (message: string) => (
  <div role="alert" data-kamod-chart-spec-error="">
    {message}
  </div>
);
const palette = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

interface ChartViewGroup {
  controller: ChartGroupController;
  id: string;
  maxDistance?: number;
  zoom: boolean;
}
interface ChartViewProps {
  spec: ChartSpec;
  data: readonly object[];
  group?: ChartViewGroup;
  /** A dashboard owns the available width; individual charts stay responsive. */
  dashboardWidth?: number;
  onSelectIndex?: (index: number) => void;
  onInspectIndex?: (index: number) => void;
  format?: ChartFormatOptions;
  endLabels?: boolean | EndLabelOptions;
  callouts?: readonly ChartCallout<object>[];
}
type CartesianProps = CommonCartesianChartProps<object> & {
  series: readonly LineSeriesConfig<object>[];
  onSelectIndex?: (index: number) => void;
  endLabels?: boolean | EndLabelOptions;
  callouts?: readonly ChartCallout<object>[];
};
const renderCartesian = (
  type: CartesianChartSpec["type"],
  { onSelectIndex, ...props }: CartesianProps,
) => {
  switch (type) {
    case "line":
      return <LineChart {...props} />;
    case "area":
      return <AreaChart {...props} />;
    case "bar":
      return (
        <BarChart
          {...props}
          onBarClick={onSelectIndex ? (_datum, _series, index) => onSelectIndex(index) : undefined}
        />
      );
    case "scatter":
      return <ScatterChart {...props} />;
  }
};
const GroupedChart = ({
  type,
  props,
  group,
}: {
  type: CartesianChartSpec["type"];
  props: CartesianProps;
  group: ChartViewGroup;
}) => {
  const binding = useChartGroupProps(group.controller, {
    id: group.id,
    data: props.data,
    xKey: props.xKey,
    maxDistance: group.maxDistance,
    zoom: group.zoom,
    onActiveChange: props.onActiveChange,
  });
  return renderCartesian(type, { ...props, ...binding, clipPlotArea: true });
};

/** Internal renderer shared by ChartRenderer and DashboardRenderer after validation/preparation. */
export const PreparedChartView = ({
  spec,
  data,
  group,
  dashboardWidth,
  onSelectIndex,
  onInspectIndex,
  format,
  endLabels,
  callouts,
}: ChartViewProps) => {
  const common = {
    data,
    title: spec.title,
    description: spec.description,
    initialWidth: dashboardWidth ?? spec.layout?.initialWidth ?? 640,
    width: dashboardWidth == null ? spec.layout?.width : undefined,
    height: spec.layout?.height ?? 320,
    responsive: dashboardWidth != null || (spec.layout?.responsive ?? true),
    showLegend: spec.showLegend ?? false,
    tooltip: onInspectIndex ? true : (spec.interaction?.tooltip ?? false),
    format,
  };
  const cartesian = "x" in spec ? spec : undefined;
  const xKey = useMemo(() => (cartesian ? createSpecXAccessor(cartesian) : undefined), [cartesian]);
  const series = useMemo(
    () =>
      cartesian?.series.map((s, i) => ({
        id: s.id,
        label: s.label ?? s.field,
        key: (row: object) => numeric(readChartField(row, s.field)),
        color: s.color ?? palette[i % palette.length],
      })),
    [cartesian],
  );
  if (!cartesian) {
    const circular = spec as Exclude<ChartSpec, CartesianChartSpec>;
    const props = {
      ...common,
      labelKey: (row: object) => label(readChartField(row, circular.labelField)),
      valueKey: (row: object) => numeric(readChartField(row, circular.valueField)),
      colors: circular.colors,
      onSegmentClick: onSelectIndex
        ? (_datum: object, index: number) => onSelectIndex(index)
        : undefined,
    };
    return circular.type === "pie" ? <PieChart {...props} /> : <DonutChart {...props} />;
  }
  const props: CartesianProps = {
    ...common,
    xKey,
    xScale: cartesian.x.scale,
    series: series!,
    showGrid: cartesian.showGrid ?? false,
    xViewportInteraction: spec.interaction?.zoom ?? false,
    endLabels: cartesian.type === "line" ? endLabels : undefined,
    callouts: cartesian.type === "line" || cartesian.type === "area" ? callouts : undefined,
    onSelectIndex,
    onActiveChange: onInspectIndex
      ? (selection) => {
          if (
            (selection.source === "pointer" || selection.source === "keyboard") &&
            selection.activeIndex != null
          )
            onInspectIndex(selection.activeIndex);
        }
      : undefined,
  };
  return group ? (
    <GroupedChart type={cartesian.type} props={props} group={group} />
  ) : (
    renderCartesian(cartesian.type, props)
  );
};

const PreparedChart = ({ spec, data }: { spec: ChartSpec; data: readonly object[] }) => {
  const prepared = useMemo(() => {
    try {
      return { ok: true as const, ...prepareChartSpecData(data, spec) };
    } catch (cause) {
      return {
        ok: false as const,
        message: cause instanceof Error ? cause.message : "Dataset preparation failed",
      };
    }
  }, [data, spec]);
  return prepared.ok ? (
    <PreparedChartView spec={spec} data={prepared.rows} />
  ) : (
    error(prepared.message)
  );
};

/** Renders only the supported spec subset; data is always supplied locally by the caller. */
export const ChartRenderer = <TDatum extends object>({
  spec: input,
  data,
  datasets,
}: ChartRendererProps<TDatum>) => {
  const result = useMemo(() => parseChartSpec(input), [input]);
  if (!result.ok)
    return error(result.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "));
  const spec = result.spec;
  const rows =
    data ??
    (spec.dataset != null && datasets != null && Object.hasOwn(datasets, spec.dataset)
      ? datasets[spec.dataset]
      : undefined);
  if (!Array.isArray(rows)) return error("Chart dataset was not supplied");
  if (Array.from(rows).some((row) => row == null || typeof row !== "object" || Array.isArray(row)))
    return error("Chart dataset rows must be objects");
  return <PreparedChart spec={spec} data={rows} />;
};
