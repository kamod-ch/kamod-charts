import { fireEvent, render } from "./testing-library";
import { describe, expect, it } from "vitest";
import { FunnelChart, GaugeChart, HeatmapChart, RadarChart, RadialBarChart } from "../src";

describe("FunnelChart", () => {
  it("reports start share and previous share for 1000, 200, 50", () => {
    const { container } = render(
      <FunnelChart
        data={[
          { label: "Seen", value: 1000 },
          { label: "Clicked", value: 200 },
          { label: "Applied", value: 50 },
        ]}
        labelKey="label"
        valueKey="value"
      />,
    );
    const stages = [...container.querySelectorAll("[data-kamod-chart-funnel-stage]")];
    expect(stages[1]?.getAttribute("data-start-share")).toBe("0.2");
    expect(stages[1]?.getAttribute("data-previous-share")).toBe("0.2");
    expect(stages[2]?.getAttribute("data-previous-share")).toBe("0.25");
    expect(stages[2]?.getAttribute("data-start-share")).toBe("0.05");
    expect(stages[2]?.querySelector("path")?.getAttribute("d")).toContain("Z");
    expect(stages[0]?.querySelector("[data-kamod-chart-funnel-value]")?.textContent).toBe("1000");
    expect(stages[1]?.querySelector("[data-kamod-chart-funnel-value]")?.textContent).toBe(
      "200 · 20%",
    );
    expect(stages[2]?.querySelector("[data-kamod-chart-funnel-value]")?.textContent).toBe(
      "50 · 25%",
    );
    const surface = container.querySelector("[data-kamod-chart-surface]");
    expect(surface?.getAttribute("data-kamod-plot-x")).toBe("4");
    const plotWidth = Number(surface?.getAttribute("data-kamod-plot-width"));
    const plotHeight = Number(surface?.getAttribute("data-kamod-plot-height"));
    const firstPath = stages[0]?.querySelector("path")?.getAttribute("d") ?? "";
    const xs: number[] = [];
    const ys: number[] = [];
    for (const command of firstPath.match(/[MLHVZ][^MLHVZ]*/g) ?? []) {
      const kind = command[0];
      const values = [...command.slice(1).matchAll(/-?[0-9.]+/g)].map((match) => Number(match[0]));
      if (kind === "H") {
        xs.push(...values);
      } else if (kind === "M" || kind === "L") {
        for (let index = 0; index < values.length; index += 2) {
          xs.push(values[index] ?? 0);
          ys.push(values[index + 1] ?? 0);
        }
      }
    }
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(plotWidth);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(plotHeight);
  });

  it("keeps a zero step from inventing a rate and distinguishes labels", () => {
    const { container } = render(
      <FunnelChart
        data={[
          { label: "A", value: 100 },
          { label: "A", value: 0 },
          { label: "A", value: 12 },
        ]}
        labelKey="label"
        valueKey="value"
      />,
    );
    const stages = [...container.querySelectorAll("[data-kamod-chart-funnel-stage]")];
    expect(stages.map((stage) => stage.getAttribute("data-kamod-chart-series-id"))).toEqual([
      "funnel-0",
      "funnel-1",
      "funnel-2",
    ]);
    expect(stages[2]?.getAttribute("data-previous-share")).toBe("");
    fireEvent.keyDown(container.querySelector("[data-kamod-chart-surface]")!, { key: "ArrowDown" });
    expect(
      container
        .querySelector("[data-kamod-chart-active='true']")
        ?.getAttribute("data-kamod-chart-series-id"),
    ).toBe("funnel-1");
  });
});

