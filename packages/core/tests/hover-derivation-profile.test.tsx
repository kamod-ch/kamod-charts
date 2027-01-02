import { fireEvent, render } from "./testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as layoutModel from "../src/charts/cartesian-layout-model";
import * as xIndex from "../src/charts/cartesian-x-index";
import * as barGeometry from "../src/charts/bar-geometry";
import * as interaction from "../src/charts/cartesian-interaction";
import { AreaChart, BarChart, LineChart } from "../src";
import * as cartesian from "../src/series/cartesian";
import * as paths from "../src/series/paths";
import * as stack from "../src/series/stack";
import * as stackedPoints from "../src/series/stacked-line-points";
import * as scales from "../src/scales";

const ROWS = 200;
const MOVES = 100;
const CHART_WIDTH = 640;
const CHART_HEIGHT = 320;

type Row = { x: number | null; label: string; a: number | null; b: number };

const rows = (shift = 0): Row[] =>
  Array.from({ length: ROWS }, (_, index) => ({
    x: index,
    label: `c${index}`,
    a: index % 17 === 0 ? null : index + shift,
    b: ROWS - index + shift,
  }));

const series = [
  { key: "a" as const, label: "A" },
  { key: "b" as const, label: "B" },
];
const fullDomain: readonly [number, number] = [0, ROWS - 1];
const zoomedDomain: readonly [number, number] = [10, 40];

const spies = {
  layout: vi.spyOn(layoutModel, "buildCartesianLayoutModel"),
  xIndex: vi.spyOn(xIndex, "buildCartesianXIndex"),
  domainCombined: vi.spyOn(cartesian, "inferCombinedNumericDomain"),
  domainStacked: vi.spyOn(stack, "inferStackedDomain"),
  domainGrouped: vi.spyOn(stack, "inferGroupedDomain"),
  points: vi.spyOn(cartesian, "getCartesianPoints"),
  scales: vi.spyOn(cartesian, "createCartesianScales"),
  linePath: vi.spyOn(paths, "buildLinePath"),
  areaPath: vi.spyOn(paths, "buildAreaPath"),
  bars: vi.spyOn(barGeometry, "resolveBarGeometry"),
  stackedValues: vi.spyOn(stack, "getStackedValues"),
  stackLayers: vi.spyOn(stackedPoints, "buildStackLayers"),
  linearScale: vi.spyOn(scales, "createLinearScale"),
};

const clearSpies = () => {
  for (const spy of Object.values(spies)) {
    spy.mockClear();
  }
};

const mockSurfaceRect = (surface: Element) => {
  Object.defineProperty(surface, "getBoundingClientRect", {
    configurable: true,
    value: () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: CHART_WIDTH,
      bottom: CHART_HEIGHT,
      width: CHART_WIDTH,
      height: CHART_HEIGHT,
      toJSON: () => ({}),
    }),
  });
};

const surfaceOf = (container: ParentNode) => {
  const surface = container.querySelector("[data-kamod-chart-surface]");
  if (!surface) {
    throw new Error("expected chart surface");
  }
  mockSurfaceRect(surface);
  return surface;
};

const moveAcross = (container: ParentNode) => {
  const surface = surfaceOf(container);
  const plot = interaction.resolvePlotAreaFromSize(CHART_WIDTH, CHART_HEIGHT);
  for (let step = 0; step < MOVES; step += 1) {
    const plotX = (plot.width * step) / (MOVES - 1);
    fireEvent.pointerMove(surface, {
      clientX: plot.x + plotX,
      clientY: plot.y + plot.height / 2,
    });
  }
};

const lineProps = {
  xKey: "x" as const,
  series,
  width: CHART_WIDTH,
  height: CHART_HEIGHT,
  tooltip: true as const,
  showGrid: true as const,
};

