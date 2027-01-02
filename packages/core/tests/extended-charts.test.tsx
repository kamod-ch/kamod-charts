import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render } from "@testing-library/preact";
import { hydrate } from "preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { aggregateOhlc, toCandle } from "../src/charts/candlestick-model";
import { BoxPlotChart } from "../src/charts/box-plot-chart";
import { boxStats } from "../src/charts/box-stats";
import { CalendarHeatmap } from "../src/charts/calendar-heatmap-chart";
import { calendarDays, localDateKey } from "../src/charts/calendar-model";
import { CandlestickChart } from "../src/charts/candlestick-chart";
import { layoutSankey } from "../src/charts/sankey-layout";
import { SankeyChart } from "../src/charts/sankey-chart";
import { SunburstChart } from "../src/charts/sunburst-chart";
import { TreemapChart } from "../src/charts/treemap-chart";
import { layoutTreemap } from "../src/charts/treemap-layout";
import { WaterfallChart } from "../src/charts/waterfall-chart";
import { buildHierarchy, type HierarchyInput } from "../src/data/hierarchy";
import { planSeriesGeometry } from "../src/charts/series-geometry";
import { serializeChartDataCsv } from "../src/export/csv";

const folderTree: HierarchyInput[] = [
  {
    id: "disk",
    label: "Disk",
    children: [
      { id: "logs", label: "Logs", value: 6 },
      { id: "cache", label: "Cache", value: 3 },
      { id: "tmp", label: "Temp", value: 1 },
    ],
  },
];

describe("treemap and sunburst hierarchy", () => {
  it("keeps a 6:3:1 area ratio inside the parent and matches sunburst totals", () => {
    const model = buildHierarchy(folderTree);
    const tiles = layoutTreemap(model.roots, { x: 0, y: 0, width: 100, height: 10 });
    expect(tiles.map((tile) => tile.value)).toEqual([6, 3, 1]);
    expect(tiles.map((tile) => tile.width * tile.height)).toEqual([600, 300, 100]);
    tiles.forEach((tile) => {
      expect(tile.x).toBeGreaterThanOrEqual(0);
      expect(tile.x + tile.width).toBeLessThanOrEqual(100.0001);
    });
    const { container } = render(
      <SunburstChart
        nodes={[
          {
            id: "root",
            label: "Root",
            children: [
              { id: "small", label: "Small", value: 1 },
              { id: "large", label: "Large", value: 3 },
            ],
          },
        ]}
        width={240}
        height={240}
      />,
    );
    const sweeps = [...container.querySelectorAll("[data-kamod-sunburst-arc]")].map((node) =>
      Number(node.getAttribute("data-sweep")),
    );
    expect(sweeps[0]).toBeCloseTo(90);
    expect(sweeps[1]).toBeCloseTo(270);
    expect(sweeps.reduce((sum, value) => sum + value, 0)).toBeCloseTo(360);
    expect(container.querySelector("[data-kamod-sunburst-label]")?.textContent).toContain("Small");
    expect(container.querySelector("[data-kamod-sunburst-center-label]")?.textContent).toBe("Root");
    expect(container.querySelector("[data-kamod-sunburst-status]")?.textContent).toContain("Small");
    expect(container.querySelector("[data-kamod-sunburst-arc]")?.getAttribute("data-active")).toBe(
      "false",
    );
    expect(model.roots[0]?.aggregated).toBe(10);
  });

  it("reports empty, duplicate, negative, and cyclic trees without mutating input", () => {
    const before = JSON.stringify(folderTree);
    buildHierarchy(folderTree);
    expect(JSON.stringify(folderTree)).toBe(before);
    const { container: empty } = render(<TreemapChart nodes={[]} />);
    expect(empty.querySelector("[data-kamod-treemap-tile]")).toBeNull();
    const sameName = buildHierarchy([
      { id: "a", label: "Shared", value: 2 },
      { id: "b", label: "Shared", value: 2 },
    ]);
    expect(sameName.roots).toHaveLength(2);
    expect(buildHierarchy([{ id: "n", label: "N", value: -4 }]).issues[0]?.code).toBe("negative");
    const cycle = { id: "loop", label: "Loop", children: [] as HierarchyInput[] };
    cycle.children = [cycle];
    expect(buildHierarchy([cycle]).issues.some((issue) => issue.code === "cycle")).toBe(true);
    const deep = buildHierarchy([
      {
        id: "root",
        label: "Root",
        value: 99,
        children: [
          { id: "mid", label: "Mid", children: [{ id: "leaf", label: "Leaf", value: 4 }] },
        ],
      },
    ]);
    expect(deep.roots[0]?.aggregated).toBe(4);
    const worthless = layoutTreemap(
      buildHierarchy([
        { id: "empty", label: "Empty", children: [{ id: "z", label: "Z", value: 0 }] },
      ]).roots,
      { x: 0, y: 0, width: 50, height: 50 },
    );
    expect(worthless.every((tile) => tile.width === 0 || tile.value === 0)).toBe(true);
  });

  it("resizes and drills without throwing on a tiny sunburst", () => {
    const { container, rerender } = render(
      <TreemapChart nodes={folderTree} width={100} height={40} />,
    );
    const first = container.querySelector("[data-width]")?.getAttribute("data-width");
    rerender(<TreemapChart nodes={folderTree} width={200} height={40} />);
    expect(container.querySelector("[data-width]")?.getAttribute("data-width")).not.toBe(first);
    fireEvent.click(container.querySelector("[data-id='logs'] rect")!);
    expect(container.querySelector("[data-id='logs']")).toBeTruthy();
    expect(container.querySelector("[data-kamod-treemap-status]")?.textContent).toContain("Logs");
    expect(container.querySelector("[data-kamod-treemap-label]")?.textContent).toContain("Logs");
    const { container: tiny } = render(<SunburstChart nodes={folderTree} width={20} height={20} />);
    expect(tiny.querySelector("[data-kamod-sunburst]")).toBeTruthy();
    const html = renderToString(<TreemapChart nodes={folderTree} width={80} height={40} />);
    const host = document.createElement("div");
    host.innerHTML = html;
    hydrate(<TreemapChart nodes={folderTree} width={80} height={40} />, host);
    expect(host.querySelectorAll("[data-kamod-treemap-tile]")).toHaveLength(3);
  });
});

