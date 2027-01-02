import { fireEvent, render } from "./testing-library";
import { describe, expect, it } from "vitest";
import { ComposedChart, composedAxisError } from "../src";

const percentFormat = {
  locale: "de-DE",
  number: { style: "percent" as const, minimumFractionDigits: 1, maximumFractionDigits: 1 },
};

const percentText = (locale: string) =>
  new Intl.NumberFormat(locale, percentFormat.number).format(0.045);

type Row = { month: string; calls: number | null; applications: number | null; target: number };

const rows: Row[] = [
  { month: "Jan", calls: 10, applications: 4, target: 8 },
  { month: "Feb", calls: 6, applications: null, target: 8 },
  { month: "Mar", calls: -2, applications: 3, target: 8 },
];

const series = [
  {
    type: "area" as const,
    key: "applications" as const,
    id: "applications",
    label: "Applications",
  },
  { type: "bar" as const, key: "calls" as const, id: "calls", label: "Calls" },
  {
    type: "line" as const,
    key: (row: Row) => row.target,
    id: "target",
    label: "Target",
  },
];

const chart = (extra?: Partial<Parameters<typeof ComposedChart<Row>>[0]>) => (
  <ComposedChart
    data={rows}
    xKey="month"
    series={series}
    width={640}
    height={320}
    showLegend
    tooltip
    title="Recruiting"
    yDomain={[0, 100]}
    referenceLines={[{ y: 0, label: "Baseline" }]}
    {...extra}
  />
);