describe("hover derivations", () => {
  beforeEach(() => {
    clearSpies();
  });

  it("keeps the line x index, domain, scales, and path while the pointer moves", () => {
    const initial = rows();
    const { container, rerender } = render(<LineChart data={initial} {...lineProps} />);
    clearSpies();
    const surface = surfaceOf(container);
    const plot = interaction.resolvePlotAreaFromSize(CHART_WIDTH, CHART_HEIGHT);
    const tipAt = (fraction: number) => {
      fireEvent.pointerMove(surface, {
        clientX: plot.x + plot.width * fraction,
        clientY: plot.y + plot.height / 2,
      });
      return container.querySelector("[data-kamod-chart-tooltip]")?.textContent ?? "";
    };
    const firstTip = tipAt(0.25);
    const lastTip = tipAt(0.75);
    moveAcross(container);

    expect(spies.layout).not.toHaveBeenCalled();
    expect(spies.xIndex).not.toHaveBeenCalled();
    expect(spies.domainCombined).not.toHaveBeenCalled();
    expect(spies.points).not.toHaveBeenCalled();
    expect(spies.linePath).not.toHaveBeenCalled();
    expect(spies.scales).not.toHaveBeenCalled();
    expect(spies.linearScale).not.toHaveBeenCalled();
    expect(firstTip).not.toBe("");
    expect(lastTip).not.toBe(firstTip);

    clearSpies();
    rerender(<LineChart data={rows(1)} {...lineProps} />);
    expect(spies.layout).toHaveBeenCalledTimes(1);
    expect(spies.xIndex).toHaveBeenCalledTimes(1);
    expect(spies.domainCombined).toHaveBeenCalledTimes(1);
    expect(spies.points).toHaveBeenCalledTimes(2);
    expect(spies.linePath).toHaveBeenCalledTimes(2);
  });

  it("rebuilds the line index for a new series array, a hidden series, and a new x domain", () => {
    const data = rows();
    const { container, rerender } = render(
      <LineChart data={data} {...lineProps} xScale="linear" showLegend xDomain={fullDomain} />,
    );
    clearSpies();
    rerender(
      <LineChart data={data} {...lineProps} xScale="linear" showLegend xDomain={fullDomain} />,
    );
    expect(spies.layout).not.toHaveBeenCalled();

    const nextSeries = [
      { key: "a" as const, label: "A" },
      { key: "b" as const, label: "B" },
    ];
    clearSpies();
    rerender(
      <LineChart
        data={data}
        {...lineProps}
        xScale="linear"
        series={nextSeries}
        showLegend
        xDomain={fullDomain}
      />,
    );
    expect(spies.layout.mock.calls.length).toBeGreaterThan(0);
    expect(spies.xIndex.mock.calls.length).toBeGreaterThan(0);

    clearSpies();
    const legendButton = container.querySelector("[data-kamod-chart-legend-item]");
    if (!legendButton) {
      throw new Error("expected legend button");
    }
    fireEvent.click(legendButton);
    expect(spies.domainCombined.mock.calls.length).toBeGreaterThan(0);
    expect(spies.layout.mock.calls.length).toBeGreaterThan(0);

    clearSpies();
    rerender(
      <LineChart
        data={data}
        {...lineProps}
        xScale="linear"
        series={nextSeries}
        showLegend
        xDomain={zoomedDomain}
      />,
    );
    expect(spies.layout.mock.calls.length).toBeGreaterThan(0);
    expect(spies.xIndex.mock.calls.length).toBeGreaterThan(0);
  });

  it("skips a null x and still hovers without a new index", () => {
    const data = [
      { x: 0, label: "a", a: 1, b: 2 },
      { x: null, label: "gap", a: 9, b: 4 },
      { x: 2, label: "c", a: 3, b: 1 },
    ];
    const { container } = render(
      <LineChart
        data={data}
        xKey="x"
        series={series}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
      />,
    );
    const built = spies.xIndex.mock.results.at(-1)?.value as { indices: readonly number[] } | null;
    expect(built?.indices).not.toContain(1);
    clearSpies();
    moveAcross(container);
    expect(spies.xIndex).not.toHaveBeenCalled();
    expect(spies.layout).not.toHaveBeenCalled();
    expect(container.querySelector("[data-kamod-chart-tooltip]")).not.toBeNull();
  });

  it("keeps stacked line layers while the pointer moves and rebuilds them for new data", () => {
    const { container, rerender } = render(
      <LineChart
        data={rows()}
        xKey="x"
        series={series}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
        stacked
      />,
    );
    clearSpies();
    moveAcross(container);
    expect(spies.layout).not.toHaveBeenCalled();
    expect(spies.domainStacked).not.toHaveBeenCalled();
    expect(spies.linePath).not.toHaveBeenCalled();
    expect(spies.stackedValues).not.toHaveBeenCalled();
    expect(spies.stackLayers).not.toHaveBeenCalled();
    expect(container.querySelector("[data-kamod-chart-tooltip]")).not.toBeNull();

    clearSpies();
    rerender(
      <LineChart
        data={rows(1)}
        xKey="x"
        series={series}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
        stacked
      />,
    );
    expect(spies.layout).toHaveBeenCalledTimes(1);
    expect(spies.domainStacked).toHaveBeenCalledTimes(1);
    expect(spies.stackedValues).toHaveBeenCalledTimes(3);
    expect(spies.stackLayers).toHaveBeenCalledTimes(2);
    expect(spies.linePath).toHaveBeenCalledTimes(2);
  });

  it("keeps area geometry while the pointer moves", () => {
    const { container } = render(
      <AreaChart
        data={rows()}
        xKey="x"
        series={series}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
        showGrid
      />,
    );
    clearSpies();
    moveAcross(container);
    expect(spies.layout).not.toHaveBeenCalled();
    expect(spies.xIndex).not.toHaveBeenCalled();
    expect(spies.domainGrouped).not.toHaveBeenCalled();
    expect(spies.points).not.toHaveBeenCalled();
    expect(spies.areaPath).not.toHaveBeenCalled();
    expect(spies.linearScale).not.toHaveBeenCalled();
    expect(container.querySelector("[data-kamod-chart-tooltip]")).not.toBeNull();
  });

  it("keeps bar geometry while the pointer moves and rebuilds it for new data", () => {
    const { container, rerender } = render(
      <BarChart
        data={rows()}
        xKey="label"
        series={[{ key: "a", label: "A" }]}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
      />,
    );
    clearSpies();
    const barPath = [...container.querySelectorAll("[data-kamod-chart-bars] path")].at(-1);
    const barMatch = barPath?.getAttribute("d")?.match(/^M([\d.]+),([\d.]+)H([\d.]+)V([\d.]+)/);
    if (!barMatch) {
      throw new Error("expected a bar path");
    }
    const plot = interaction.resolvePlotAreaFromSize(CHART_WIDTH, CHART_HEIGHT);
    const barCenterX = (Number(barMatch[1]) + Number(barMatch[3])) / 2;
    const barCenterY = (Number(barMatch[2]) + Number(barMatch[4])) / 2;
    fireEvent.pointerMove(surfaceOf(container), {
      clientX: plot.x + barCenterX,
      clientY: plot.y + barCenterY,
    });
    expect(container.querySelector("[data-kamod-chart-tooltip]")).not.toBeNull();
    moveAcross(container);
    expect(spies.domainGrouped).not.toHaveBeenCalled();
    expect(spies.bars).not.toHaveBeenCalled();
    expect(spies.linearScale).not.toHaveBeenCalled();

    clearSpies();
    rerender(
      <BarChart
        data={rows(1)}
        xKey="label"
        series={[{ key: "a", label: "A" }]}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
      />,
    );
    expect(spies.domainGrouped).toHaveBeenCalledTimes(1);
    expect(spies.bars).toHaveBeenCalledTimes(1);
  });
});
