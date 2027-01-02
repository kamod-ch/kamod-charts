import renderToString from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { render } from "./testing-library";
import { LineChart } from "../src/charts/line-chart";
import {
  collectEndLabelPoints,
  findLastVisibleOriginalPoint,
  layoutEndLabels,
  planEndLabels,
} from "../src/charts/end-labels";

const six = [
  { year: 2024, a: 10, b: 10, c: 0, d: 18, e: 22, f: 14 },
  { year: 2025, a: 12, b: 12, c: 4, d: 16, e: 20, f: null },
  { year: 2026, a: 15, b: 15, c: 6, d: 19, e: 21, f: null },
];

const series = [
  { key: "a" as const, id: "a", label: "Alpha series with a long name" },
  { key: "b" as const, id: "b", label: "Beta" },
  { key: "c" as const, id: "c", label: "Zero" },
  { key: "d" as const, id: "d", label: "Delta" },
  { key: "e" as const, id: "e", label: "Echo" },
  { key: "f" as const, id: "f", label: "Foxtrot" },
];

describe("end labels", () => {
  it("uses the last valid original point and marks a stale end", () => {
    const lastF = findLastVisibleOriginalPoint(six, "year", "f");
    expect(lastF?.yValue).toBe(14);
    expect(lastF?.xValue).toBe(2024);
    const points = collectEndLabelPoints({ data: six, xKey: "year", series });
    expect(points).toHaveLength(6);
    expect(points.find((point) => point.seriesId === "f")?.stale).toBe(true);
    expect(points.find((point) => point.seriesId === "c")?.yValue).toBe(6);
  });

  it("keeps identical end values in stable series order", () => {
    const laidOut = layoutEndLabels({
      points: collectEndLabelPoints({ data: six, xKey: "year", series }),
      labelOptions: {},
      plotWidth: 400,
      plotHeight: 200,
      project: (point) => ({
        x: 400,
        y: point.seriesId === "a" || point.seriesId === "b" ? 40 : 80,
      }),
    });
    const alpha = laidOut.find((item) => item.seriesId === "a")!;
    const beta = laidOut.find((item) => item.seriesId === "b")!;
    expect(alpha.labelY).toBeLessThan(beta.labelY);
    expect(Math.abs(alpha.labelY - beta.labelY)).toBeGreaterThanOrEqual(14);
  });

  it("falls back to a list at 320 px and labels at 768 px", () => {
    const points = collectEndLabelPoints({ data: six, xKey: "year", series });
    expect(
      planEndLabels({
        enabled: true,
        chartWidth: 320,
        chartHeight: 240,
        marginRight: 16,
        marginLeft: 48,
        points,
        labelOptions: {},
      }).mode,
    ).toBe("list");
    expect(
      planEndLabels({
        enabled: true,
        chartWidth: 768,
        chartHeight: 280,
        marginRight: 16,
        marginLeft: 48,
        points,
        labelOptions: {},
      }).mode,
    ).toBe("labels");
  });

  it("does not change layout when end labels stay off", () => {
    const { container: off } = render(
      <LineChart data={six} xKey="year" series={series} width={640} height={240} />,
    );
    const { container: again } = render(
      <LineChart
        data={six}
        xKey="year"
        series={series}
        width={640}
        height={240}
        endLabels={false}
      />,
    );
    expect(off.querySelector("svg")?.getAttribute("width")).toBe(
      again.querySelector("svg")?.getAttribute("width"),
    );
    expect(off.querySelector("[data-kamod-chart-end-labels]")).toBeNull();
  });

  it("renders SSR labels without measuring the DOM", () => {
    const markup = renderToString(
      <LineChart
        data={six}
        xKey="year"
        xScale="linear"
        series={series}
        width={768}
        height={280}
        endLabels
      />,
    );
    expect(markup).toContain("data-kamod-chart-end-labels");
    expect(markup).toContain("Alpha series with a long name");
    expect(markup).toContain("Foxtrot");
  });

  it("lists every series at 320 px and omits a hidden series", () => {
    const { container } = render(
      <LineChart
        data={six}
        xKey="year"
        series={series}
        width={320}
        height={240}
        endLabels
        hiddenSeriesIds={["e"]}
      />,
    );
    const list = container.querySelector("[data-kamod-chart-end-label-list]");
    expect(list?.textContent).toContain("Alpha series with a long name");
    expect(list?.textContent).toContain("Foxtrot");
    expect(list?.textContent).not.toContain("Echo");
    expect(container.querySelector("[data-kamod-chart-end-labels]")).toBeNull();
  });
});