const mockSurface = (surface: Element, width = 640, height = 320) => {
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

describe("ComposedChart", () => {
  it("draws area, then bars, then lines, and shares one y domain", () => {
    const { container } = render(chart());
    const layers = [...container.querySelectorAll("[data-kamod-chart-composed-layer]")].map(
      (node) => node.getAttribute("data-kamod-chart-composed-layer"),
    );
    expect(layers).toEqual(["areas", "bars", "lines", "references", "focus"]);
    expect(container.querySelector("[data-kamod-chart-area-series]")).not.toBeNull();
    expect(container.querySelector("[data-kamod-chart-bars]")).not.toBeNull();
    expect(container.querySelector('[data-kamod-chart-series-id="target"]')).not.toBeNull();
    const tick = [
      ...container.querySelectorAll("[data-kamod-chart-y-axis] [data-kamod-chart-tick]"),
    ].find((node) => node.textContent?.trim() === "0");
    const line = container.querySelector("[data-kamod-chart-reference-line] line");
    const transform = tick?.getAttribute("transform") ?? "";
    const tickY = Number(transform.match(/translate\(0 ([^)]+)\)/)?.[1]);
    expect(Number(line?.getAttribute("y1"))).toBeCloseTo(tickY, 5);
  });

  it("places the line on the shared band center", () => {
    const { container } = render(chart());
    const circle = container.querySelector('[data-kamod-chart-series-id="target"] circle');
    const bar = container.querySelector("[data-kamod-chart-bar]");
    const path = bar?.getAttribute("d") ?? "";
    const start = Number(path.match(/M([-\d.]+),/)?.[1]);
    const end = Number(path.match(/H([-\d.]+)/)?.[1]);
    expect(Number(circle?.getAttribute("cx"))).toBeCloseTo((start + end) / 2, 4);
  });

  it("keeps keyboard, pointer, and the table on the same row", () => {
    const { container } = render(chart());
    const surface = container.querySelector("[data-kamod-chart-surface]");
    if (!surface) {
      throw new Error("expected surface");
    }
    fireEvent.keyDown(surface, { key: "Home" });
    expect(container.querySelector("[data-kamod-chart-tooltip]")?.textContent).toContain("Calls");
    expect(container.querySelector("[data-kamod-chart-tooltip]")?.textContent).toContain("10");
    expect(
      container.querySelector("[data-kamod-chart-table-row][data-kamod-chart-active='true']")
        ?.textContent,
    ).toContain("Jan");

    mockSurface(surface);
    const later = container.querySelectorAll("[data-kamod-chart-series-id='target'] circle")[2];
    fireEvent.pointerMove(surface, {
      clientX: Number(later?.getAttribute("cx")) + 48,
      clientY: Number(later?.getAttribute("cy")) + 16,
    });
    const activeRow = container.querySelector(
      "[data-kamod-chart-table-row][data-kamod-chart-active='true']",
    );
    expect(activeRow?.textContent).toContain("Mar");
    expect(container.querySelector("[data-kamod-chart-tooltip]")?.textContent).toContain("Mar");
  });

  it("keeps two charts and an empty chart independent", () => {
    const { container } = render(
      <div>
        {chart()}
        <ComposedChart
          data={rows}
          xKey="month"
          series={[{ type: "line", key: "target", id: "other", label: "Other" }]}
          width={480}
          height={240}
          title="Second"
          tooltip
        />
        <ComposedChart<Row>
          data={[]}
          xKey="month"
          series={series}
          width={640}
          height={320}
          title="Empty"
        />
      </div>,
    );
    const surfaces = container.querySelectorAll("[data-kamod-chart-surface]");
    expect(surfaces).toHaveLength(3);
    fireEvent.keyDown(surfaces[0]!, { key: "Home" });
    expect(surfaces[1]?.querySelector("[data-kamod-chart-active]")).toBeNull();
    expect(container.textContent).toContain("Keine Daten verfügbar");
  });

  it("resizes from the width prop and hides a legend series", () => {
    const { container, rerender } = render(chart({ width: 640 }));
    expect(container.querySelector("[data-kamod-chart-surface]")?.getAttribute("width")).toBe(
      "640",
    );
    rerender(chart({ width: 800 }));
    expect(container.querySelector("[data-kamod-chart-surface]")?.getAttribute("width")).toBe(
      "800",
    );
    const calls = [...container.querySelectorAll("[data-kamod-chart-legend-item]")].find((button) =>
      button.textContent?.includes("Calls"),
    );
    if (!calls) {
      throw new Error("expected calls legend");
    }
    fireEvent.click(calls);
    expect(container.querySelector("[data-kamod-chart-bars] [data-kamod-chart-bar]")).toBeNull();
    expect(container.querySelector('[data-kamod-chart-series-id="target"]')).not.toBeNull();
  });

  it("rejects a continuous bar without barSize and draws one when barSize is set", () => {
    expect(composedAxisError("linear", [{ type: "bar", key: "calls", id: "calls" }])).toMatch(
      /barSize/,
    );
    expect(() =>
      render(
        <ComposedChart
          data={rows}
          xKey="month"
          xScale="linear"
          series={[{ type: "bar", key: "calls", id: "calls", label: "Calls" }]}
          width={640}
          height={320}
        />,
      ),
    ).toThrow(/barSize/);

    const { container } = render(
      <ComposedChart
        data={[
          { x: 1, calls: 4 },
          { x: 3, calls: -2 },
        ]}
        xKey="x"
        xScale="linear"
        xDomain={[0, 4]}
        series={[{ type: "bar", key: "calls", id: "calls", label: "Calls", barSize: 12 }]}
        width={640}
        height={320}
        yDomain={[-4, 8]}
      />,
    );
    expect(container.querySelectorAll("[data-kamod-chart-bar]")).toHaveLength(2);
  });

  it("infers one domain that includes the bar baseline and negative values", () => {
    const { container } = render(
      <ComposedChart data={rows} xKey="month" series={series} width={640} height={320} />,
    );
    const boxes = [...container.querySelectorAll("[data-kamod-chart-bar]")].map((node) => {
      const match = node.getAttribute("d")?.match(/M[-\d.]+,([-\d.]+)H[-\d.]+V([-\d.]+)/);
      return { top: Number(match?.[1]), bottom: Number(match?.[2]) };
    });
    const positive = boxes[0];
    const negative = boxes[2];
    expect(negative?.top).toBeCloseTo(positive?.bottom ?? Number.NaN, 4);
    expect(negative?.bottom ?? 0).toBeGreaterThan(positive?.bottom ?? 0);
  });

  it("leaves a gap for a null line value", () => {
    const { container } = render(
      <ComposedChart
        data={rows}
        xKey="month"
        xScale="band"
        series={[
          {
            type: "line",
            key: "applications",
            id: "applications",
            label: "Applications",
            connectNulls: false,
          },
        ]}
        width={640}
        height={320}
      />,
    );
    const path = container.querySelector("[data-kamod-chart-line-series] path");
    expect(path?.getAttribute("d")?.match(/M/g)?.length).toBeGreaterThan(1);
    const cells = [...container.querySelectorAll("[data-kamod-chart-table-row]")].map(
      (row) => row.textContent,
    );
    expect(cells[1]).toContain("Feb");
    expect(cells[1]?.includes("null")).toBe(false);
  });

  it("formats each y axis and keeps the count axis when the rate is hidden", () => {
    const rate = percentText("de-DE");
    const views = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(1800);
    const data = [
      { month: "Jan", views: 1800, conversion: 0.045 },
      { month: "Feb", views: 900, conversion: null },
    ];
    const { container } = render(
      <ComposedChart
        data={data}
        xKey="month"
        width={640}
        height={320}
        showLegend
        showGrid
        tooltip
        yAxes={[
          { id: "count", label: "Views" },
          {
            id: "rate",
            orientation: "right",
            domain: [0, 0.045],
            ticks: [0, 0.045],
            format: percentFormat,
          },
        ]}
        series={[
          {
            type: "bar",
            key: "views",
            id: "views",
            label: "Views",
            yAxisId: "count",
            valueLabels: true,
          },
          { type: "line", key: "conversion", id: "rate", label: "Rate", yAxisId: "rate" },
        ]}
        referenceLines={[{ y: 0.045, yAxisId: "rate", label: "Rate" }]}
      />,
    );
    const tickText = (orientation: "left" | "right", value: string) =>
      [
        ...container.querySelectorAll(
          `[data-kamod-chart-y-axis-orientation="${orientation}"] [data-kamod-chart-tick]`,
        ),
      ]
        .find((node) => node.getAttribute("data-kamod-chart-tick-value") === value)
        ?.textContent?.trim();
    expect(tickText("right", "0.045")).toBe(rate);
    expect(container.querySelector("[data-kamod-chart-value-label]")?.textContent).toContain(views);
    const referenceY = Number(
      container.querySelector("[data-kamod-chart-reference-line] line")?.getAttribute("y1"),
    );
    const rateTick = [
      ...container.querySelectorAll(
        '[data-kamod-chart-y-axis-orientation="right"] [data-kamod-chart-tick]',
      ),
    ].find((node) => node.getAttribute("data-kamod-chart-tick-value") === "0.045");
    const rateTickY = Number(
      rateTick?.getAttribute("transform")?.match(/translate\(0 ([^)]+)\)/)?.[1],
    );
    expect(referenceY).toBeCloseTo(rateTickY, 4);

    const surface = container.querySelector("[data-kamod-chart-surface]");
    if (!surface) {
      throw new Error("expected surface");
    }
    fireEvent.keyDown(surface, { key: "Home" });
    const tooltip = container.querySelector("[data-kamod-chart-tooltip]")?.textContent ?? "";
    expect(tooltip).toContain(views);
    expect(tooltip).toContain(rate);
    expect(container.querySelector("[data-kamod-chart-live-region]")?.textContent).toContain(rate);
    const activeRow = container.querySelector(
      "[data-kamod-chart-table-row][data-kamod-chart-active='true']",
    );
    expect(activeRow?.textContent).toContain(rate);
    expect(activeRow?.querySelector("[data-kamod-chart-raw='0.045']")).not.toBeNull();

    fireEvent.keyDown(surface, { key: "ArrowRight" });
    const february = container.querySelector(
      "[data-kamod-chart-table-row][data-kamod-chart-active='true']",
    );
    expect(february?.textContent).toContain("Feb");
    expect(february?.querySelector("[data-kamod-chart-raw='0.045']")).toBeNull();
    expect(container.querySelector("[data-kamod-chart-tooltip]")?.textContent).toContain("–");

    const countTicks = [
      ...container.querySelectorAll(
        '[data-kamod-chart-y-axis-orientation="left"] [data-kamod-chart-tick]',
      ),
    ].map((node) => node.textContent);
    const rateLegend = [...container.querySelectorAll("[data-kamod-chart-legend-item]")].find(
      (button) => button.textContent?.includes("Rate"),
    );
    if (!rateLegend) {
      throw new Error("expected rate legend");
    }
    fireEvent.click(rateLegend);
    const countTicksAfter = [
      ...container.querySelectorAll(
        '[data-kamod-chart-y-axis-orientation="left"] [data-kamod-chart-tick]',
      ),
    ].map((node) => node.textContent);
    expect(countTicksAfter).toEqual(countTicks);

    const english = render(
      <ComposedChart
        data={data}
        xKey="month"
        width={640}
        height={320}
        tooltip
        yAxes={[
          { id: "count" },
          {
            id: "rate",
            orientation: "right",
            domain: [0, 0.045],
            ticks: [0, 0.045],
            format: { ...percentFormat, locale: "en-US" },
          },
        ]}
        series={[
          { type: "bar", key: "views", id: "views", label: "Views", yAxisId: "count" },
          { type: "line", key: "conversion", id: "rate", label: "Rate", yAxisId: "rate" },
        ]}
      />,
    );
    fireEvent.keyDown(english.container.querySelector("[data-kamod-chart-surface]")!, {
      key: "Home",
    });
    expect(english.container.querySelector("[data-kamod-chart-tooltip]")?.textContent).toContain(
      percentText("en-US"),
    );
    expect(
      english.container.querySelector("[data-kamod-chart-tick-value='0.045']")?.textContent,
    ).toContain(percentText("en-US"));
  });

  it("places the same number on two scales at different heights", () => {
    const { container } = render(
      <ComposedChart
        data={[{ month: "Jan", left: 10, right: 10 }]}
        xKey="month"
        xScale="band"
        width={640}
        height={320}
        yAxes={[
          { id: "left", domain: [0, 100] },
          { id: "right", orientation: "right", domain: [0, 10] },
        ]}
        series={[
          { type: "line", key: "left", id: "left", label: "Left", yAxisId: "left" },
          { type: "line", key: "right", id: "right", label: "Right", yAxisId: "right" },
        ]}
      />,
    );
    const cy = (id: string) =>
      Number(
        container.querySelector(`[data-kamod-chart-series-id="${id}"] circle`)?.getAttribute("cy"),
      );
    expect(cy("right")).toBeLessThan(cy("left"));
  });

  it("grows the margin for a long currency label and truncates it when the chart is narrow", () => {
    const currency = {
      locale: "de-CH",
      number: { style: "currency" as const, currency: "CHF", maximumFractionDigits: 0 },
    };
    const label = new Intl.NumberFormat("de-CH", currency.number).format(1800);
    const wide = render(
      <ComposedChart
        data={[{ month: "Jan", amount: 1800 }]}
        xKey="month"
        width={720}
        height={320}
        yAxes={[{ id: "money", format: currency, ticks: [0, 1800], domain: [0, 1800] }]}
        series={[{ type: "bar", key: "amount", id: "amount", label: "Amount", yAxisId: "money" }]}
      />,
    );
    const widePlot =
      wide.container.querySelector("[data-kamod-chart-plot]")?.getAttribute("transform") ?? "";
    const wideLeft = Number(widePlot.match(/translate\(([^ ]+)/)?.[1]);
    expect(wideLeft).toBeGreaterThan(48);
    expect(wide.container.textContent).toContain(
      label.replace(/\u00a0/g, " ").slice(0, 3) === "CHF" ? "CHF" : label,
    );

    const narrow = render(
      <ComposedChart
        data={[{ month: "Jan", amount: 1800 }]}
        xKey="month"
        width={120}
        height={320}
        yAxes={[{ id: "money", format: currency, ticks: [0, 1800], domain: [0, 1800] }]}
        series={[{ type: "bar", key: "amount", id: "amount", label: "Amount", yAxisId: "money" }]}
      />,
    );
    const title = [...narrow.container.querySelectorAll("[data-kamod-chart-y-axis] title")].find(
      (node) => node.textContent?.includes("1"),
    );
    const display = title?.parentElement?.childNodes[0]?.textContent ?? "";
    expect(title?.textContent).toContain("CHF");
    expect(display.length).toBeGreaterThan(0);
    expect(display.length).toBeLessThan(title?.textContent?.length ?? 0);
  });

  it("rejects duplicate, unknown, conflicting, and missing y axes", () => {
    const data = [{ month: "Jan", views: 1 }];
    expect(() =>
      render(
        <ComposedChart
          data={data}
          xKey="month"
          yAxes={[{ id: "count" }, { id: "count", orientation: "right" }]}
          series={[{ type: "line", key: "views", yAxisId: "count" }]}
          width={320}
          height={200}
        />,
      ),
    ).toThrow(/unique/);
    expect(() =>
      render(
        <ComposedChart
          data={data}
          xKey="month"
          yAxes={[{ id: "count" }]}
          series={[{ type: "line", key: "views", yAxisId: "missing" }]}
          width={320}
          height={200}
        />,
      ),
    ).toThrow(/missing/);
    expect(() =>
      render(
        <ComposedChart
          data={data}
          xKey="month"
          yDomain={[0, 1]}
          yAxes={[{ id: "count", domain: [0, 10] }]}
          series={[{ type: "line", key: "views", yAxisId: "count" }]}
          width={320}
          height={200}
        />,
      ),
    ).toThrow(/conflicts/);
    expect(() =>
      render(
        <ComposedChart
          data={data}
          xKey="month"
          yAxes={[{ id: "rate", orientation: "right" }]}
          series={[{ type: "line", key: "views" }]}
          width={320}
          height={200}
        />,
      ),
    ).toThrow(/left y axis/);
    expect(() =>
      render(
        <ComposedChart
          data={data}
          xKey="month"
          yAxes={[
            { id: "a", orientation: "left" },
            { id: "b", orientation: "left" },
          ]}
          series={[
            { type: "line", key: "views", yAxisId: "a" },
            { type: "line", key: "views", id: "other", yAxisId: "b" },
          ]}
          width={320}
          height={200}
        />,
      ),
    ).toThrow(/one left/);
  });
});