describe("HeatmapChart", () => {
  it("keeps coordinates for mouse and keyboard on a 7 by 24 matrix", () => {
    const hours = Array.from({ length: 24 }, (_, hour) => String(hour));
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const data = days.flatMap((day) =>
      hours.map((hour) => ({
        day,
        hour,
        latency: day === "Mon" && hour === "3" ? 42 : 10,
      })),
    );
    const { container } = render(
      <HeatmapChart
        data={data}
        xKey="hour"
        yKey="day"
        valueKey="latency"
        xOrder={hours}
        yOrder={days}
      />,
    );
    const cell = container.querySelector("[data-x='3'][data-y='Mon']");
    expect(cell?.getAttribute("data-value")).toBe("42");
    const surface = container.querySelector("[data-kamod-chart-surface]");
    fireEvent.keyDown(surface!, { key: "ArrowRight" });
    fireEvent.keyDown(surface!, { key: "ArrowRight" });
    fireEvent.keyDown(surface!, { key: "ArrowRight" });
    expect(
      container.querySelector("[data-kamod-chart-active='true']")?.getAttribute("data-value"),
    ).toBe("42");
    expect(container.querySelectorAll("[data-kamod-chart-surface]")).toHaveLength(1);
  });

  it("separates missing cells, zero, duplicates, and a diverging range", () => {
    const { container } = render(
      <HeatmapChart
        data={[
          { x: "a", y: "r", value: 0 },
          { x: "b", y: "r", value: -5 },
          { x: "b", y: "r", value: 5 },
        ]}
        xKey="x"
        yKey="y"
        valueKey="value"
        xOrder={["a", "b", "c"]}
        yOrder={["r"]}
        colorScale="diverging"
      />,
    );
    expect(container.querySelector("[data-x='a']")?.getAttribute("data-value")).toBe("0");
    expect(container.querySelector("[data-x='c']")?.getAttribute("data-missing")).toBe("true");
    expect(container.querySelector("[data-x='b']")?.getAttribute("data-value")).toBe("5");
    expect(container.querySelector("[data-x='b']")?.getAttribute("data-duplicate")).toBe("true");
  });
});

describe("RadarChart", () => {
  it("uses one radius for equal values and 72 degree steps for five categories", () => {
    const equal = render(
      <RadarChart
        data={[
          { axis: "A", score: 4 },
          { axis: "B", score: 4 },
          { axis: "C", score: 4 },
          { axis: "D", score: 4 },
        ]}
        categoryKey="axis"
        series={[{ id: "quality", key: "score" }]}
      />,
    );
    const radii = [...equal.container.querySelectorAll("[data-kamod-chart-radar-point]")].map(
      (point) => point.getAttribute("data-radius"),
    );
    expect(new Set(radii).size).toBe(1);

    const five = render(
      <RadarChart
        data={[
          { axis: "A", score: 1 },
          { axis: "B", score: 2 },
          { axis: "C", score: 3 },
          { axis: "D", score: 4 },
          { axis: "E", score: 5 },
        ]}
        categoryKey="axis"
        series={[
          { id: "one", key: "score" },
          { id: "two", key: "score" },
        ]}
      />,
    );
    const angles = [
      ...five.container.querySelectorAll("[data-kamod-chart-series-id='one'] [data-angle]"),
    ].map((point) => Number(point.getAttribute("data-angle")));
    expect(angles[1]! - angles[0]!).toBeCloseTo((Math.PI * 2) / 5, 5);
    expect(five.container.querySelector("[data-kamod-chart-series-id='two']")).not.toBeNull();
  });

  it("does not close a polygon across a missing measurement or two categories", () => {
    const missing = render(
      <RadarChart
        data={[
          { axis: "A", score: 1 },
          { axis: "B", score: null },
          { axis: "C", score: 3 },
          { axis: "D", score: 4 },
        ]}
        categoryKey="axis"
        series={[{ id: "quality", key: "score" }]}
      />,
    );
    expect(
      missing.container.querySelector("[data-kamod-chart-radar-series]")?.getAttribute("d"),
    ).not.toContain("Z");

    const short = render(
      <RadarChart
        data={[
          { axis: "A", score: 1 },
          { axis: "B", score: 2 },
        ]}
        categoryKey="axis"
        series={[{ id: "quality", key: "score" }]}
      />,
    );
    expect(
      short.container.querySelector("[data-kamod-chart-radar]")?.getAttribute("data-status"),
    ).toBe("insufficient");
    expect(short.container.querySelector("[data-kamod-chart-radar-series]")).toBeNull();
  });
});

