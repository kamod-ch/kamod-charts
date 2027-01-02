import { fireEvent, render } from "./testing-library";
import { describe, expect, it } from "vitest";
import { AreaChart, LineChart } from "../src";
import { planChartGeometry, planSeriesGeometry } from "../src/charts/series-geometry";

type Row = { t: number; y: number | null; z?: number | null };

const buildSeries = (count = 100_000): { rows: Row[]; peak: number; valley: number } => {
  const rows: Row[] = Array.from({ length: count }, (_, index) => ({
    t: index,
    y: Math.sin(index / 40),
    z: Math.cos(index / 40),
  }));
  const peak = Math.floor(count * 0.4);
  const valley = Math.floor(count * 0.7);
  rows[peak]!.y = 50;
  rows[valley]!.y = -40;
  rows[peak + 10]!.z = 80;
  const short = Math.min(1_000, count - 3);
  rows[short]!.y = null;
  rows[short + 1]!.y = null;
  const longStart = Math.min(20_000, Math.floor(count * 0.2));
  const longEnd = Math.min(longStart + 100, count);
  for (let index = longStart; index < longEnd; index += 1) {
    rows[index]!.y = null;
  }
  return { rows, peak, valley };
};

const readX = (row: Row) => row.t;
const readY = (row: Row) => row.y;

describe("large series geometry", () => {
  it("keeps the spike, the valley, and both gaps in 100000 sorted points", () => {
    const { rows, peak, valley } = buildSeries();
    const plan = planSeriesGeometry({
      data: rows,
      readX,
      readY,
      plotWidth: 576,
      pointsPerPixel: 2,
      gapThreshold: 50,
    });

    expect(plan.rawCount).toBe(100_000);
    expect(plan.visibleCount).toBe(100_000);
    expect(plan.mode).toBe("reduced");
    expect(plan.geometryCount).toBeLessThan(2_000);
    expect(plan.indices).toContain(peak);
    expect(plan.indices).toContain(valley);
    expect(plan.gapXs.length).toBeGreaterThan(0);
    expect(plan.indices).not.toContain(1_000);
    expect(plan.indices).not.toContain(20_050);
  });

  it("keeps offset extrema for two series and sorts an unsorted copy", () => {
    const { rows, peak } = buildSeries(20_000);
    const chart = planChartGeometry({
      data: rows,
      readX,
      readYs: [readY, (row) => row.z ?? null],
      plotWidth: 400,
    });
    expect(chart.series[0]?.indices).toContain(peak);
    expect(chart.series[1]?.indices).toContain(peak + 10);

    const shuffled = [...rows];
    const moved = shuffled.splice(peak, 1)[0]!;
    shuffled.splice(10, 0, moved);
    const unsorted = planSeriesGeometry({
      data: shuffled,
      readX,
      readY,
      plotWidth: 400,
    });
    expect(unsorted.indices).toContain(10);
    expect(shuffled[10]?.y).toBe(50);
    expect(rows[peak]?.y).toBe(50);
  });

  it("draws nothing at 0 px and returns every visible point after a zoom", () => {
    const { rows } = buildSeries(5_000);
    const idle = planSeriesGeometry({ data: rows, readX, readY, plotWidth: 0 });
    expect(idle.mode).toBe("idle");
    expect(idle.geometryCount).toBe(0);
    expect(idle.rawCount).toBe(5_000);

    const zoomed = planSeriesGeometry({
      data: rows,
      readX,
      readY,
      plotWidth: 576,
      window: [100, 140],
    });
    expect(zoomed.mode).toBe("exact");
    expect(zoomed.visibleCount).toBe(41);
    expect(zoomed.indices).toContain(100);
    expect(zoomed.indices).toContain(140);
  });

  it("falls back to every row when stacked series do not share nulls", () => {
    const rows: Row[] = [
      { t: 0, y: 1, z: 2 },
      { t: 1, y: null, z: 3 },
      { t: 2, y: 4, z: 5 },
    ];
    const plan = planChartGeometry({
      data: rows,
      readX,
      readYs: [readY, (row) => row.z ?? null],
      stacked: true,
      plotWidth: 100,
      maxPoints: 2,
    });
    expect(plan.mode).toBe("fallback");
    expect(plan.sharedIndices).toBeUndefined();
  });

  it("renders the raw spike on a reduced line and keeps the tooltip on the original row", () => {
    const { rows, peak } = buildSeries();
    const started = performance.now();
    const heapBefore = process.memoryUsage().heapUsed;
    const { container } = render(
      <LineChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={[{ key: "y", id: "load", label: "Load" }]}
        width={640}
        height={320}
        downsample
        tooltip
        title="Load"
      />,
    );
    const elapsed = performance.now() - started;
    const heapAfter = process.memoryUsage().heapUsed;
    const surface = container.querySelector("[data-kamod-chart-surface]");
    expect(surface?.getAttribute("data-kamod-chart-raw-count")).toBe("100000");
    expect(surface?.getAttribute("data-kamod-chart-geometry-mode")).toBe("reduced");
    expect(Number(surface?.getAttribute("data-kamod-chart-geometry-count"))).toBeLessThan(2_000);
    expect(
      container
        .querySelector("[data-kamod-chart-line-series]")
        ?.getAttribute("data-kamod-chart-geometry-max"),
    ).toBe("50");
    expect(rows[peak]?.y).toBe(50);

    const chart = container.querySelector("[data-kamod-chart-surface]");
    if (!chart) {
      throw new Error("surface");
    }
    fireEvent.keyDown(chart, { key: "Home" });
    expect(container.textContent).toContain(String(rows[0]?.y));
    expect(elapsed).toBeLessThan(3_000);

    const report = {
      raw: 100_000,
      visible: Number(surface?.getAttribute("data-kamod-chart-visible-count")),
      geometry: Number(surface?.getAttribute("data-kamod-chart-geometry-count")),
      renderMs: Math.round(elapsed * 10) / 10,
      heapDeltaBytes: heapAfter - heapBefore,
    };
    expect(report.visible).toBe(100_000);
    expect(report.geometry).toBeGreaterThan(0);
    expect(report.renderMs).toBeLessThan(3_000);
  });

  it("breaks an area path at a null gap", () => {
    const rows: Row[] = [
      { t: 0, y: 1 },
      { t: 1, y: 2 },
      { t: 2, y: null },
      { t: 3, y: 4 },
      { t: 4, y: 5 },
    ];
    const { container } = render(
      <AreaChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={[{ key: "y", id: "a", label: "A" }]}
        width={640}
        height={320}
        downsample={{ maxPoints: 10 }}
      />,
    );
    const path =
      container.querySelector("[data-kamod-chart-area-series] path")?.getAttribute("d") ?? "";
    expect(path.match(/M/g)?.length ?? 0).toBeGreaterThan(1);
  });
});