describe("waterfall", () => {
  const steps = [
    { id: "start", label: "Start", kind: "start" as const, value: 100 },
    { id: "up", label: "Gain", kind: "delta" as const, value: 30 },
    { id: "down", label: "Loss", kind: "delta" as const, value: -50 },
    { id: "mid", label: "Subtotal", kind: "subtotal" as const },
    { id: "again", label: "Rebound", kind: "delta" as const, value: 20 },
    { id: "end", label: "End", kind: "end" as const },
  ];

  it("shows subtotal 80 and end 100 without adding the sums twice", () => {
    const { container } = render(<WaterfallChart steps={steps} width={420} height={180} />);
    expect(container.querySelector("[data-id='mid']")?.getAttribute("data-running")).toBe("80");
    expect(container.querySelector("[data-id='end']")?.getAttribute("data-running")).toBe("100");
    expect(container.querySelector("[data-id='down'] text")?.textContent).toContain("−50");
    expect(container.querySelector("[data-kamod-waterfall-label]")?.textContent).toBe("Start");
    expect(
      container.querySelector("[data-kamod-chart-data-table]")?.getAttribute("style"),
    ).toContain("clip-path");
  });

  it("marks gaps, zero changes, invalid order, negatives, and resize", () => {
    const { container, rerender } = render(
      <WaterfallChart
        steps={[
          { id: "bad", label: "Too soon", kind: "delta", value: 5 },
          { id: "open", label: "Open", kind: "start", value: 10 },
          { id: "gap", label: "Gap", kind: "delta", value: null },
          { id: "flat", label: "Flat change for a long monthly close", kind: "delta", value: 0 },
          { id: "drop", label: "Drop", kind: "delta", value: -30 },
        ]}
        width={300}
        height={160}
      />,
    );
    expect(container.querySelector("[data-id='bad']")?.getAttribute("data-invalid")).toBe("true");
    expect(container.querySelector("[data-id='gap']")?.getAttribute("data-gap")).toBe("true");
    expect(container.querySelector("[data-id='flat']")?.getAttribute("data-zero-change")).toBe(
      "true",
    );
    expect(container.querySelector("[data-id='drop']")?.getAttribute("data-running")).toBe("-20");
    expect(container.textContent).toContain("Flat change for a long monthly close");
    const width = container.querySelector("[data-bar-width]")?.getAttribute("data-bar-width");
    rerender(
      <WaterfallChart
        steps={[
          { id: "bad", label: "Too soon", kind: "delta", value: 5 },
          { id: "open", label: "Open", kind: "start", value: 10 },
          { id: "gap", label: "Gap", kind: "delta", value: null },
          { id: "flat", label: "Flat change for a long monthly close", kind: "delta", value: 0 },
          { id: "drop", label: "Drop", kind: "delta", value: -30 },
        ]}
        width={600}
        height={160}
      />,
    );
    expect(container.querySelector("[data-bar-width]")?.getAttribute("data-bar-width")).not.toBe(
      width,
    );
  });

  it("follows the host width when responsive", () => {
    const { container } = render(
      <WaterfallChart steps={steps} height={180} initialWidth={320} responsive />,
    );
    expect(container.querySelector("[data-kamod-waterfall]")?.getAttribute("data-responsive")).toBe(
      "true",
    );
    expect(container.querySelector("[data-kamod-chart-surface]")?.getAttribute("width")).toBe(
      "320",
    );
  });
});

