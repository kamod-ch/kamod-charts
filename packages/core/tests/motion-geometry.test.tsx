import { fireEvent, render } from "./testing-library";
import { describe, expect, it } from "vitest";
import { AreaChart as StaticAreaChart, LineChart as StaticLineChart } from "../src";
import { planChartGeometry } from "../src/charts/series-geometry";
import { serializeChartDataCsv } from "../src/export/csv";
import { AreaChart as MotionAreaChart, LineChart as MotionLineChart } from "../src/motion";

type Row = { t: number; y: number | null; z?: number | null };

const WIDTH = 640;
const HEIGHT = 320;

const buildRows = (count: number): { rows: Row[]; peak: number; gap: number } => {
  const rows: Row[] = Array.from({ length: count }, (_, index) => ({
    t: index,
    y: Math.sin(index / 40),
    z: Math.cos(index / 40),
  }));
  const peak = Math.floor(count * 0.4);
  const gap = Math.min(Math.max(2, Math.floor(count * 0.2)), count - 3);
  rows[peak]!.y = 50;
  rows[gap]!.y = null;
  rows[gap + 1]!.y = null;
  return { rows, peak, gap };
};

const series = [{ key: "y" as const, id: "load", label: "Load" }];
const stackedSeries = [
  { key: "y" as const, id: "a", label: "A" },
  { key: "z" as const, id: "b", label: "B" },
];

const surfaceOf = (container: ParentNode) => {
  const surface = container.querySelector("[data-kamod-chart-surface]");
  if (!surface) {
    throw new Error("surface");
  }
  return surface;
};

const pathOf = (container: ParentNode, selector: string) =>
  container.querySelector(selector)?.getAttribute("d") ?? "";

const pathMoves = (path: string) => path.match(/M/g)?.length ?? 0;

const pathVertices = (path: string) => path.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.length ?? 0;

const tooltipLabel = (container: ParentNode) =>
  (container.querySelector("[data-kamod-chart-tooltip-label]")?.textContent ?? "").replace(
    /\s/g,
    "",
  );

const formattedIndex = (value: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value).replace(/\s/g, "");

const renderStaticArea = (rows: Row[], extra: Record<string, unknown> = {}) =>
  render(
    <StaticAreaChart
      data={rows}
      xKey="t"
      xScale="linear"
      series={series}
      width={WIDTH}
      height={HEIGHT}
      {...extra}
    />,
  );

const renderMotionArea = (rows: Row[], extra: Record<string, unknown> = {}) =>
  render(
    <MotionAreaChart
      data={rows}
      xKey="t"
      xScale="linear"
      series={series}
      width={WIDTH}
      height={HEIGHT}
      animate={{ reducedMotion: "never", duration: 0.35 }}
      {...extra}
    />,
  );

