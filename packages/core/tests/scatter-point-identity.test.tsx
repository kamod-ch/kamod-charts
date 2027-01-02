import { fireEvent, render } from "./testing-library";
import { describe, expect, it, vi } from "vitest";
import { ScatterChart } from "../src";
import * as scatterLayout from "../src/charts/scatter-series-layout";

type Row = { id: string | number; x: number; y: number; group?: string };

const width = 640;
const height = 320;

const rows = (count: number, shift = 0): Row[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `p${index}`,
    x: index,
    y: ((index * 17) % 100) + shift,
  }));

const circles = (container: ParentNode) => [...container.querySelectorAll("circle")];

const chart = (data: readonly Row[], pointIdKey?: "id") => (
  <ScatterChart
    data={data}
    xKey="x"
    yDomain={[0, 120]}
    series={[{ key: "y", id: "y", label: "Y" }]}
    width={width}
    height={height}
    {...(pointIdKey ? { pointIdKey } : {})}
  />
);

describe("scatter point identity", () => {
  it("keeps every circle when only y changes and pointIdKey is set", () => {
    const measure = (count: number) => {
      const initial = rows(count);
      const { container, rerender } = render(chart(initial, "id"));
      const before = circles(container);
      const beforeCy = before.map((node) => node.getAttribute("cy"));
      const started = performance.now();
      rerender(chart(rows(count, 3), "id"));
      const ms = Number((performance.now() - started).toFixed(1));
      const after = circles(container);
      const afterCy = after.map((node) => node.getAttribute("cy"));
      return {
        count,
        ms,
        kept: after.filter((node, index) => node === before[index]).length,
        moved: afterCy.filter((cy, index) => cy !== beforeCy[index]).length,
      };
    };

    const small = measure(4);
    expect(small.kept).toBe(4);
    expect(small.moved).toBe(4);

    const twoThousand = measure(2000);
    const tenThousand = measure(10_000);
    expect(twoThousand.kept).toBe(2000);
    expect(tenThousand.kept).toBe(10_000);
    expect(twoThousand.moved).toBe(2000);
    expect(tenThousand.moved).toBe(10_000);
  }, 60_000);

  it("replaces circles on a y change when no point id is set", () => {
    const initial = rows(6);
    const { container, rerender } = render(chart(initial));
    const before = circles(container);
    rerender(chart(rows(6, 3)));
    const after = circles(container);
    expect(after.filter((node) => before.includes(node))).toHaveLength(0);
    expect(after).toHaveLength(6);
  });

  it("keeps the focused circle and its id when y changes", () => {
    const initial = rows(4);
    const { container, rerender } = render(chart(initial, "id"));
    const surface = container.querySelector("[data-kamod-chart-surface]");
    if (!surface) {
      throw new Error("expected chart surface");
    }
    fireEvent.keyDown(surface, { key: "Home" });
    const active = container.querySelector("[data-kamod-chart-active]");
    if (!(active instanceof Element)) {
      throw new Error("expected active circle");
    }
    const key = active.getAttribute("data-kamod-chart-key");
    rerender(chart(rows(4, 4), "id"));
    expect(active.isConnected).toBe(true);
    expect(active.getAttribute("data-kamod-chart-active")).toBe("true");
    expect(active.getAttribute("data-kamod-chart-key")).toBe(key);
  });

  it("does not rebuild scatter layout when focus changes", () => {
    const spy = vi.spyOn(scatterLayout, "buildScatterSeriesLayout");
    const { container } = render(chart(rows(4), "id"));
    spy.mockClear();
    const surface = container.querySelector("[data-kamod-chart-surface]");
    if (!surface) {
      throw new Error("expected chart surface");
    }
    fireEvent.keyDown(surface, { key: "Home" });
    expect(container.querySelector("[data-kamod-chart-active]")).not.toBeNull();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("keeps nodes when rows are reordered and moves them to the new x", () => {
    const data = [
      { id: "p0", x: 1, y: 2 },
      { id: "p1", x: 2, y: 4 },
      { id: "p2", x: 3, y: 6 },
    ];
    const view = (next: typeof data) => (
      <ScatterChart
        data={next}
        xKey="x"
        xScale="linear"
        xDomain={[0, 10]}
        yDomain={[0, 120]}
        pointIdKey="id"
        series={[{ key: "y", id: "y" }]}
        width={width}
        height={height}
      />
    );
    const { container, rerender } = render(view(data));
    const before = new Map(
      circles(container).map((node) => [node.getAttribute("data-kamod-chart-key"), node]),
    );
    const cx = new Map([...before].map(([key, node]) => [key, node.getAttribute("cx")]));
    rerender(
      view([
        { ...data[2]!, x: 9 },
        { ...data[0]!, x: 4 },
        { ...data[1]!, x: 7 },
      ]),
    );
    const after = circles(container);
    expect(after).toHaveLength(3);
    for (const node of after) {
      const key = node.getAttribute("data-kamod-chart-key");
      expect(before.get(key)).toBe(node);
      expect(node.getAttribute("cx")).not.toBe(cx.get(key));
    }
  });

  it("suffixes duplicate ids in encounter order and keeps distinct nodes for duplicate x", () => {
    const data: Row[] = [
      { id: "same", x: 1, y: 2 },
      { id: "same", x: 1, y: 8 },
      { id: 4, x: 3, y: 5 },
    ];
    const { container } = render(chart(data, "id"));
    const keys = circles(container).map((node) => node.getAttribute("data-kamod-chart-key"));
    expect(keys).toEqual(["y::s:same", "y::s:same#1", "y::n:4"]);
  });

  it("updates the radius on the same node", () => {
    const data = rows(3);
    const { container, rerender } = render(
      <ScatterChart
        data={data}
        xKey="x"
        yDomain={[0, 120]}
        pointIdKey="id"
        pointRadius={4}
        series={[{ key: "y", id: "y" }]}
        width={width}
        height={height}
      />,
    );
    const before = circles(container);
    expect(before[0]?.getAttribute("r")).toBe("4");
    rerender(
      <ScatterChart
        data={data}
        xKey="x"
        yDomain={[0, 120]}
        pointIdKey="id"
        pointRadius={9}
        series={[{ key: "y", id: "y" }]}
        width={width}
        height={height}
      />,
    );
    const after = circles(container);
    expect(after[0]).toBe(before[0]);
    expect(after[0]?.getAttribute("r")).toBe("9");
  });

  it("keeps the remaining nodes when a point is inserted or deleted", () => {
    const data = rows(3);
    const { container, rerender } = render(chart(data, "id"));
    const before = circles(container);
    const inserted = [...data, { id: "new", x: 20, y: 6 }];
    rerender(chart(inserted, "id"));
    const afterInsert = circles(container);
    expect(afterInsert).toHaveLength(4);
    expect(before.every((node) => afterInsert.includes(node))).toBe(true);

    rerender(chart([data[0]!, data[2]!], "id"));
    const afterDelete = circles(container);
    expect(afterDelete).toHaveLength(2);
    expect(afterDelete[0]).toBe(before[0]);
    expect(afterDelete[1]).toBe(before[2]);
  });

  it("removes a hidden category and a hidden series without replacing the points that stay", () => {
    const data: Row[] = [
      { id: "a", x: 1, y: 2, group: "alpha" },
      { id: "b", x: 2, y: 4, group: "beta" },
    ];
    const { container } = render(
      <ScatterChart
        data={data}
        xKey="x"
        yDomain={[0, 10]}
        pointIdKey="id"
        categoryKey="group"
        categories={[
          { value: "alpha", id: "alpha", label: "Alpha" },
          { value: "beta", id: "beta", label: "Beta" },
        ]}
        showLegend
        series={[{ key: "y", id: "y" }]}
        width={width}
        height={height}
      />,
    );
    const beta = circles(container).find(
      (node) => node.getAttribute("data-kamod-chart-key") === "y::s:b",
    );
    const alphaButton = [...container.querySelectorAll("[data-kamod-chart-legend-item]")].find(
      (button) => button.textContent?.includes("Alpha"),
    );
    if (!alphaButton || !beta) {
      throw new Error("expected category legend and beta point");
    }
    fireEvent.click(alphaButton);
    const remaining = circles(container);
    expect(remaining).toHaveLength(1);
    expect(remaining[0]).toBe(beta);

    const { container: seriesContainer } = render(
      <ScatterChart
        data={rows(2)}
        xKey="x"
        yDomain={[0, 120]}
        pointIdKey="id"
        showLegend
        series={[
          { key: "y", id: "y", label: "Y" },
          { key: "x", id: "x", label: "X" },
        ]}
        width={width}
        height={height}
      />,
    );
    const ySeries = seriesContainer.querySelector("[data-kamod-chart-series-id='y']");
    const yCircles = [...(ySeries?.querySelectorAll("circle") ?? [])];
    const xButton = [...seriesContainer.querySelectorAll("[data-kamod-chart-legend-item]")].find(
      (button) => button.textContent?.includes("X"),
    );
    if (!xButton || yCircles.length === 0) {
      throw new Error("expected series legend");
    }
    fireEvent.click(xButton);
    const yAfter = [
      ...(seriesContainer
        .querySelector("[data-kamod-chart-series-id='y']")
        ?.querySelectorAll("circle") ?? []),
    ];
    expect(yAfter).toHaveLength(yCircles.length);
    expect(yAfter.every((node, index) => node === yCircles[index])).toBe(true);
    expect(seriesContainer.querySelector("[data-kamod-chart-series-id='x']")).toBeNull();
  });
});
