import { DashboardRenderer, type DashboardSpec } from "@kamod-ch/charts/dashboard";

const epoch = Date.UTC(2026, 0, 1, 9);
const datasets = {
  cpu: Array.from({ length: 60 }, (_, i) => ({
    timestamp: epoch + i * 60_000,
    value: Math.round(45 + 15 * Math.sin(i / 8) + 8 * Math.cos(i / 3)),
  })),
  latency: Array.from({ length: 12 }, (_, i) => ({
    timestamp: epoch + i * 300_000,
    value: Math.round(85 + 20 * Math.sin(i / 2) + 8 * Math.cos(i)),
  })),
};
const spec = {
  version: 1,
  title: "Host monitoring",
  description: "Simulated CPU utilization and request latency. Zoom or select either panel.",
  layout: { columns: 2, minColumnWidth: 300 },
  groups: [{ id: "time", xScale: "time", zoom: true, maxDistance: 150_000 }],
  panels: [
    {
      id: "cpu",
      group: "time",
      chart: {
        version: 1,
        type: "area",
        title: "CPU (%)",
        dataset: "cpu",
        x: { field: "bucket", scale: "time" },
        timeBucket: { field: "timestamp", as: "bucket", intervalMs: 300_000 },
        aggregate: { groupBy: ["bucket"], metrics: [{ field: "value", op: "mean", as: "cpu" }] },
        resultTransforms: [{ type: "sort", field: "bucket", direction: "asc" }],
        rolling: { field: "cpu", as: "mean", op: "mean", window: { type: "rows", size: 3 } },
        series: [{ id: "cpu", field: "mean", label: "3-bucket mean", color: "var(--chart-1)" }],
        showGrid: true,
        interaction: { tooltip: true },
        layout: { height: 240 },
      },
    },
    {
      id: "latency",
      group: "time",
      chart: {
        version: 1,
        type: "line",
        title: "Latency (ms)",
        dataset: "latency",
        x: { field: "timestamp", scale: "time" },
        series: [{ id: "latency", field: "value", color: "var(--chart-2)" }],
        showGrid: true,
        interaction: { tooltip: true },
        layout: { height: 240 },
      },
    },
  ],
} satisfies DashboardSpec;

export function DashboardSpecDemo() {
  return <DashboardRenderer spec={spec} datasets={datasets} />;
}
