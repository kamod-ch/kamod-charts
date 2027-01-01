import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { AreaChart as StaticAreaChart } from "../src/charts/area-chart";
import { LineChart as StaticLineChart } from "../src/charts/line-chart";
import { AreaChart as MotionAreaChart, LineChart as MotionLineChart } from "../src/motion";
import { getStackedValues, inferStackedDomain, isCompleteStackIndex } from "../src/series/stack";
import { serializeChartDataCsv } from "../src/export/csv";
import { fireEvent, render } from "./testing-library";

const rows = [
  { t: 1, a: 60, b: 40 },
  { t: 2, a: 60, b: null },
  { t: 3, a: 60, b: 0 },
];

const series = [
  { key: "a" as const, id: "a", label: "A" },
  { key: "b" as const, id: "b", label: "B" },
];

const stackSeries = [
  { id: "a", value: "a" as const },
  { id: "b", value: "b" as const },
];

const pathMoves = (markup: string, seriesId: string): number => {
  const match = markup.match(
    new RegExp(`data-kamod-chart-series-id="${seriesId}"[\\s\\S]*?<path[^>]*\\sd="([^"]*)"`),
  );
  return match?.[1]?.match(/M/g)?.length ?? 0;
};

describe("stacked missing values", () => {
  it("keeps the historical zero baseline by default", () => {
    const layers = getStackedValues(rows, stackSeries);
    expect(layers[1]?.[1]?.value).toBe(0);
    expect(layers[1]?.[0]?.y1).toBe(100);
    expect(layers[1]?.[1]?.y1).toBe(60);
    expect(layers[1]?.[2]?.y1).toBe(60);
    expect(inferStackedDomain(rows, stackSeries)[1]).toBe(100);
  });

  it("treats a true zero as defined and a missing stack as a gap", () => {
    expect(isCompleteStackIndex(rows[2]!, 2, stackSeries)).toBe(true);
    expect(isCompleteStackIndex(rows[1]!, 1, stackSeries)).toBe(false);
    expect(inferStackedDomain(rows, stackSeries, undefined, "gap")).toEqual([0, 100]);
  });

  it("breaks stacked areas and lines when stackMissing is gap", () => {
    const area = renderToString(
      <StaticAreaChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        width={480}
        height={240}
      />,
    );
    const line = renderToString(
      <StaticLineChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        width={480}
        height={240}
      />,
    );
    expect(area).toContain("data-kamod-chart-stacked-area-series");
    expect(area).not.toContain("NaN");
    expect(pathMoves(area, "a")).toBeGreaterThan(1);
    expect(line).toContain("data-kamod-chart-stacked-line-series");
    expect(line).not.toContain("NaN");
    expect(pathMoves(line, "a")).toBeGreaterThan(1);
  });

  it("does not announce a placeholder stack total for a missing value", () => {
    const { container } = render(
      <StaticAreaChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        tooltip
        width={480}
        height={240}
      />,
    );
    const surface = container.querySelector("[data-kamod-chart-surface]");
    fireEvent.keyDown(surface!, { key: "Home" });
    fireEvent.keyDown(surface!, { key: "ArrowRight" });
    expect(container.textContent).toContain("–");
    expect(container.textContent).not.toContain("[60–60]");
  });

  it("keeps a missing default-stack value unconfirmed in the tooltip", () => {
    const { container } = render(
      <StaticAreaChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        tooltip
        width={480}
        height={240}
      />,
    );
    const surface = container.querySelector("[data-kamod-chart-surface]");
    fireEvent.keyDown(surface!, { key: "Home" });
    fireEvent.keyDown(surface!, { key: "ArrowRight" });
    expect(container.textContent).toContain("B: –");
    expect(container.textContent).not.toContain("B: 0");
  });

  it("covers undefined, NaN, Infinity, negatives, hidden series, motion, viewport and CSV", () => {
    const messy = [
      { t: 1, a: 10, b: -4 },
      { t: 2, a: undefined, b: 3 },
      { t: 3, a: Number.NaN, b: 3 },
      { t: 4, a: Number.POSITIVE_INFINITY, b: 3 },
      { t: 5, a: 8, b: 2 },
    ];
    expect(isCompleteStackIndex(messy[0]!, 0, stackSeries)).toBe(true);
    expect(isCompleteStackIndex(messy[1]!, 1, stackSeries)).toBe(false);
    expect(isCompleteStackIndex(messy[2]!, 2, stackSeries)).toBe(false);
    expect(isCompleteStackIndex(messy[3]!, 3, stackSeries)).toBe(false);

    const hidden = renderToString(
      <StaticAreaChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        hiddenSeriesIds={["b"]}
        width={480}
        height={240}
      />,
    );
    expect(hidden).not.toContain("NaN");
    expect(pathMoves(hidden, "a")).toBe(1);

    const motion = renderToString(
      <MotionAreaChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        animate={{ reducedMotion: "never" }}
        width={480}
        height={240}
      />,
    );
    expect(motion).toContain("data-kamod-chart-stacked-area-series");
    expect(pathMoves(motion, "a")).toBeGreaterThan(1);

    const motionLine = renderToString(
      <MotionLineChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        animate={{ reducedMotion: "always" }}
        width={480}
        height={240}
      />,
    );
    expect(motionLine).toContain("data-kamod-chart-stacked-line-series");
    expect(pathMoves(motionLine, "a")).toBeGreaterThan(1);

    const viewport = renderToString(
      <StaticAreaChart
        data={rows}
        xKey="t"
        xScale="linear"
        xDomain={[1, 3]}
        series={series}
        stacked
        stackMissing="gap"
        downsample
        width={480}
        height={240}
      />,
    );
    expect(viewport).not.toContain("NaN");
    expect(pathMoves(viewport, "a")).toBeGreaterThan(1);

    const csv = serializeChartDataCsv({
      data: rows,
      columns: [
        { key: "t", header: "t", value: (row) => row.t },
        { key: "a", header: "a", value: (row) => row.a },
        { key: "b", header: "b", value: (row) => row.b },
      ],
    });
    expect(csv).toContain("2,60,");
    expect(csv).toContain("3,60,0");
  });

  it("keeps a downsample gap and leaves an independent stack group visible", () => {
    const dense = Array.from({ length: 40 }, (_, index) => ({
      t: index + 1,
      a: 60,
      b: index === 20 ? null : 40,
      c: 10,
      d: 5,
    }));
    const sampled = renderToString(
      <StaticAreaChart
        data={dense}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        downsample={{ maxPoints: 8 }}
        width={240}
        height={240}
      />,
    );
    expect(sampled).not.toContain("NaN");
    expect(pathMoves(sampled, "a")).toBeGreaterThan(1);

    const grouped = renderToString(
      <StaticLineChart
        data={rows}
        xKey="t"
        xScale="linear"
        series={[
          { key: "a", id: "a", stackId: "left" },
          { key: "b", id: "b", stackId: "left" },
          { key: "a", id: "c", stackId: "right" },
        ]}
        stackMissing="gap"
        width={480}
        height={240}
      />,
    );
    expect(grouped).toContain('data-kamod-chart-series-id="c"');
    expect(grouped).toContain("L208,76.8");
    expect(grouped).not.toContain("NaN");
    expect(grouped).not.toContain(
      'data-kamod-chart-series-id="a" data-kamod-chart-stack-member=""><circle cx="208"',
    );
  });
});
