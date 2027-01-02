import { act, fireEvent, render } from "./testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolvePlotAreaFromSize } from "../src/charts/cartesian-interaction";
import {
  buildScatterInteractionCandidates,
  findNearestScatterCandidate,
  type ScatterInteractionCandidate,
} from "../src/charts/scatter-interaction";
import * as scatterInteraction from "../src/charts/scatter-interaction";
import { ScatterChart } from "../src";

const CHART_WIDTH = 640;
const CHART_HEIGHT = 320;
const plot = resolvePlotAreaFromSize(CHART_WIDTH, CHART_HEIGHT);

type Row = { id: string; x: number; y: number; group?: string; size?: number };

const percentile = (samples: readonly number[], ratio: number) => {
  const sorted = [...samples].sort((left, right) => left - right);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(ratio * sorted.length) - 1));
  return sorted[index] ?? 0;
};

const mulberry32 = (seed: number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let next = Math.imul(state ^ (state >>> 15), 1 | state);
    next = (next + Math.imul(next ^ (next >>> 7), 61 | next)) ^ next;
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
};

const mockSurfaceRect = (surface: Element, width = CHART_WIDTH, height = CHART_HEIGHT) => {
  Object.defineProperty(surface, "getBoundingClientRect", {
    configurable: true,
    value: () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: width,
      bottom: height,
      width,
      height,
      toJSON: () => ({}),
    }),
  });
};

const surfaceOf = (container: ParentNode) => {
  const surface = container.querySelector("[data-kamod-chart-surface]");
  if (!(surface instanceof Element)) {
    throw new Error("expected chart surface");
  }
  return surface;
};

const moveTo = (surface: Element, plotX: number, plotY: number, cssScale = 1) => {
  mockSurfaceRect(surface, CHART_WIDTH / cssScale, CHART_HEIGHT / cssScale);
  fireEvent.pointerMove(surface, {
    clientX: (plot.x + plotX) / cssScale,
    clientY: (plot.y + plotY) / cssScale,
  });
};

const activeKey = (container: ParentNode) =>
  container.querySelector("[data-kamod-chart-active]")?.getAttribute("data-kamod-chart-key") ??
  null;

