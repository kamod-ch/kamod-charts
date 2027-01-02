/* Isolated benchmark page. ECharts is supplied by the benchmark runner, never by the app bundle. */
import { BENCH_MARGIN, BENCH_PLOT } from "/shared/bench-series.mjs";
import {
  SCATTER_SEED,
  echartsScatterSeries,
  echartsScatterDataParity,
  SCATTER_Y_DOMAIN,
  scatterRows,
  scatterXDomain,
  scatterSelectionIndex,
  scatterTooltipText,
} from "/shared/scatter-comparison-scenario.mjs";

const params = new URLSearchParams(location.search);
const points = Number(params.get("points"));
if (!Number.isSafeInteger(points) || points < 2 || points > 50_000)
  throw new Error("Invalid point count");
const renderer = params.get("renderer");
if (renderer !== "svg" && renderer !== "canvas") throw new Error("Invalid renderer");
const root = document.querySelector("#fixture");
const update = root.querySelector('[data-testid="scatter-probe-update"]');
const select = root.querySelector('[data-testid="scatter-probe-select"]');
const container = document.querySelector("#chart");
const echarts = window.echarts;
const chart = echarts.init(container, null, {
  renderer,
  devicePixelRatio: 1,
  width: BENCH_PLOT.width,
  height: BENCH_PLOT.height,
});
let seed = SCATTER_SEED;
let active = null;
let ready = false;
const [xMin, xMax] = scatterXDomain(points);
const [yMin, yMax] = SCATTER_Y_DOMAIN;
root.dataset.probeRenderer = renderer;
root.dataset.probePoints = String(points);
root.dataset.probeSelection = "none";
root.dataset.probeVersion = echarts.version;

// Inspect the actual chart configuration and projected plot outside the timed phases.
window.__ECHARTS_PROBE__ = {
  read: () => {
    const [left, bottom] = chart.convertToPixel({ gridIndex: 0 }, [xMin, yMin]);
    const [right, top] = chart.convertToPixel({ gridIndex: 0 }, [xMax, yMax]);
    const option = chart.getOption();
    const series = option.series;
    const dataParity = echartsScatterDataParity(series, points, seed);
    return {
      plot: { x: left, y: top, width: right - left, height: bottom - top },
      configuredMarks: series.reduce((sum, entry) => sum + entry.data.length, 0),
      dataParity,
      version: echarts.version,
    };
  },
};
const publish = () => {
  root.dataset.probeSeed = String(seed);
  ready = true;
  update.disabled = false;
  select.disabled = false;
};

// Listen before setOption even when the renderer finishes synchronously.
chart.on("finished", () => {
  if (!ready) publish();
});
const common = {
  animation: false,
  useUTC: true,
  backgroundColor: "transparent",
  grid: {
    left: BENCH_MARGIN.left,
    right: BENCH_MARGIN.right,
    top: BENCH_MARGIN.top,
    bottom: BENCH_MARGIN.bottom,
    containLabel: false,
    // In ECharts 6, opt out of automatic axis-label-driven grid shrinkage.
    outerBoundsMode: "none",
  },
  xAxis: {
    type: "time",
    min: xMin,
    max: xMax,
    splitLine: { show: false },
    axisLabel: { hideOverlap: true },
  },
  yAxis: {
    type: "value",
    min: yMin,
    max: yMax,
    splitLine: { show: false },
    axisLabel: { hideOverlap: true },
  },
  tooltip: {
    trigger: "item",
    triggerOn: "none",
    renderMode: "html",
    transitionDuration: 0,
    showDelay: 0,
    hideDelay: 0,
    confine: true,
    formatter: ({ dataIndex, value }) =>
      `<span data-probe-tooltip-index="${dataIndex}">${scatterTooltipText(dataIndex, value[1])}</span>`,
  },
  series: echartsScatterSeries(scatterRows(points, seed)),
};
chart.setOption(common);
update.onclick = () => {
  if (!ready) return;
  if (active != null) chart.dispatchAction({ type: "downplay", seriesIndex: 0, dataIndex: active });
  chart.dispatchAction({ type: "hideTip" });
  active = null;
  root.dataset.probeSelection = "none";
  ready = false;
  update.disabled = true;
  select.disabled = true;
  seed += 1;
  chart.setOption({ series: echartsScatterSeries(scatterRows(points, seed)) });
};
select.onclick = () => {
  if (!ready) return;
  active = scatterSelectionIndex(seed, points);
  chart.dispatchAction({ type: "highlight", seriesIndex: 0, dataIndex: active });
  chart.dispatchAction({ type: "showTip", seriesIndex: 0, dataIndex: active });
  root.dataset.probeSelection = String(active);
};
window.addEventListener("pagehide", () => chart.dispose(), { once: true });
