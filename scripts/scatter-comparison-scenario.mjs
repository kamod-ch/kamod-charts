import { BENCH_MARGIN, BENCH_PLOT, buildBenchSeries } from "./bench-series.mjs";

/** Shared input for a dense, two-series, full-detail scatter workload. */
export const SCATTER_SEED = 100;
export const SCATTER_KEYS = ["a", "c"];
export const SCATTER_COLORS = ["#2563eb", "#dc2626"];
export const SCATTER_Y_DOMAIN = [-20, 60];
export const SCATTER_RADIUS = 3;
export const SCATTER_ACTIVE_RADIUS = 5;
export const SCATTER_SIZES = [2_000, 10_000];
export const SCATTER_RENDERERS = ["kamod-svg", "kamod-canvas", "echarts-svg", "echarts-canvas"];
export const scatterXDomain = (points) => {
  const start = Date.UTC(2024, 0, 1);
  return [start, start + (points - 1) * 3_600_000];
};
export const scatterSelectionIndex = (seed, points) =>
  Math.floor(points * (seed % 2 === 0 ? 0.25 : 0.75));
export const scatterTooltipText = (index, value) => `Sample ${index}: ${value.toFixed(2)}`;
export const scatterRows = (points, seed = SCATTER_SEED) => buildBenchSeries(points, seed);
export const expectedScatterPlot = {
  x: BENCH_MARGIN.left,
  y: BENCH_MARGIN.top,
  width: BENCH_PLOT.width - BENCH_MARGIN.left - BENCH_MARGIN.right,
  height: BENCH_PLOT.height - BENCH_MARGIN.top - BENCH_MARGIN.bottom,
};

export const echartsScatterSeries = (rows) =>
  SCATTER_KEYS.map((key, i) => ({
    id: key,
    name: key.toUpperCase(),
    type: "scatter",
    symbol: "circle",
    symbolSize: SCATTER_RADIUS * 2,
    data: rows.map((row) => [row.t, row[key]]),
    animation: false,
    progressive: 0,
    large: false,
    clip: true,
    itemStyle: { color: SCATTER_COLORS[i], opacity: 1, borderColor: "#fff", borderWidth: 1 },
    emphasis: {
      scale: SCATTER_ACTIVE_RADIUS / SCATTER_RADIUS,
      focus: "none",
      itemStyle: { borderWidth: 2 },
    },
  }));

/** Verify the full public ECharts series data after rendering (outside timing). */
export const echartsScatterDataParity = (series, points, seed) => {
  const expected = scatterRows(points, seed);
  return (
    Array.isArray(series) &&
    series.length === SCATTER_KEYS.length &&
    series.every(
      (entry, i) =>
        entry.id === SCATTER_KEYS[i] &&
        Array.isArray(entry.data) &&
        entry.data.length === points &&
        entry.data.every(
          (pair, index) =>
            Array.isArray(pair) &&
            pair[0] === expected[index].t &&
            pair[1] === expected[index][SCATTER_KEYS[i]],
        ),
    )
  );
};
