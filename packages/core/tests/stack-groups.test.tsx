import { fireEvent, render } from "./testing-library";
import { describe, expect, it } from "vitest";
import { BarChart, ComposedChart, LineChart } from "../src";
import { getSignedStackValues } from "../src/series/stack";

type Row = {
  category: string;
  a: number | null;
  b: number | null;
  c: number | null;
  d: number | null;
  line?: number | null;
};

const mixed: Row[] = [{ category: "A", a: 5, b: -2, c: 3, d: -4 }];

const ends = (container: HTMLElement, seriesId: string): string | null =>
  container
    .querySelector(`[data-kamod-chart-series-id="${seriesId}"]`)
    ?.getAttribute("data-kamod-chart-stack-end") ?? null;

const starts = (container: HTMLElement, seriesId: string): string | null =>
  container
    .querySelector(`[data-kamod-chart-series-id="${seriesId}"]`)
    ?.getAttribute("data-kamod-chart-stack-start") ?? null;

describe("stack groups", () => {
  it("keeps positive and negative baselines apart for [5, -2, 3, -4]", () => {
    const layers = getSignedStackValues(mixed, [
      { id: "a", value: "a" },
      { id: "b", value: "b" },
      { id: "c", value: "c" },
      { id: "d", value: "d" },
    ]);
    expect(layers[0]?.[0]).toMatchObject({ y0: 0, y1: 5, defined: true });
    expect(layers[1]?.[0]).toMatchObject({ y0: 0, y1: -2, defined: true });
    expect(layers[2]?.[0]).toMatchObject({ y0: 5, y1: 8, defined: true });
    expect(layers[3]?.[0]).toMatchObject({ y0: -2, y1: -6, defined: true });
  });

  it("renders one stackId group with the same bounds as stacked=true", () => {
    const shared = {
      data: mixed,
      xKey: "category" as const,
      width: 640,
      height: 320,
    };
    const grouped = render(
      <BarChart
        {...shared}
        series={[
          { key: "a", id: "a", stackId: "total" },
          { key: "b", id: "b", stackId: "total" },
          { key: "c", id: "c", stackId: "total" },
          { key: "d", id: "d", stackId: "total" },
        ]}
      />,
    );
    const classic = render(
      <BarChart
        {...shared}
        stacked
        series={[
          { key: "a", id: "a" },
          { key: "b", id: "b" },
          { key: "c", id: "c" },
          { key: "d", id: "d" },
        ]}
      />,
    );

    expect(ends(grouped.container, "c")).toBe("8");
    expect(ends(grouped.container, "d")).toBe("-6");
    expect(ends(classic.container, "c")).toBe(ends(grouped.container, "c"));
    expect(ends(classic.container, "d")).toBe(ends(grouped.container, "d"));
    expect(starts(classic.container, "c")).toBe(starts(grouped.container, "c"));
  });

  it("places two groups side by side and leaves an independent line unstacked", () => {
    const { container } = render(
      <ComposedChart<Row>
        data={[{ ...mixed[0]!, line: 7 }]}
        xKey="category"
        width={640}
        height={320}
        series={[
          { type: "bar", key: "a", id: "a", stackId: "left" },
          { type: "bar", key: "b", id: "b", stackId: "left" },
          { type: "bar", key: "c", id: "c", stackId: "right" },
          { type: "bar", key: "d", id: "d", stackId: "right" },
          { type: "line", key: "line", id: "line", label: "Free" },
        ]}
      />,
    );

    expect(ends(container, "a")).toBe("5");
    expect(ends(container, "b")).toBe("-2");
    expect(ends(container, "c")).toBe("3");
    expect(ends(container, "d")).toBe("-4");
    const left = container.querySelector('[data-kamod-chart-series-id="a"]');
    const right = container.querySelector('[data-kamod-chart-series-id="c"]');
    expect(left?.getAttribute("data-kamod-chart-key")).not.toBe(
      right?.getAttribute("data-kamod-chart-key"),
    );
    expect(container.querySelector('[data-kamod-chart-series-id="line"]')).not.toBeNull();
    expect(
      container.querySelector('[data-kamod-chart-series-id="line"][data-kamod-chart-stack-end]'),
    ).toBeNull();
  });

  it("treats null as a gap and zero as a defined baseline", () => {
    const gap = render(
      <BarChart
        data={[{ category: "A", a: 5, b: null, c: 3, d: 0 }]}
        xKey="category"
        series={[
          { key: "a", id: "a", stackId: "total" },
          { key: "b", id: "b", stackId: "total" },
          { key: "c", id: "c", stackId: "total" },
        ]}
        width={640}
        height={320}
      />,
    );
    expect(gap.container.querySelector('[data-kamod-chart-series-id="b"]')).toBeNull();
    expect(starts(gap.container, "c")).toBe("5");
    expect(ends(gap.container, "c")).toBe("8");

    const zero = render(
      <BarChart
        data={[{ category: "A", a: 5, b: 0, c: 3, d: 0 }]}
        xKey="category"
        series={[
          { key: "a", id: "a", stackId: "total" },
          { key: "b", id: "b", stackId: "total" },
          { key: "c", id: "c", stackId: "total" },
        ]}
        width={640}
        height={320}
      />,
    );
    expect(starts(zero.container, "b")).toBe("5");
    expect(ends(zero.container, "b")).toBe("5");
    expect(ends(zero.container, "c")).toBe("8");
  });

  it("keeps stack bounds on horizontal bars", () => {
    const { container } = render(
      <BarChart
        data={mixed}
        xKey="category"
        orientation="horizontal"
        series={[
          { key: "a", id: "a", stackId: "total" },
          { key: "b", id: "b", stackId: "total" },
          { key: "c", id: "c", stackId: "total" },
          { key: "d", id: "d", stackId: "total" },
        ]}
        width={640}
        height={320}
      />,
    );
    expect(ends(container, "c")).toBe("8");
    expect(ends(container, "d")).toBe("-6");
  });

  it("drops a hidden series from the stack without renumbering the rest", () => {
    const { container } = render(
      <BarChart
        data={mixed}
        xKey="category"
        showLegend
        series={[
          { key: "a", id: "a", label: "A", stackId: "total" },
          { key: "b", id: "b", label: "B", stackId: "total" },
          { key: "c", id: "c", label: "C", stackId: "total" },
          { key: "d", id: "d", label: "D", stackId: "total" },
        ]}
        width={640}
        height={320}
      />,
    );
    const hideA = [...container.querySelectorAll("[data-kamod-chart-legend-item]")].find((node) =>
      node.textContent?.includes("A"),
    );
    fireEvent.click(hideA!);
    expect(container.querySelector('[data-kamod-chart-series-id="a"]')).toBeNull();
    expect(ends(container, "c")).toBe("3");
    expect(ends(container, "d")).toBe("-6");
    expect(ends(container, "b")).toBe("-2");
  });

  it("shows the individual value and the stack bounds in the tooltip", () => {
    const { container } = render(
      <BarChart
        data={mixed}
        xKey="category"
        tooltip={{ mode: "axis" }}
        series={[
          { key: "a", id: "a", label: "A", stackId: "total" },
          { key: "c", id: "c", label: "C", stackId: "total" },
        ]}
        width={640}
        height={320}
      />,
    );
    const surface = container.querySelector("[data-kamod-chart-surface]");
    fireEvent.keyDown(surface!, { key: "Home" });
    const text = container.querySelector("[data-kamod-chart-tooltip]")?.textContent ?? "";
    expect(text).toContain("5");
    expect(text).toContain("8");
  });

  it("stacks line series that share a stackId and leaves a free line alone", () => {
    const { container } = render(
      <LineChart
        data={[{ category: "A", a: 5, b: 3, c: 1, d: 0 }]}
        xKey="category"
        xScale="band"
        series={[
          { key: "a", id: "a", stackId: "total" },
          { key: "b", id: "b", stackId: "total" },
          { key: "c", id: "c" },
        ]}
        width={640}
        height={320}
      />,
    );
    expect(
      container
        .querySelector('[data-kamod-chart-series-id="b"] [data-kamod-chart-stack-end]')
        ?.getAttribute("data-kamod-chart-stack-end"),
    ).toBe("8");
    expect(
      container.querySelector('[data-kamod-chart-series-id="c"] [data-kamod-chart-stack-end]'),
    ).toBeNull();
  });

  it("rejects a stack that crosses y axes or units", () => {
    expect(() =>
      render(
        <ComposedChart<Row>
          data={mixed}
          xKey="category"
          width={640}
          height={320}
          yAxes={[
            { id: "left", orientation: "left" },
            { id: "right", orientation: "right" },
          ]}
          series={[
            { type: "bar", key: "a", id: "a", stackId: "total", yAxisId: "left" },
            { type: "bar", key: "c", id: "c", stackId: "total", yAxisId: "right" },
          ]}
        />,
      ),
    ).toThrow(/different y axes/);

    expect(() =>
      render(
        <BarChart
          data={mixed}
          xKey="category"
          width={640}
          height={320}
          series={[
            { key: "a", id: "a", stackId: "total", unit: "calls" },
            { key: "c", id: "c", stackId: "total", unit: "%" },
          ]}
        />,
      ),
    ).toThrow(/incompatible units/);

    expect(() =>
      render(
        <ComposedChart<Row>
          data={mixed}
          xKey="category"
          width={640}
          height={320}
          series={[
            { type: "bar", key: "a", id: "a", stackId: "total" },
            { type: "line", key: "c", id: "c", stackId: "total" },
          ]}
        />,
      ),
    ).toThrow(/incompatible mark types/);
  });
});