describe("candlestick", () => {
  it("aggregates two candles to open 10, high 15, low 8, close 11", () => {
    const aggregated = aggregateOhlc([
      toCandle({ time: 0, open: 10, high: 14, low: 9, close: 12 }),
      toCandle({ time: 1, open: 12, high: 15, low: 8, close: 11 }),
    ]);
    expect(aggregated).toEqual({ time: 0, open: 10, high: 15, low: 8, close: 11 });
  });

  it("draws a doji, skips an invalid candle, keeps duplicates, and leaves a market gap empty", () => {
    const candles = [
      { time: 0, open: 10, high: 10, low: 10, close: 10 },
      { time: 1, open: 8, high: 9, low: 12, close: 8 },
      { time: 5, open: 11, high: 12, low: 10, close: 11 },
      { time: 5, open: 11, high: 13, low: 9, close: 12 },
    ];
    const { container } = render(<CandlestickChart candles={candles} width={240} height={120} />);
    expect(container.querySelector("[data-doji='true']")).toBeTruthy();
    expect(container.querySelector("[data-invalid='true']")).toBeTruthy();
    expect(container.querySelectorAll("[data-duplicate='true']")).toHaveLength(2);
    expect(container.querySelectorAll("[data-kamod-candlestick-candle]")).toHaveLength(4);
    expect(container.querySelector("[data-kamod-candlestick-tip]")?.textContent).toContain(
      "open 10",
    );
    expect(container.querySelector("[data-kamod-chart-data-table]")).toBeTruthy();
  });
});

