import { fireEvent, render } from "./testing-library";
import { describe, expect, it } from "vitest";
import { ComposedChart, LineChart, ScatterChart } from "../src";
import { createLogScale } from "../src/scales/log-scale";

const tickPositions = (container: HTMLElement, axisId?: string) => {
  const root = axisId
    ? container.querySelector(`[data-kamod-chart-y-axis-id="${axisId}"]`)
    : container.querySelector("[data-kamod-chart-y-axis]");
  return [...(root?.querySelectorAll("[data-kamod-chart-tick]") ?? [])].map((tick) => {
    const transform = tick.getAttribute("transform") ?? "";
    const y = Number(transform.match(/translate\(0 ([^)]+)\)/)?.[1]);
    return { value: Number(tick.getAttribute("data-kamod-chart-tick-value")), y };
  });
};

describe("logarithmic y scales", () => {
  it("spaces decades evenly", () => {
    const scale = createLogScale({ domain: [1, 1000], range: [300, 0] });
    const y1 = scale(1);
    const y10 = scale(10);
    const y100 = scale(100);
    const y1000 = scale(1000);
    const step = y1 - y10;
    expect(Math.abs(step - (y10 - y100))).toBeLessThan(0.001);
    expect(Math.abs(step - (y100 - y1000))).toBeLessThan(0.001);
  });

  it("places 1, 10, 100 and 1000 on equal tick spacing", () => {
    const { container } = render(
      <LineChart
        data={[
          { x: 1, y: 1 },
          { x: 2, y: 10 },
          { x: 3, y: 100 },
          { x: 4, y: 1000 },
        ]}
        xKey="x"
        yScale="log"
        yDomain={[1, 1000]}
        series={[{ key: "y", id: "y" }]}
        width={640}
        height={320}
        showGrid
      />,
    );
    const ticks = tickPositions(container).filter((tick) =>
      [1, 10, 100, 1000].includes(tick.value),
    );
    expect(ticks.map((tick) => tick.value)).toEqual([1, 10, 100, 1000]);
    const steps = ticks.slice(1).map((tick, index) => ticks[index]!.y - tick.y);
    expect(Math.abs(steps[0]! - steps[1]!)).toBeLessThan(0.5);
    expect(Math.abs(steps[1]! - steps[2]!)).toBeLessThan(0.5);
    expect(container.innerHTML).not.toContain("NaN");
  });

  it("pads a single positive value and leaves invalid values as gaps", () => {
    const rows = [
      { x: 1, y: 0 },
      { x: 2, y: -4 },
      { x: 3, y: 10 },
      { x: 4, y: Number.NaN },
    ];
    const { container } = render(
      <LineChart
        data={rows}
        xKey="x"
        yScale="log"
        showPoints
        series={[{ key: "y", id: "y" }]}
        width={640}
        height={320}
      />,
    );
    expect(container.querySelectorAll("[data-kamod-chart-point]").length).toBe(1);
    expect(container.innerHTML).not.toContain("NaN");
    expect(rows[0]?.y).toBe(0);
  });

  it("renders fully invalid data without an invalid path", () => {
    const { container } = render(
      <LineChart
        data={[
          { x: 1, y: 0 },
          { x: 2, y: -1 },
        ]}
        xKey="x"
        yScale="log"
        series={[{ key: "y", id: "y" }]}
        width={640}
        height={320}
      />,
    );
    expect(container.querySelector("[data-kamod-chart-surface]")).not.toBeNull();
    expect(container.innerHTML).not.toContain("NaN");
  });

  it("keeps a manual domain, zoom, and a reference line on the same scale", () => {
    const { container } = render(
      <LineChart
        data={[
          { x: 1, y: 1 },
          { x: 2, y: 10 },
          { x: 3, y: 100 },
          { x: 4, y: 1000 },
        ]}
        xKey="x"
        xScale="linear"
        xDomain={[2, 3]}
        yScale="log"
        yDomain={[1, 1000]}
        referenceLines={[{ y: 10, label: "ten" }]}
        series={[{ key: "y", id: "y" }]}
        width={640}
        height={320}
      />,
    );
    const tick = tickPositions(container).find((entry) => entry.value === 10);
    const line = container.querySelector("[data-kamod-chart-reference-line] line");
    expect(tick).toBeTruthy();
    expect(Number(line?.getAttribute("y1"))).toBeCloseTo(tick!.y, 4);
    expect(container.innerHTML).not.toContain("NaN");
  });

  it("lets a second axis stay linear", () => {
    const { container } = render(
      <ComposedChart<{ x: string; magnitude: number; count: number }>
        data={[
          { x: "A", magnitude: 1, count: 2 },
          { x: "B", magnitude: 100, count: 4 },
        ]}
        xKey="x"
        width={640}
        height={320}
        yAxes={[
          { id: "log", orientation: "left", scale: "log" },
          { id: "count", orientation: "right", scale: "linear" },
        ]}
        series={[
          { type: "line", key: "magnitude", id: "magnitude", yAxisId: "log" },
          { type: "bar", key: "count", id: "count", yAxisId: "count" },
        ]}
      />,
    );
    const ticksFor = (id: string) =>
      [...container.querySelectorAll("[data-kamod-chart-y-axis]")]
        .filter((axis) => axis.getAttribute("data-kamod-chart-y-axis-id") === id)
        .flatMap((axis) => [...axis.querySelectorAll("[data-kamod-chart-tick]")])
        .map((tick) => Number(tick.getAttribute("data-kamod-chart-tick-value")));
    const logTicks = ticksFor("log");
    const linearTicks = ticksFor("count");
    expect(logTicks).toContain(1);
    expect(logTicks).toContain(100);
    expect(linearTicks.some((value) => value <= 0)).toBe(true);
    expect(container.querySelector("[data-kamod-chart-series-id='count']")).not.toBeNull();
    expect(container.innerHTML).not.toContain("NaN");
  });

  it("rejects zero baselines and includeZero on a log scale", () => {
    expect(() =>
      render(
        <ComposedChart<{ x: string; value: number }>
          data={[{ x: "A", value: 10 }]}
          xKey="x"
          width={320}
          height={200}
          yAxes={[{ id: "log", scale: "log" }]}
          series={[{ type: "bar", key: "value", id: "value", yAxisId: "log" }]}
        />,
      ),
    ).toThrow(/zero baseline/);

    expect(() =>
      render(
        <LineChart
          data={[{ x: 1, y: 10 }]}
          xKey="x"
          yScale="log"
          includeZero
          series={[{ key: "y" }]}
          width={320}
          height={200}
        />,
      ),
    ).toThrow(/includeZero/);

    expect(() =>
      render(
        <ScatterChart
          data={[{ x: 1, y: 10 }]}
          xKey="x"
          yScale="log"
          yDomain={[0, 10]}
          series={[{ key: "y" }]}
          width={320}
          height={200}
        />,
      ),
    ).toThrow(/greater than 0/);
  });

  it("keeps the linear default when yScale is omitted", () => {
    const { container } = render(
      <LineChart
        data={[
          { x: 1, y: 0 },
          { x: 2, y: 10 },
        ]}
        xKey="x"
        series={[{ key: "y", id: "y" }]}
        width={640}
        height={320}
        showPoints
      />,
    );
    fireEvent.keyDown(container.querySelector("[data-kamod-chart-surface]")!, { key: "Home" });
    expect(container.querySelectorAll("[data-kamod-chart-point]").length).toBeGreaterThan(0);
    expect(container.innerHTML).not.toContain("NaN");
  });
});