describe("motion geometry alignment", () => {
  it("reaches reduced mode for the chosen 5000-point dataset", () => {
    const { rows } = buildRows(5_000);
    const plan = planChartGeometry({
      data: rows,
      readX: (row) => row.t,
      readYs: [(row) => row.y],
      plotWidth: 576,
    });
    expect(plan.mode).toBe("reduced");
    expect(plan.geometryCount).toBeLessThan(rows.length);

    const { container } = renderStaticArea(rows, { downsample: true });
    expect(surfaceOf(container).getAttribute("data-kamod-chart-geometry-mode")).toBe("reduced");
  });

  it.each([100, 5_000, 20_000] as const)(
    "matches static and motion area geometry for %s points with downsample on and off",
    (count) => {
      const { rows, peak, gap } = buildRows(count);

      for (const downsample of [false, true] as const) {
        const extra = downsample ? { downsample: true, tooltip: true } : { tooltip: true };
        const staticView = renderStaticArea(rows, extra);
        const motionView = renderMotionArea(rows, extra);
        const staticSurface = surfaceOf(staticView.container);
        const motionSurface = surfaceOf(motionView.container);

        if (downsample) {
          expect(staticSurface.getAttribute("data-kamod-chart-geometry-mode")).toBe(
            motionSurface.getAttribute("data-kamod-chart-geometry-mode"),
          );
          expect(staticSurface.getAttribute("data-kamod-chart-geometry-count")).toBe(
            motionSurface.getAttribute("data-kamod-chart-geometry-count"),
          );
          if (count >= 5_000) {
            expect(staticSurface.getAttribute("data-kamod-chart-geometry-mode")).toBe("reduced");
          }
        } else {
          expect(staticSurface.getAttribute("data-kamod-chart-geometry-mode")).toBeNull();
        }

        expect(motionView.container.querySelector("[data-kamod-chart-motion]")).not.toBeNull();
        const staticPath = pathOf(staticView.container, "[data-kamod-chart-area-series] path");
        const motionPath = pathOf(motionView.container, "[data-kamod-chart-area-series] path");
        expect(motionPath).toBe(staticPath);
        expect(pathMoves(staticPath)).toBeGreaterThan(1);
        expect(rows[gap]?.y).toBeNull();
        expect(rows[peak]?.y).toBe(50);

        fireEvent.keyDown(motionSurface, { key: "Home" });
        expect(tooltipLabel(motionView.container)).toBe(formattedIndex(0));
        fireEvent.keyDown(motionSurface, { key: "End" });
        expect(tooltipLabel(motionView.container)).toBe(formattedIndex(count - 1));

        staticView.unmount();
        motionView.unmount();
      }
    },
  );

  it("matches stacked area and stacked line geometry after downsample", () => {
    const { rows } = buildRows(5_000);
    const stackedRows = rows.map((row) => ({ ...row, z: row.y == null ? null : (row.z ?? 0) }));

    const staticArea = render(
      <StaticAreaChart
        data={stackedRows}
        xKey="t"
        xScale="linear"
        series={stackedSeries}
        stacked
        downsample
        width={WIDTH}
        height={HEIGHT}
      />,
    );
    const motionArea = render(
      <MotionAreaChart
        data={stackedRows}
        xKey="t"
        xScale="linear"
        series={stackedSeries}
        stacked
        downsample
        width={WIDTH}
        height={HEIGHT}
        animate={{ reducedMotion: "never", duration: 0.35 }}
      />,
    );
    expect(surfaceOf(staticArea.container).getAttribute("data-kamod-chart-geometry-mode")).toBe(
      "reduced",
    );
    expect(motionArea.container.querySelector("[data-kamod-chart-motion]")).not.toBeNull();
    expect(pathOf(motionArea.container, "[data-kamod-chart-series-id='a'] path")).toBe(
      pathOf(staticArea.container, "[data-kamod-chart-series-id='a'] path"),
    );
    expect(pathOf(motionArea.container, "[data-kamod-chart-series-id='b'] path")).toBe(
      pathOf(staticArea.container, "[data-kamod-chart-series-id='b'] path"),
    );

    const staticLine = render(
      <StaticLineChart
        data={stackedRows}
        xKey="t"
        xScale="linear"
        series={stackedSeries}
        stacked
        downsample
        width={WIDTH}
        height={HEIGHT}
      />,
    );
    const motionLine = render(
      <MotionLineChart
        data={stackedRows}
        xKey="t"
        xScale="linear"
        series={stackedSeries}
        stacked
        downsample
        width={WIDTH}
        height={HEIGHT}
        animate={{ reducedMotion: "never", duration: 0.35 }}
      />,
    );
    expect(motionLine.container.querySelector("[data-kamod-chart-motion]")).not.toBeNull();
    expect(pathOf(motionLine.container, "[data-kamod-chart-series-id='a'] path")).toBe(
      pathOf(staticLine.container, "[data-kamod-chart-series-id='a'] path"),
    );
    expect(pathOf(motionLine.container, "[data-kamod-chart-series-id='b'] path")).toBe(
      pathOf(staticLine.container, "[data-kamod-chart-series-id='b'] path"),
    );
  });

  it("keeps reduced motion geometry across two widths and a viewport change", () => {
    const { rows, peak } = buildRows(5_000);
    const narrow = renderMotionArea(rows, { downsample: true, width: 320, tooltip: true });
    const wide = renderMotionArea(rows, { downsample: true, width: 960, tooltip: true });
    expect(surfaceOf(narrow.container).getAttribute("data-kamod-chart-geometry-mode")).toBe(
      "reduced",
    );
    expect(surfaceOf(wide.container).getAttribute("data-kamod-chart-geometry-mode")).toBe(
      "reduced",
    );
    expect(
      Number(surfaceOf(wide.container).getAttribute("data-kamod-chart-geometry-count")),
    ).toBeGreaterThan(
      Number(surfaceOf(narrow.container).getAttribute("data-kamod-chart-geometry-count")),
    );

    const view = renderMotionArea(rows, { downsample: true, tooltip: true });
    const before = pathOf(view.container, "[data-kamod-chart-area-series] path");
    view.rerender(
      <MotionAreaChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={series}
        width={WIDTH}
        height={HEIGHT}
        downsample
        tooltip
        xDomain={[100, 180]}
        animate={{ reducedMotion: "always" }}
      />,
    );
    const zoomed = surfaceOf(view.container);
    expect(zoomed.getAttribute("data-kamod-chart-geometry-mode")).toBe("exact");
    const zoomedStatic = renderStaticArea(rows, {
      downsample: true,
      tooltip: true,
      xDomain: [100, 180],
    });
    expect(pathOf(view.container, "[data-kamod-chart-area-series] path")).toBe(
      pathOf(zoomedStatic.container, "[data-kamod-chart-area-series] path"),
    );
    expect(pathOf(view.container, "[data-kamod-chart-area-series] path")).not.toBe(before);
    expect(Number(zoomed.getAttribute("data-kamod-chart-visible-count"))).toBeLessThan(rows.length);
    fireEvent.keyDown(zoomed, { key: "Home" });
    expect(tooltipLabel(view.container)).toBe(formattedIndex(0));
    expect(rows[peak]?.y).toBe(50);
  });

  it("keeps original rows for keyboard, markers, and CSV after a reduced motion render", () => {
    const { rows, peak } = buildRows(5_000);
    const { container } = renderMotionArea(rows, {
      downsample: true,
      tooltip: true,
      showPoints: true,
    });
    const surface = surfaceOf(container);
    expect(surface.getAttribute("data-kamod-chart-raw-count")).toBe("5000");
    expect(Number(surface.getAttribute("data-kamod-chart-geometry-count"))).toBeLessThan(2_000);
    expect(container.querySelectorAll("[data-kamod-chart-area-series] circle").length).toBeLessThan(
      2_000,
    );
    expect(container.querySelectorAll("[data-kamod-chart-area-series] circle").length).toBe(
      Number(
        container
          .querySelector("[data-kamod-chart-area-series]")
          ?.getAttribute("data-kamod-chart-geometry-count"),
      ),
    );

    fireEvent.keyDown(surface, { key: "Home" });
    expect(tooltipLabel(container)).toBe(formattedIndex(0));
    fireEvent.keyDown(surface, { key: "End" });
    expect(tooltipLabel(container)).toBe(formattedIndex(4_999));
    expect(rows[peak]?.y).toBe(50);

    const csv = serializeChartDataCsv({
      data: rows,
      columns: [
        { key: "t", header: "t", value: (row) => row.t },
        { key: "y", header: "y", value: (row) => row.y },
      ],
    });
    expect(csv.split("\n").filter(Boolean).length).toBeGreaterThan(5_000);
    expect(csv).toContain(`${peak},50`);
    expect(pathVertices(pathOf(container, "[data-kamod-chart-area-series] path"))).toBeLessThan(
      8_000,
    );
  });

  it("records jsdom render times for motion area with downsample on and off", () => {
    const samples = [5_000, 20_000] as const;
    const report: Array<{
      count: number;
      downsample: boolean;
      renderMs: number;
      geometry: string | null;
    }> = [];

    for (const count of samples) {
      const { rows } = buildRows(count);
      for (const downsample of [false, true] as const) {
        const started = performance.now();
        const view = renderMotionArea(rows, downsample ? { downsample: true } : {});
        const renderMs = Math.round((performance.now() - started) * 10) / 10;
        report.push({
          count,
          downsample,
          renderMs,
          geometry: surfaceOf(view.container).getAttribute("data-kamod-chart-geometry-mode"),
        });
        expect(view.container.querySelector("[data-kamod-chart-motion]")).not.toBeNull();
        view.unmount();
      }
    }

    expect(report.every((entry) => Number.isFinite(entry.renderMs) && entry.renderMs >= 0)).toBe(
      true,
    );
    expect(
      report
        .filter((entry) => entry.downsample && entry.count >= 5_000)
        .every((entry) => entry.geometry === "reduced"),
    ).toBe(true);
    console.info("motion-geometry render measurement", {
      method:
        "performance.now around render() in vitest/jsdom on Node; first client render with skipEnter, not a browser frame budget",
      report,
    });
  });

  it("matches unstacked motion line geometry and replaces the path after a filter", () => {
    const { rows } = buildRows(5_000);
    const staticView = render(
      <StaticLineChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={series}
        downsample
        width={WIDTH}
        height={HEIGHT}
      />,
    );
    const motionView = render(
      <MotionLineChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={series}
        downsample
        width={WIDTH}
        height={HEIGHT}
        animate={{ reducedMotion: "never", duration: 0.35 }}
      />,
    );
    expect(motionView.container.querySelector("[data-kamod-chart-motion]")).not.toBeNull();
    expect(pathOf(motionView.container, "[data-kamod-chart-line-series] path")).toBe(
      pathOf(staticView.container, "[data-kamod-chart-line-series] path"),
    );

    const filtered = rows.filter((row) => row.t < 200);
    motionView.rerender(
      <MotionLineChart
        data={filtered}
        xKey="t"
        xScale="linear"
        series={series}
        downsample
        width={WIDTH}
        height={HEIGHT}
        animate={{ reducedMotion: "always" }}
      />,
    );
    const filteredStatic = render(
      <StaticLineChart
        data={filtered}
        xKey="t"
        xScale="linear"
        series={series}
        downsample
        width={WIDTH}
        height={HEIGHT}
      />,
    );
    expect(pathOf(motionView.container, "[data-kamod-chart-line-series] path")).toBe(
      pathOf(filteredStatic.container, "[data-kamod-chart-line-series] path"),
    );
  });
});