describe("sankey", () => {
  const nodes = [
    { id: "A", label: "A" },
    { id: "B", label: "B" },
    { id: "C", label: "C" },
    { id: "D", label: "D" },
    { id: "Q", label: "Isolated" },
    { id: "Z", label: "Zero" },
  ];
  const links = [
    { id: "ab", source: "A", target: "B", value: 6 },
    { id: "ac", source: "A", target: "C", value: 4 },
    { id: "bd", source: "B", target: "D", value: 6 },
    { id: "cd", source: "C", target: "D", value: 4 },
    { id: "zero", source: "A", target: "Z", value: 0 },
    { id: "parallel", source: "A", target: "B", value: 1 },
  ];

  it("gives D an inflow of 10 and reports cycles without mutating inputs", () => {
    const frozenNodes = Object.freeze(nodes.map((node) => Object.freeze({ ...node })));
    const layout = layoutSankey(frozenNodes, links, 80, 120);
    expect(layout.nodes.find((node) => node.id === "D")?.inflow).toBe(10);
    expect(layout.nodes.find((node) => node.id === "Q")?.inflow).toBe(0);
    expect(layout.nodes.find((node) => node.id === "Q")?.outflow).toBe(0);
    expect(layout.links.filter((link) => link.source === "A" && link.target === "B")).toHaveLength(
      2,
    );
    expect(layout.links.find((link) => link.id === "zero")?.width).toBe(0);
    const cycle = layoutSankey(
      [
        { id: "A", label: "A" },
        { id: "B", label: "B" },
      ],
      [
        { id: "ab", source: "A", target: "B", value: 1 },
        { id: "ba", source: "B", target: "A", value: 1 },
      ],
      100,
      80,
    );
    expect(cycle.errors.join(" ")).toContain("Cycle");
    expect(cycle.links).toHaveLength(0);
    const { container } = render(
      <SankeyChart nodes={nodes} links={links} width={80} height={100} />,
    );
    expect(container.querySelector("[data-id='D']")?.getAttribute("data-inflow")).toBe("10");
    expect(layout.nodes.every((node) => node.labelY > 0 && node.labelY < 120)).toBe(true);
    expect(layout.nodes.find((node) => node.id === "A")?.labelAnchor).toBe("end");
    expect(layout.nodes.find((node) => node.id === "B")?.labelAnchor).toBe("start");
    expect(layout.nodes.find((node) => node.id === "D")?.labelAnchor).toBe("start");
    expect(layout.links.find((link) => link.id === "ab")?.path.endsWith("Z")).toBe(true);
    expect(
      container.querySelector("[data-kamod-chart-data-table]")?.getAttribute("style"),
    ).toContain("clip-path");
  });

  it("follows the host width when responsive", () => {
    const { container } = render(
      <SankeyChart nodes={nodes} links={links} height={160} initialWidth={320} responsive />,
    );
    expect(container.querySelector("[data-kamod-sankey]")?.getAttribute("data-responsive")).toBe(
      "true",
    );
    expect(container.querySelector("[data-kamod-chart-surface]")?.getAttribute("width")).toBe(
      "320",
    );
  });
});

describe("box plot", () => {
  it("computes quartiles, whiskers, and the outlier 100", () => {
    const stats = boxStats([1, 2, 3, 4, 100]);
    expect(stats).toMatchObject({
      q1: 2,
      median: 3,
      q3: 4,
      whiskerLow: 1,
      whiskerHigh: 4,
      outliers: [100],
    });
    expect(boxStats([1, 2, 3, 4])?.median).toBe(2.5);
    expect(boxStats([7])?.whiskerLow).toBe(7);
    expect(boxStats([5, 5, 5])?.outliers).toEqual([]);
    expect(boxStats([-4, -1, 2])?.q1).toBeLessThan(0);
    expect(boxStats([Number.NaN])).toBeNull();
    const { container } = render(
      <BoxPlotChart
        boxes={[{ id: "api", label: "API latency", source: "raw", values: [1, 2, 3, 4, 100] }]}
      />,
    );
    expect(container.querySelector("[data-outliers]")?.getAttribute("data-outliers")).toBe("100");
    expect(container.querySelector("[data-kamod-box-label]")?.textContent).toBe("API latency");
    expect(container.querySelector("[data-kamod-box-tick]")).toBeTruthy();
    expect(container.querySelector("[data-kamod-box-status]")?.textContent).toContain("median 3");
    expect(container.querySelector("[data-kamod-box]")?.getAttribute("data-active")).toBe("false");
    expect(
      render(
        <BoxPlotChart
          boxes={[
            {
              id: "bad",
              label: "Bad",
              source: "prepared",
              stats: { q1: 4, median: 1, q3: 3, whiskerLow: 0, whiskerHigh: 5 },
            },
          ]}
        />,
      ).container.querySelector("[data-invalid='true']"),
    ).toBeTruthy();
  });
});