describe("RadialBarChart", () => {
  it("maps 0, 25, 50 and 100 onto the angle domain", () => {
    const start = -Math.PI / 2;
    const end = start + Math.PI * 2;
    const { container } = render(
      <RadialBarChart
        min={0}
        max={100}
        startAngle={start}
        endAngle={end}
        series={[
          { id: "a", label: "A", value: 0 },
          { id: "b", label: "B", value: 25 },
          { id: "c", label: "C", value: 50 },
          { id: "d", label: "D", value: 100 },
        ]}
      />,
    );
    const endOf = (id: string) =>
      Number(
        container
          .querySelector(`[data-kamod-chart-series-id='${id}']`)
          ?.getAttribute("data-angle-end"),
      );
    expect(endOf("a")).toBeCloseTo(start, 5);
    expect(endOf("b") - start).toBeCloseTo((end - start) * 0.25, 5);
    expect(endOf("c") - start).toBeCloseTo((end - start) * 0.5, 5);
    expect(endOf("d")).toBeCloseTo(end, 5);
    expect(
      container.querySelector("[data-kamod-chart-series-id='d']")?.getAttribute("data-full"),
    ).toBe("true");
  });

  it("keeps radii non-negative in a small chart and hides a series", () => {
    const { container } = render(
      <RadialBarChart
        width={32}
        height={32}
        series={[
          { id: "phone", label: "Phone", value: 20 },
          { id: "tablet", label: "Phone", value: 40 },
        ]}
      />,
    );
    for (const node of container.querySelectorAll("[data-radius]")) {
      expect(Number(node.getAttribute("data-radius"))).toBeGreaterThanOrEqual(0);
    }
    const first = container.querySelector("[data-kamod-chart-legend-item]");
    fireEvent.click(first!);
    expect(container.querySelectorAll("[data-kamod-chart-radial-bar]").length).toBe(1);
  });
});

describe("GaugeChart", () => {
  it("places 75 in the middle of 50 to 100", () => {
    const { container } = render(<GaugeChart value={75} min={50} max={100} unit="%" />);
    const value = container.querySelector("[data-kamod-chart-gauge-value]");
    expect(Number(value?.getAttribute("data-angle"))).toBeCloseTo(
      Number(value?.getAttribute("data-midpoint"))!,
      5,
    );
    expect(
      container.querySelector("[data-kamod-chart-surface]")?.getAttribute("tabindex"),
    ).toBeNull();
    expect(container.querySelector("[role='meter']")?.getAttribute("aria-valuenow")).toBe("75");
  });

  it("clips 115, shows a missing value, and keeps two thresholds at one position", () => {
    const high = render(<GaugeChart value={115} min={0} max={100} />);
    expect(
      high.container.querySelector("[data-kamod-chart-gauge]")?.getAttribute("data-status"),
    ).toBe("above");
    expect(high.container.querySelector("[data-kamod-chart-gauge-value-text]")?.textContent).toBe(
      "115",
    );

    const missing = render(<GaugeChart value={null} />);
    expect(missing.container.querySelector("[role='meter']")).toBeNull();
    expect(
      missing.container.querySelector("[data-kamod-chart-gauge-value-text]")?.textContent,
    ).toBe("–");

    const same = render(
      <GaugeChart
        value={50}
        thresholds={[
          { value: 80, label: "Watch" },
          { value: 80, label: "Limit" },
        ]}
      />,
    );
    const markers = [...same.container.querySelectorAll("[data-kamod-chart-gauge-threshold]")];
    expect(markers).toHaveLength(2);
    expect(markers[0]?.getAttribute("data-label")).toBe("Watch");
    expect(markers[1]?.getAttribute("data-label")).toBe("Limit");
    expect(markers[0]?.getAttribute("cx")).toBe(markers[1]?.getAttribute("cx"));

    const broken = render(<GaugeChart value={10} min={5} max={5} />);
    expect(broken.container.textContent).toContain("Invalid range");
  });
});