describe("scatter hit testing", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("does not rebuild candidates while the pointer moves", () => {
    const data = [
      { id: "a", x: 1, y: 2 },
      { id: "b", x: 2, y: 8 },
      { id: "c", x: 4, y: 5 },
    ];
    const spy = vi.spyOn(scatterInteraction, "buildScatterInteractionCandidates");
    const { container } = render(
      <ScatterChart
        data={data}
        xKey="x"
        yDomain={[0, 10]}
        pointIdKey="id"
        series={[{ key: "y", id: "y", label: "Y" }]}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
      />,
    );
    const builtOnMount = spy.mock.calls.length;
    expect(builtOnMount).toBeGreaterThan(0);
    spy.mockClear();
    const surface = surfaceOf(container);
    const circles = [...container.querySelectorAll("circle")];
    for (const circle of circles) {
      moveTo(surface, Number(circle.getAttribute("cx")), Number(circle.getAttribute("cy")));
      expect(activeKey(container)).toBe(circle.getAttribute("data-kamod-chart-key"));
    }
    for (let step = 0; step < 20; step += 1) {
      moveTo(surface, 40 + step, 30 + step);
    }
    expect(spy).not.toHaveBeenCalled();
    expect(container.querySelector("[data-kamod-chart-tooltip]")).not.toBeNull();
  });

  it("keeps one frame of pointer samples and drops the rest", () => {
    const queued: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      queued.push(callback);
      return queued.length;
    });
    vi.stubGlobal("cancelAnimationFrame", (handle: number) => {
      queued[handle - 1] = () => {};
    });
    const data = [
      { id: "a", x: 1, y: 2 },
      { id: "b", x: 3, y: 9 },
    ];
    const { container } = render(
      <ScatterChart
        data={data}
        xKey="x"
        yDomain={[0, 10]}
        pointIdKey="id"
        series={[{ key: "y", id: "y", label: "Y" }]}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
      />,
    );
    const surface = surfaceOf(container);
    const [first, second] = [...container.querySelectorAll("circle")];
    if (!first || !second) {
      throw new Error("expected two circles");
    }
    moveTo(surface, Number(first.getAttribute("cx")), Number(first.getAttribute("cy")));
    moveTo(surface, Number(second.getAttribute("cx")), Number(second.getAttribute("cy")));
    expect(activeKey(container)).toBeNull();
    expect(queued.length).toBe(1);
    act(() => {
      queued[0]?.(0);
    });
    expect(activeKey(container)).toBe(second.getAttribute("data-kamod-chart-key"));
  });

  it("clears a stable id when that point disappears and another row takes its index", () => {
    const data = [
      { id: "a", x: 1, y: 2 },
      { id: "b", x: 2, y: 6 },
      { id: "c", x: 3, y: 9 },
    ];
    const { container, rerender } = render(
      <ScatterChart
        data={data}
        xKey="x"
        yDomain={[0, 10]}
        pointIdKey="id"
        series={[{ key: "y", id: "y", label: "Y" }]}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
      />,
    );
    const surface = surfaceOf(container);
    const target = [...container.querySelectorAll("circle")].find(
      (circle) => circle.getAttribute("data-kamod-chart-key") === "y::s:b",
    );
    if (!target) {
      throw new Error("expected point b");
    }
    moveTo(surface, Number(target.getAttribute("cx")), Number(target.getAttribute("cy")));
    expect(activeKey(container)).toBe("y::s:b");
    rerender(
      <ScatterChart
        data={[data[0]!, data[2]!]}
        xKey="x"
        yDomain={[0, 10]}
        pointIdKey="id"
        series={[{ key: "y", id: "y", label: "Y" }]}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
      />,
    );
    expect(activeKey(container)).toBeNull();
    expect(container.querySelector("[data-kamod-chart-tooltip]")).toBeNull();
  });

  it("rebuilds candidates when the viewport changes and not on the following moves", () => {
    const data = [
      { id: "a", x: 10, y: 4 },
      { id: "b", x: 90, y: 6 },
    ];
    const chart = (xDomain: readonly [number, number]) => (
      <ScatterChart
        data={data}
        xKey="x"
        xScale="linear"
        xDomain={xDomain}
        yDomain={[0, 10]}
        pointIdKey="id"
        series={[{ key: "y", id: "y", label: "Y" }]}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
      />
    );
    const spy = vi.spyOn(scatterInteraction, "buildScatterInteractionCandidates");
    const { container, rerender } = render(chart([0, 100]));
    const surface = surfaceOf(container);
    const before = [...container.querySelectorAll("circle")].find(
      (circle) => circle.getAttribute("data-kamod-chart-key") === "y::s:b",
    );
    if (!before) {
      throw new Error("expected point b");
    }
    const plotX = Number(before.getAttribute("cx"));
    const plotY = Number(before.getAttribute("cy"));
    moveTo(surface, plotX, plotY);
    expect(activeKey(container)).toBe("y::s:b");
    spy.mockClear();
    rerender(chart([0, 20]));
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockClear();
    moveTo(surface, plotX, plotY);
    moveTo(surface, plotX, plotY);
    expect(spy).not.toHaveBeenCalled();
    expect(activeKey(container)).toBe("y::s:a");
  });

  it("maps a high-DPI pointer through the viewBox scale", () => {
    const data = [
      { id: "a", x: 0, y: 0 },
      { id: "b", x: 50, y: 50 },
      { id: "c", x: 100, y: 100 },
    ];
    const { container } = render(
      <ScatterChart
        data={data}
        xKey="x"
        xScale="linear"
        xDomain={[0, 100]}
        yDomain={[0, 100]}
        pointIdKey="id"
        series={[{ key: "y", id: "y", label: "Y" }]}
        width={CHART_WIDTH}
        height={CHART_HEIGHT}
        tooltip
      />,
    );
    const surface = surfaceOf(container);
    const target = [...container.querySelectorAll("circle")].find(
      (circle) => circle.getAttribute("data-kamod-chart-key") === "y::s:b",
    );
    if (!target) {
      throw new Error("expected point b");
    }
    moveTo(surface, Number(target.getAttribute("cx")), Number(target.getAttribute("cy")), 2);
    expect(activeKey(container)).toBe("y::s:b");
  });

  it("matches the linear reference for 1000 seeded queries and reports selection cost", () => {
    const random = mulberry32(15);
    const count = 10_000;
    const data: Row[] = Array.from({ length: count }, (_, index) => ({
      id: `p${index}`,
      x: random() * 100,
      y: random() * 100,
      size: 4 + random() * 40,
      group: index % 17 === 0 ? "hidden" : "shown",
    }));
    data.push(
      { id: "overlap-a", x: 40, y: 40, size: 30, group: "shown" },
      { id: "overlap-b", x: 40, y: 40, size: 30, group: "shown" },
    );
    const startedBuild = performance.now();
    const candidates = buildScatterInteractionCandidates({
      data,
      series: [{ key: "y", id: "y" }],
      visibleSeries: [{ key: "y", id: "y" }],
      xKey: "x",
      xScale: "linear",
      xDomain: [0, 100],
      yDomain: [0, 100],
      plotWidth: plot.width,
      plotHeight: plot.height,
      sizeKey: "size",
      sizeDomain: [0, 50],
      categoryKey: "group",
      categories: [
        { value: "shown", id: "shown" },
        { value: "hidden", id: "hidden" },
      ],
      hiddenCategoryIds: ["hidden"],
      pointIdKey: "id",
      sortByRadius: true,
    });
    const buildMs = performance.now() - startedBuild;
    expect(candidates.length).toBeGreaterThan(1000);
    expect(candidates.some((candidate) => candidate.point.categoryId === "hidden")).toBe(false);

    const queries = Array.from({ length: 1000 }, () => ({
      x: random() * plot.width,
      y: random() * plot.height,
    }));
    const reference = queries.map((query) => referenceNearest(candidates, query.x, query.y));
    const searchSamples: number[] = [];
    for (const [index, query] of queries.entries()) {
      const started = performance.now();
      const hit = findNearestScatterCandidate(candidates, query.x, query.y);
      searchSamples.push(performance.now() - started);
      expect(hit?.index).toBe(reference[index]?.index);
      expect(hit?.seriesId).toBe(reference[index]?.seriesId);
      expect(hit?.zOrder).toBe(reference[index]?.zOrder);
    }

    const gridStarted = performance.now();
    const grid = buildHitGrid(candidates, 32);
    const gridBuildMs = performance.now() - gridStarted;
    const gridSamples: number[] = [];
    for (const [index, query] of queries.entries()) {
      const started = performance.now();
      const hit = queryHitGrid(grid, query.x, query.y);
      gridSamples.push(performance.now() - started);
      expect(hit?.index).toBe(reference[index]?.index);
      expect(hit?.seriesId).toBe(reference[index]?.seriesId);
      expect(hit?.zOrder).toBe(reference[index]?.zOrder);
    }

    const visible = measureVisibleUpdates();
    expect(percentile(searchSamples, 0.5)).toBeLessThan(percentile(visible, 0.5) ?? 0);
    expect(buildMs).toBeGreaterThan(0);
    expect(gridBuildMs).toBeGreaterThan(0);
    expect(visible).toHaveLength(40);
  }, 60_000);
});

