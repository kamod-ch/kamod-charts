import { fireEvent, render } from "./testing-library";
import { describe, expect, it } from "vitest";
import { BarChart, Chart, LineSeries, XAxis, YAxis } from "../src";
import { resolveBarGeometry } from "../src/charts/bar-geometry";
import { buildCartesianLayoutModel } from "../src/charts/cartesian-layout-model";
import {
  createCategoryProjection,
  resolveDisplayedNumericDomain,
} from "../src/charts/cartesian-projection";
import { createCartesianScales, getCartesianPoints } from "../src/series/cartesian";

type Row = { label: string | null; a: number | null; b?: number };

const rowsFor = (count: number): Row[] =>
  Array.from({ length: count }, (_, index) => ({
    label: `c${index}`,
    a: index % 2 === 0 ? 8 : -3,
    b: 2,
  }));

const tickX = (tick: Element): number => {
  const match = tick.getAttribute("transform")?.match(/translate\(([-\d.]+)/);
  if (!match?.[1]) {
    throw new Error("expected tick translation");
  }
  return Number(match[1]);
};

const barSpan = (bar: Element): { left: number; right: number } => {
  const path = bar.getAttribute("d") ?? "";
  const origin = path.match(/^M(-?\d+(?:\.\d+)?),/);
  const edge = path.match(/H(-?\d+(?:\.\d+)?)/);
  if (!origin?.[1] || !edge?.[1]) {
    throw new Error(`expected bar path, received ${path}`);
  }
  return { left: Number(origin[1]), right: Number(edge[1]) };
};

const renderSharedBand = (count: number, width: number) => {
  const data = rowsFor(count);
  return render(
    <BarChart
      data={data}
      xKey="label"
      series={[
        { key: "a", id: "a", label: "A" },
        { key: "b", id: "b", label: "B" },
      ]}
      width={width}
      height={320}
      yDomain={[-10, 12]}
      grouped
      showGrid
      tooltip
      plotForeground={<LineSeries dataKey="a" xScale="band" yDomain={[-10, 12]} showPoints />}
    />,
  );
};

const expectAligned = (container: ParentNode, count: number) => {
  const ticks = [
    ...container.querySelectorAll("[data-kamod-chart-x-axis] [data-kamod-chart-tick]"),
  ];
  const circles = [...container.querySelectorAll("[data-kamod-chart-line-series] circle")];
  const grid = [...container.querySelectorAll("[data-kamod-chart-grid] line")].filter(
    (line) => line.getAttribute("x1") === line.getAttribute("x2"),
  );
  expect(ticks).toHaveLength(count);
  expect(circles).toHaveLength(count);

  for (let index = 0; index < count; index += 1) {
    const label = `c${index}`;
    const tick = tickX(ticks[index]!);
    const line = Number(circles[index]?.getAttribute("cx"));
    const bars = [...container.querySelectorAll("[data-kamod-chart-bar]")].filter((bar) =>
      (bar.getAttribute("data-kamod-chart-key") ?? "").endsWith(`::${label}`),
    );
    expect(bars.length).toBeGreaterThan(0);
    const spans = bars.map(barSpan);
    const groupCenter =
      (Math.min(...spans.map((span) => span.left)) + Math.max(...spans.map((span) => span.right))) /
      2;
    const gridX = Number(grid[index]?.getAttribute("x1"));
    expect(Math.abs(groupCenter - tick)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(line - tick)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(gridX - tick)).toBeLessThanOrEqual(0.5);
  }
};

describe("shared cartesian projection", () => {
  it("aligns grouped bar centers, lines, ticks, and grid for 1, 2, and 12 categories", () => {
    for (const count of [1, 2, 12]) {
      const { container } = renderSharedBand(count, 960);
      expectAligned(container, count);
    }
  });

  it("keeps the crosshair on the group center", () => {
    const { container } = renderSharedBand(12, 960);
    const surface = container.querySelector("svg");
    if (!surface) {
      throw new Error("expected svg");
    }
    fireEvent.keyDown(surface, { key: "Home" });
    const crosshair = container.querySelector("[data-kamod-chart-crosshair] line");
    const tick = tickX(
      container.querySelector("[data-kamod-chart-x-axis] [data-kamod-chart-tick]")!,
    );
    expect(crosshair).not.toBeNull();
    expect(Math.abs(Number(crosshair?.getAttribute("x1")) - tick)).toBeLessThanOrEqual(0.5);
  });

  it("keeps category midpoints proportional when the plot size changes", () => {
    const narrow = createCategoryProjection({
      kind: "band",
      domain: rowsFor(12).map((row) => row.label!),
      range: [0, 320 - 64],
    });
    const wide = createCategoryProjection({
      kind: "band",
      domain: rowsFor(12).map((row) => row.label!),
      range: [0, 960 - 64],
    });
    for (const label of ["c0", "c5", "c11"]) {
      const left = narrow.locate(label)?.midpoint ?? 0;
      const right = wide.locate(label)?.midpoint ?? 0;
      expect(left / (320 - 64)).toBeCloseTo(right / (960 - 64), 8);
    }
  });

  it("collapses duplicate categories and skips empty or invalid values", () => {
    const data: Row[] = [
      { label: "a", a: 1 },
      { label: "a", a: 4 },
      { label: null, a: 9 },
      { label: "b", a: Number.NaN },
    ];
    const projection = createCategoryProjection({
      kind: "band",
      domain: ["a", "b"],
      range: [0, 200],
    });
    const scales = createCartesianScales({
      data,
      xKey: "label",
      yKey: "a",
      xScale: "band",
      xRange: [0, 200],
      yRange: [100, 0],
      yDomain: [-1, 10],
    });
    const points = getCartesianPoints(data, scales.xScale, scales.yScale, "label", "a");
    expect(projection.domain).toEqual(["a", "b"]);
    expect(points[0]?.x).toBeCloseTo(points[1]?.x ?? 0, 8);
    expect(points[0]?.x).toBeCloseTo(projection.locate("a")?.midpoint ?? 0, 8);
    expect(points[2]?.defined).toBe(false);
    expect(points[3]?.defined).toBe(false);
  });

  it("anchors mixed-sign bars on the zero value", () => {
    const data = [
      { label: "pos", a: 6 },
      { label: "neg", a: -4 },
    ];
    const bars = resolveBarGeometry({
      data,
      series: [{ key: "a", id: "a" }],
      xKey: "label",
      yDomain: [-8, 8],
      grouped: false,
      plotWidth: 400,
      plotHeight: 200,
    });
    const zero = 100;
    const positive = bars.find((bar) => bar.category === "pos");
    const negative = bars.find((bar) => bar.category === "neg");
    expect(positive).toBeDefined();
    expect(negative).toBeDefined();
    expect((positive?.y ?? 0) + (positive?.height ?? 0)).toBeCloseTo(zero, 5);
    expect(negative?.y).toBeCloseTo(zero, 5);
    expect(positive?.y ?? 1).toBeLessThan(zero);
    expect((negative?.y ?? 0) + (negative?.height ?? 0)).toBeGreaterThan(zero);
  });

  it("uses the band midpoint as the horizontal category center", () => {
    const data = rowsFor(4).map((row) => ({ ...row, label: row.label! }));
    const bars = resolveBarGeometry({
      data,
      series: [
        { key: "a", id: "a" },
        { key: "b", id: "b" },
      ],
      xKey: "label",
      yDomain: [-10, 12],
      grouped: true,
      horizontal: true,
      plotWidth: 400,
      plotHeight: 240,
    });
    const projection = createCategoryProjection({
      kind: "band",
      domain: data.map((row) => row.label),
      range: [0, 240],
    });
    for (const label of data.map((row) => row.label)) {
      const group = bars.filter((bar) => bar.category === label);
      const center = group.reduce((sum, bar) => sum + bar.y + bar.height / 2, 0) / group.length;
      expect(center).toBeCloseTo(projection.locate(label)?.midpoint ?? 0, 5);
      expect(group[0]?.categoryCenter).toBeCloseTo(center, 5);
    }
  });

  it("keeps a point scale distinct from a band scale", () => {
    const data = rowsFor(2);
    const band = createCartesianScales({
      data,
      xKey: "label",
      yKey: "a",
      xScale: "band",
      xRange: [0, 100],
      yRange: [10, 0],
    });
    const point = createCartesianScales({
      data,
      xKey: "label",
      yKey: "a",
      xScale: "point",
      xRange: [0, 100],
      yRange: [10, 0],
    });
    const bandX = getCartesianPoints(data, band.xScale, band.yScale, "label", "a")[0]?.x;
    const pointX = getCartesianPoints(data, point.xScale, point.yScale, "label", "a")[0]?.x;
    expect(bandX).not.toBeCloseTo(pointX ?? 0, 1);
  });

  it("does not nice a domain unless asked, and a second nice stays on the displayed domain", () => {
    const data = [
      { x: 3, y: 3 },
      { x: 97, y: 97 },
    ];
    const exact = createCartesianScales({
      data,
      xKey: "x",
      yKey: "y",
      xRange: [0, 100],
      yRange: [100, 0],
    });
    expect(exact.xScale.domain()).toEqual([3, 97]);
    const niced = createCartesianScales({
      data,
      xKey: "x",
      yKey: "y",
      xRange: [0, 100],
      yRange: [100, 0],
      nice: true,
    });
    const frozen = resolveDisplayedNumericDomain([3, 97], true);
    expect(niced.xScale.domain()).toEqual([...frozen]);
    const again = createCartesianScales({
      data,
      xKey: "x",
      yKey: "y",
      xDomain: frozen,
      yDomain: frozen,
      xRange: [0, 100],
      yRange: [100, 0],
      nice: true,
    });
    expect(again.xScale.domain()).toEqual([...frozen]);
  });

  it("records the plot rectangle and category domain on the layout model", () => {
    const data = rowsFor(3);
    const layout = buildCartesianLayoutModel({
      data,
      xKey: "label",
      xScale: "band",
      yDomain: [-10, 12],
      width: 640,
      height: 320,
      primarySeriesKey: "a",
    });
    expect(layout.plot).toEqual({ x: 48, y: 16, width: 576, height: 272 });
    expect(layout.xDomain).toEqual({ kind: "band", domain: ["c0", "c1", "c2"] });
    expect(layout.xIndex?.space).toBe("unit");
    expect(layout.xIndex?.xs).toHaveLength(3);
  });

  it("places a reference line on the same band midpoint as the line point", () => {
    const data = rowsFor(3);
    const { container } = render(
      <Chart data={data} xKey="label" xScale="band" width={640} height={320}>
        <XAxis />
        <YAxis dataKey="a" domain={[-10, 12]} />
        <LineSeries dataKey="a" xScale="band" yDomain={[-10, 12]} showPoints />
      </Chart>,
    );
    const tick = tickX(container.querySelectorAll("[data-kamod-chart-tick]")[1]!);
    const circle = Number(container.querySelectorAll("circle")[1]?.getAttribute("cx"));
    expect(Math.abs(circle - tick)).toBeLessThanOrEqual(0.5);
  });
});
