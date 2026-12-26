import { describe, expect, it, vi } from "vitest";
import { render as renderToString } from "preact-render-to-string";
import { act, render } from "./testing-library";
import { LineChart } from "../src/charts/line-chart";
import {
  createChartController,
  useChartControllerProps,
  useChartRuntimeSnapshot,
  type ChartRuntimeScheduler,
} from "../src/runtime";

type Row = { x: number; y: number };
const rows = [
  { x: 1, y: 10 },
  { x: 2, y: 20 },
  { x: 3, y: 30 },
];
const manualScheduler = () => {
  let task: (() => void) | undefined;
  const cancel = vi.fn();
  const request: ChartRuntimeScheduler = (publish) => {
    task = publish;
    return () => {
      task = undefined;
      cancel();
    };
  };
  return {
    request,
    cancel,
    run: () => {
      const current = task;
      task = undefined;
      current?.();
    },
    pending: () => task != null,
  };
};

describe("chart controller", () => {
  it("publishes typed atomic changes and preserves references for no-ops", () => {
    const controller = createChartController({ data: rows });
    const listener = vi.fn();
    const unsubscribe = controller.subscribe(listener);
    const initial = controller.getSnapshot();
    controller.setData(rows);
    controller.setHiddenSeries([]);
    expect(controller.getSnapshot()).toBe(initial);
    expect(listener).not.toHaveBeenCalled();
    controller.dispatchMany([
      { type: "toggleSeries", id: "y" },
      { type: "setViewport", domain: [3, 1] },
    ]);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]?.[0]).toMatchObject({
      changes: ["visibility", "viewport"],
      snapshot: { revision: 1, xDomain: [1, 3], hiddenSeriesIds: ["y"] },
    });
    expect(controller.getSnapshot().data).toBe(rows);
    unsubscribe();
    controller.resetZoom();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("preserves the selected row across bounded appends and clears evicted rows", () => {
    const controller = createChartController<Row>({ data: rows, maxPoints: 3 });
    controller.select(1, "y");
    controller.appendData([{ x: 4, y: 40 }]);
    expect(controller.getSnapshot().selection.activeIndex).toBe(0);
    expect(controller.getSnapshot().data.map((row) => row.x)).toEqual([2, 3, 4]);
    controller.appendData([{ x: 5, y: 50 }]);
    expect(controller.getSnapshot().selection.activeIndex).toBeNull();
    controller.select(0, "y");
    controller.toggleSeries("y");
    expect(controller.getSnapshot().selection.activeIndex).toBeNull();
    controller.select(100);
    expect(controller.getSnapshot().selection.activeIndex).toBeNull();
    expect(() => createChartController({ maxPoints: 0 })).toThrow(RangeError);
  });

  it("coalesces scheduled publications, flushes latest data, and cancels disposal", () => {
    const clock = manualScheduler();
    const controller = createChartController<Row>({ scheduler: clock.request });
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.appendData(rows.slice(0, 1));
    controller.appendData(rows.slice(1));
    expect(controller.getSnapshot().data).toEqual(rows);
    expect(listener).not.toHaveBeenCalled();
    clock.run();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]?.[0].snapshot.data).toEqual(rows);
    controller.select(1);
    expect(clock.pending()).toBe(true);
    controller.flush();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(clock.cancel).toHaveBeenCalledTimes(1);
    controller.clearSelection();
    controller.dispose();
    clock.run();
    controller.setData([]);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(controller.getSnapshot().data).toEqual(rows);
  });

  it("handles reentrant subscribers without sending an older snapshot after a newer one", () => {
    const controller = createChartController({ data: rows });
    const revisions: number[] = [];
    controller.subscribe(({ snapshot }) => {
      if (snapshot.revision === 1) controller.select(1);
    });
    controller.subscribe(({ snapshot }) => revisions.push(snapshot.revision));
    controller.select(0);
    expect(revisions).toEqual([1, 2]);
  });

  it("rejects invalid viewport bounds atomically", () => {
    const controller = createChartController({ data: rows });
    const previous = controller.getSnapshot();
    expect(() =>
      controller.dispatchMany([
        { type: "toggleSeries", id: "y" },
        { type: "setViewport", domain: [0, Infinity] },
      ]),
    ).toThrow(RangeError);
    expect(controller.getSnapshot()).toBe(previous);
    const start = new Date(20);
    controller.setViewport([start, new Date(10)]);
    start.setTime(100);
    expect(controller.getSnapshot().xDomain).toEqual([new Date(10), new Date(20)]);
  });
});

describe("Preact runtime binding", () => {
  it("renders existing controlled chart and resets the continuous viewport", () => {
    const controller = createChartController({ data: rows });
    const Probe = () => {
      const props = useChartControllerProps(controller, { xKey: "x", xScale: "linear" });
      return (
        <div data-domain={props.xDomain?.join(",")} data-active={props.activeIndex ?? "none"}>
          <LineChart
            {...props}
            xKey="x"
            xScale="linear"
            series={[{ key: "y", id: "y" }]}
            title="Runtime chart"
            tooltip
            showLegend
          />
        </div>
      );
    };
    expect(renderToString(<Probe />)).toContain("Runtime chart");
    const { container } = render(<Probe />);
    const root = () => container.querySelector("[data-domain]");
    expect(root()?.getAttribute("data-domain")).toBe("1,3");
    act(() => controller.setViewport([1, 2]));
    expect(root()?.getAttribute("data-domain")).toBe("1,2");
    act(() => controller.resetZoom());
    expect(root()?.getAttribute("data-domain")).toBe("1,3");
    act(() => controller.select(1));
    expect(root()?.getAttribute("data-active")).toBe("1");
    act(() => controller.setData([{ x: 10, y: 20 }]));
    expect(root()?.getAttribute("data-active")).toBe("none");
  });

  it("subscribes to a swapped controller without disposing shared state", () => {
    const a = createChartController({ data: rows });
    const b = createChartController({ data: rows.slice(0, 1) });
    const Probe = ({ controller }: { controller: typeof a }) => (
      <span>{useChartRuntimeSnapshot(controller).data.length}</span>
    );
    const { container, rerender, unmount } = render(<Probe controller={a} />);
    expect(container.textContent).toBe("3");
    rerender(<Probe controller={b} />);
    expect(container.textContent).toBe("1");
    act(() => a.setData([]));
    expect(container.textContent).toBe("1");
    unmount();
    b.appendData(rows);
    expect(b.getSnapshot().data.length).toBe(4);
  });
});