const measureVisibleUpdates = () => {
  const random = mulberry32(16);
  const data = Array.from({ length: 1000 }, (_, index) => ({
    id: `v${index}`,
    x: random() * 100,
    y: random() * 100,
  }));
  const { container } = render(
    <ScatterChart
      data={data}
      xKey="x"
      xScale="linear"
      xDomain={[0, 100]}
      yDomain={[0, 100]}
      pointIdKey="id"
      series={[{ key: "y", id: "y", label: "Y" }]}
      width={CHART_WIDTH}
      height={CHART_HEIGHT}
      tooltip
    />,
  );
  const surface = surfaceOf(container);
  const samples: number[] = [];
  for (let step = 0; step < 40; step += 1) {
    const started = performance.now();
    moveTo(surface, random() * plot.width, random() * plot.height);
    if (container.querySelector("[data-kamod-chart-active], [data-kamod-chart-tooltip]")) {
      samples.push(performance.now() - started);
    }
  }
  expect(samples.length).toBe(40);
  return samples;
};

const referenceNearest = <TDatum,>(
  candidates: readonly ScatterInteractionCandidate<TDatum>[],
  plotX: number,
  plotY: number,
) => {
  let nearest: ScatterInteractionCandidate<TDatum> | null = null;
  let nearestEdge = Number.POSITIVE_INFINITY;
  let nearestCenter = Number.POSITIVE_INFINITY;
  let nearestZOrder = Number.NEGATIVE_INFINITY;

  for (const candidate of candidates) {
    const centerDistance = Math.hypot(candidate.plotX - plotX, candidate.plotY - plotY);
    const edgeDistance = Math.max(0, centerDistance - candidate.baseRadius);
    const better =
      nearest == null ||
      edgeDistance < nearestEdge ||
      (edgeDistance === nearestEdge && centerDistance < nearestCenter) ||
      (edgeDistance === nearestEdge &&
        centerDistance === nearestCenter &&
        candidate.zOrder > nearestZOrder);
    if (better) {
      nearest = candidate;
      nearestEdge = edgeDistance;
      nearestCenter = centerDistance;
      nearestZOrder = candidate.zOrder;
    }
  }

  return nearest;
};

