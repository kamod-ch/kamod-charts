import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { AreaChart as StaticAreaChart } from "../src/charts/area-chart";
import { LineChart as StaticLineChart } from "../src/charts/line-chart";
import { AreaChart as MotionAreaChart, LineChart as MotionLineChart } from "../src/motion";
import {
  getSignedStackValues,
  getStackedValues,
  inferStackedDomain,
  isCompleteStackIndex,
  isDefinedStackSeriesIndex,
} from "../src/series/stack";
import { serializeChartDataCsv } from "../src/export/csv";
import { fireEvent, render } from "./testing-library";

const rows = [
  { t: 1, a: 60, b: 40 },
  { t: 2, a: 60, b: null },
  { t: 3, a: 60, b: 0 },
];

const neighborRows = [
  { t: 1, a: 60, b: 40 },
  { t: 2, a: 60, b: 40 },
  { t: 3, a: 60, b: null },
  { t: 4, a: 60, b: 0 },
  { t: 5, a: 60, b: 0 },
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

  it("keeps A continuous and breaks B at 100, gap, 60", () => {
    const layers = getSignedStackValues(neighborRows, stackSeries);
    expect(layers[1]?.map((point) => (point.defined ? point.y1 : null))).toEqual([
      100,
      100,
      null,
      60,
      60,
    ]);
    expect(isDefinedStackSeriesIndex(neighborRows[2]!, 2, stackSeries, 0)).toBe(true);
    expect(isDefinedStackSeriesIndex(neighborRows[2]!, 2, stackSeries, 1)).toBe(false);
    expect(isDefinedStackSeriesIndex(neighborRows[3]!, 3, stackSeries, 1)).toBe(true);

    const area = renderToString(
      <StaticAreaChart
        data={neighborRows}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        showPoints
        width={480}
        height={240}
      />,
    );
    const line = renderToString(
      <StaticLineChart
        data={neighborRows}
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
    expect(pathMoves(area, "a")).toBe(1);
    expect(pathMoves(area, "b")).toBeGreaterThan(1);
    expect(
      area.match(/data-kamod-chart-series-id="a"[\s\S]*?<\/g>/)?.[0].match(/<circle/g)?.length,
    ).toBe(5);
    expect(
      area.match(/data-kamod-chart-series-id="b"[\s\S]*?<\/g>/)?.[0].match(/<circle/g)?.length,
    ).toBe(4);
    expect(line).toContain("data-kamod-chart-stacked-line-series");
    expect(line).not.toContain("NaN");
    expect(pathMoves(line, "a")).toBe(1);
    expect(pathMoves(line, "b")).toBeGreaterThan(1);
  });

  it("treats a missing field like null and a true zero as defined", () => {
    const missingField = [
      { t: 1, a: 60, b: 40 },
      { t: 2, a: 60, b: 40 },
      { t: 3, a: 60 },
      { t: 4, a: 60, b: 0 },
      { t: 5, a: 60, b: 0 },
    ];
    const zero = neighborRows.map((row) => (row.t === 3 ? { ...row, b: 0 } : row));
    const missingMarkup = renderToString(
      <StaticAreaChart
        data={missingField}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        width={480}
        height={240}
      />,
    );
    const zeroMarkup = renderToString(
      <StaticAreaChart
        data={zero}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        width={480}
        height={240}
      />,
    );
    expect(pathMoves(missingMarkup, "a")).toBe(1);
    expect(pathMoves(missingMarkup, "b")).toBeGreaterThan(1);
    expect(pathMoves(zeroMarkup, "a")).toBe(1);
    expect(pathMoves(zeroMarkup, "b")).toBe(1);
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
    expect(pathMoves(motion, "a")).toBe(1);
    expect(pathMoves(motion, "b")).toBeGreaterThan(1);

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
    expect(pathMoves(motionLine, "a")).toBe(1);
    expect(pathMoves(motionLine, "b")).toBeGreaterThan(1);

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
    expect(pathMoves(viewport, "a")).toBe(1);
    expect(pathMoves(viewport, "b")).toBeGreaterThan(1);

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
    expect(pathMoves(sampled, "a")).toBe(1);
    expect(pathMoves(sampled, "b")).toBeGreaterThan(1);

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
    const groupA = grouped.match(/data-kamod-chart-series-id="a"[\s\S]*?<\/g>/)?.[0];
    const groupB = grouped.match(/data-kamod-chart-series-id="b"[\s\S]*?<\/g>/)?.[0];
    expect(groupA).toContain('data-kamod-chart-index="1"');
    expect(groupB).not.toContain('data-kamod-chart-index="1"');
  });

  it("keeps an explicit connectNulls bridge on stacked lines", () => {
    const bridged = renderToString(
      <StaticLineChart
        data={neighborRows}
        xKey="t"
        xScale="linear"
        series={series}
        stacked
        stackMissing="gap"
        connectNulls
        width={480}
        height={240}
      />,
    );
    expect(pathMoves(bridged, "a")).toBe(1);
    expect(pathMoves(bridged, "b")).toBe(1);
  });

  it("updates null and zero on the same baseline without inventing a bridge", () => {
    const { container, rerender } = render(
      <MotionAreaChart
        data={neighborRows}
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
    const pathOf = (seriesId: string) =>
      container
        .querySelector(`[data-kamod-chart-series-id="${seriesId}"] path`)
        ?.getAttribute("d") ?? "";
    expect(pathOf("a").match(/M/g)?.length ?? 0).toBe(1);
    expect(pathOf("b").match(/M/g)?.length ?? 0).toBeGreaterThan(1);

    rerender(
      <MotionAreaChart
        data={neighborRows.map((row) => (row.t === 3 ? { ...row, b: 0 } : row))}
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
    expect(pathOf("a").match(/M/g)?.length ?? 0).toBe(1);
    expect(pathOf("b").match(/M/g)?.length ?? 0).toBe(1);

    rerender(
      <MotionAreaChart
        data={neighborRows}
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
    expect(pathOf("a").match(/M/g)?.length ?? 0).toBe(1);
    expect(pathOf("b").match(/M/g)?.length ?? 0).toBeGreaterThan(1);
  });
});
