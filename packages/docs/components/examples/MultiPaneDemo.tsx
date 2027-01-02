import { MultiPaneChart, type MultiPaneChartPane } from "@kamod-ch/charts/multi-pane";

type Metric = { t: number; value: number };
const start = Date.UTC(2026, 0, 1, 12);
const cpu: Metric[] = Array.from({ length: 61 }, (_, i) => ({
  t: start + i * 60_000,
  value: Math.round(42 + 18 * Math.sin(i / 5) + (i === 36 ? 25 : 0)),
}));
const latency: Metric[] = Array.from({ length: 11 }, (_, i) => ({
  t: start + (5 + i * 5) * 60_000,
  value: Math.round(85 + 28 * Math.cos(i * 0.8)),
}));
const panes: readonly MultiPaneChartPane<Metric>[] = [
  {
    id: "cpu",
    type: "area",
    maxDistance: 30_000,
    props: {
      data: cpu,
      xKey: "t",
      series: [{ key: "value", id: "cpu", label: "CPU (%)", color: "var(--chart-1)" }],
      title: "CPU utilization (%) · 1-minute sampling",
      description: "Simulated CPU utilization, sampled every minute.",
      height: 200,
      showGrid: true,
      showLegend: true,
      tooltip: true,
      yDomain: [0, 100],
      animate: false,
    },
  },
  {
    id: "latency",
    type: "line",
    maxDistance: 150_000,
    props: {
      data: latency,
      xKey: "t",
      series: [{ key: "value", id: "latency", label: "Latency (ms)", color: "var(--chart-2)" }],
      title: "Latency (ms) · 5-minute sampling",
      description: "Simulated latency, sampled every five minutes.",
      height: 200,
      showGrid: true,
      showLegend: true,
      tooltip: true,
      animate: false,
    },
  },
];

export const MultiPaneDemo = () => (
  <MultiPaneChart
    title="Simulated host metrics"
    xScale="time"
    panes={panes}
    initialWidth={640}
    responsive
    margin={{ left: 64, right: 20 }}
    zoom={{ wheelZoom: "modifier" }}
  />
);