describe("calendar heatmap", () => {
  it("counts leap and common years and keeps both Vienna transition days once", () => {
    const leap = calendarDays({ year: 2024, timeZone: "Europe/Vienna" });
    const common = calendarDays({ year: 2023, timeZone: "Europe/Vienna" });
    expect(leap).toHaveLength(366);
    expect(leap.some((day) => day.key === "2024-02-29")).toBe(true);
    expect(common).toHaveLength(365);
    expect(leap.filter((day) => day.key === "2024-03-31")).toHaveLength(1);
    expect(leap.filter((day) => day.key === "2024-10-27")).toHaveLength(1);
    expect(localDateKey(new Date("2024-01-01T00:30:00Z"), "America/Los_Angeles")).toBe(
      "2023-12-31",
    );
    expect(localDateKey(new Date("2024-01-01T00:30:00Z"), "UTC")).toBe("2024-01-01");
    expect(leap[0]?.column).toBe(0);
    expect(calendarDays({ year: 2024, timeZone: "UTC", weekStartsOn: "sunday" })[0]?.column).toBe(
      1,
    );
    expect(calendarDays({ year: 2020, timeZone: "UTC" }).some((day) => day.isoWeek === 53)).toBe(
      true,
    );
    const html = renderToString(
      <CalendarHeatmap
        year={2024}
        timeZone="Europe/Vienna"
        events={[
          { at: "2024-02-29T12:00:00Z", value: 2 },
          { at: "2024-02-29T18:00:00Z", value: 1 },
          { at: "2024-03-01T12:00:00Z", value: 0 },
        ]}
      />,
    );
    expect(html).toContain('data-key="2024-02-29"');
    expect(html).toContain('data-value="3"');
    expect(html).toContain('data-key="2024-03-01"');
    expect(html).toContain('data-value="0"');
    expect(html).toContain('data-missing="true"');
    const host = document.createElement("div");
    host.innerHTML = html;
    hydrate(
      <CalendarHeatmap
        year={2024}
        timeZone="Europe/Vienna"
        events={[
          { at: "2024-02-29T12:00:00Z", value: 2 },
          { at: "2024-02-29T18:00:00Z", value: 1 },
          { at: "2024-03-01T12:00:00Z", value: 0 },
        ]}
      />,
      host,
    );
    expect(host.querySelectorAll("[data-kamod-calendar-day]")).toHaveLength(366);
    expect(host.querySelector("[data-kamod-calendar-month]")?.textContent).toBe("Jan");
    expect(host.querySelector("[data-kamod-calendar-status]")?.textContent).toContain(
      "January 2024",
    );
    expect(host.querySelector("[data-kamod-calendar-legend]")?.textContent).toContain("Missing");
    expect(host.querySelector("[data-key='2024-02-29']")?.getAttribute("fill")).not.toBe(
      "var(--chart-grid)",
    );
    expect(host.querySelector("[data-key='2024-01-01']")?.getAttribute("data-active")).toBe(
      "false",
    );
    fireEvent.keyDown(host.querySelector("[data-kamod-chart-surface]")!, { key: "ArrowRight" });
    expect(host.querySelector("[data-kamod-calendar-status]")?.textContent).toContain(
      "2 January 2024",
    );
    expect(host.querySelector("[data-key='2024-01-02']")?.getAttribute("data-active")).toBe("true");
  });
});

describe("export boundaries", () => {
  it("keeps csv rows when geometry is reduced and isolates png from the static export entry", () => {
    const data = Array.from({ length: 500 }, (_, index) => ({ x: index, y: index }));
    const plan = planSeriesGeometry({
      data,
      readX: (row) => row.x,
      readY: (row) => row.y,
      plotWidth: 40,
      maxPoints: 20,
    });
    const csv = serializeChartDataCsv({
      data,
      columns: [{ key: "y", header: "Y", value: (row) => row.y }],
    });
    expect(plan.geometryCount).toBeLessThan(500);
    expect(csv.trim().split("\n")).toHaveLength(501);
    const root = resolve(process.cwd(), "src/export");
    expect(readFileSync(resolve(root, "index.ts"), "utf8")).not.toContain("./png");
    expect(readFileSync(resolve(process.cwd(), "src/charts/line-chart.tsx"), "utf8")).not.toMatch(
      /sankey|treemap|sunburst|candlestick|waterfall|box-plot|calendar-heatmap/,
    );
  });
});
