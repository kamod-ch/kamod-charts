import { useMemo } from "preact/hooks";
import { AreaChart } from "../charts/area-chart";
import { BarChart } from "../charts/bar-chart";
import { DonutChart } from "../charts/donut-chart";
import { LineChart } from "../charts/line-chart";
import { PieChart } from "../charts/pie-chart";
import { ScatterChart } from "../charts/scatter-chart";
import { readChartField, transformChartDataset } from "../data/dataset";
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
// ISO date-only or date-time with explicit timezone. Ambiguous local timestamps are rejected.
const explicitIso =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/;
const dateValue = (value: unknown): Date | null => {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null;
  if (
    (typeof value === "number" && Number.isFinite(value)) ||
    (typeof value === "string" && explicitIso.test(value))
  ) {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date : null;
  }
  return null;
};
const xAccessor =
  <TDatum extends object>(spec: CartesianChartSpec) =>
  (row: TDatum) => {
    const value = readChartField(row, spec.x.field);
    switch (spec.x.scale) {
      case "time":
        return dateValue(value);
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

const ValidChart = <TDatum extends object>({
  spec,
  data,
}: {
  spec: ChartSpec;
  data: readonly TDatum[];
}) => {
  const view = useMemo(() => transformChartDataset(data, spec.transforms), [data, spec.transforms]);
  const common = {
    data: view.rows,
    title: spec.title,
    description: spec.description,
    initialWidth: spec.layout?.initialWidth ?? 640,
    width: spec.layout?.width,
    height: spec.layout?.height ?? 320,
    responsive: spec.layout?.responsive ?? true,
    showLegend: spec.showLegend ?? false,
    tooltip: spec.interaction?.tooltip ?? false,
  };
  if (spec.type === "pie" || spec.type === "donut") {
    const props = {
      ...common,
      labelKey: (row: TDatum) => label(readChartField(row, spec.labelField)),
      valueKey: (row: TDatum) => numeric(readChartField(row, spec.valueField)),
      colors: spec.colors,
    };
    return spec.type === "pie" ? <PieChart {...props} /> : <DonutChart {...props} />;
  }
  // The implementation does not need an options-to-geometry engine: native charts own layout.
  const cartesian = spec as CartesianChartSpec;
  const props = {
    ...common,
    xKey: xAccessor<TDatum>(cartesian),
    xScale: cartesian.x.scale,
    series: cartesian.series.map((series, index) => ({
      id: series.id,
      label: series.label ?? series.field,
      key: (row: TDatum) => numeric(readChartField(row, series.field)),
      color: series.color ?? palette[index % palette.length],
    })),
    showGrid: cartesian.showGrid ?? false,
    xViewportInteraction: spec.interaction?.zoom ?? false,
  };
  switch (cartesian.type) {
    case "line":
      return <LineChart {...props} />;
    case "area":
      return <AreaChart {...props} />;
    case "bar":
      return <BarChart {...props} />;
    case "scatter":
      return <ScatterChart {...props} />;
  }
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
  return <ValidChart spec={spec} data={rows as readonly TDatum[]} />;
};