type GridHit<TDatum> = {
  cells: Map<string, ScatterInteractionCandidate<TDatum>[]>;
  cellSize: number;
  maxRadius: number;
};

const buildHitGrid = <TDatum,>(
  candidates: readonly ScatterInteractionCandidate<TDatum>[],
  cellSize: number,
): GridHit<TDatum> => {
  const cells = new Map<string, ScatterInteractionCandidate<TDatum>[]>();
  let maxRadius = 0;
  for (const candidate of candidates) {
    maxRadius = Math.max(maxRadius, candidate.baseRadius);
    const key = `${Math.floor(candidate.plotX / cellSize)}:${Math.floor(candidate.plotY / cellSize)}`;
    const bucket = cells.get(key);
    if (bucket) {
      bucket.push(candidate);
    } else {
      cells.set(key, [candidate]);
    }
  }
  return { cells, cellSize, maxRadius };
};

const queryHitGrid = <TDatum,>(
  grid: GridHit<TDatum>,
  plotX: number,
  plotY: number,
): ScatterInteractionCandidate<TDatum> | null => {
  const originX = Math.floor(plotX / grid.cellSize);
  const originY = Math.floor(plotY / grid.cellSize);
  let nearest: ScatterInteractionCandidate<TDatum> | null = null;
  let nearestEdge = Number.POSITIVE_INFINITY;
  let nearestCenter = Number.POSITIVE_INFINITY;
  let nearestZOrder = Number.NEGATIVE_INFINITY;

  const consider = (candidate: ScatterInteractionCandidate<TDatum>) => {
    const centerDistance = Math.hypot(candidate.plotX - plotX, candidate.plotY - plotY);
    const edgeDistance = Math.max(0, centerDistance - candidate.baseRadius);
    const better =
      nearest == null ||
      edgeDistance < nearestEdge ||
      (edgeDistance === nearestEdge && centerDistance < nearestCenter) ||
      (edgeDistance === nearestEdge &&
        centerDistance === nearestCenter &&
        candidate.zOrder > nearestZOrder);
    if (!better) {
      return;
    }
    nearest = candidate;
    nearestEdge = edgeDistance;
    nearestCenter = centerDistance;
    nearestZOrder = candidate.zOrder;
  };

  for (let ring = 0; ring < 64; ring += 1) {
    for (let ix = originX - ring; ix <= originX + ring; ix += 1) {
      for (let iy = originY - ring; iy <= originY + ring; iy += 1) {
        if (ring > 0 && Math.max(Math.abs(ix - originX), Math.abs(iy - originY)) !== ring) {
          continue;
        }
        const bucket = grid.cells.get(`${ix}:${iy}`);
        if (bucket) {
          for (const candidate of bucket) {
            consider(candidate);
          }
        }
      }
    }

    const left = (originX - ring) * grid.cellSize;
    const right = (originX + ring + 1) * grid.cellSize;
    const top = (originY - ring) * grid.cellSize;
    const bottom = (originY + ring + 1) * grid.cellSize;
    const gap = Math.min(plotX - left, right - plotX, plotY - top, bottom - plotY);
    if (gap - grid.maxRadius >= nearestEdge) {
      break;
    }
  }

  return nearest;
};
