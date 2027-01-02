import { describe, expect, it, vi } from "vitest";
import { render as renderToString } from "preact-render-to-string";
import { act, fireEvent, render } from "./testing-library";
import {
  createChartGroup,
  createChartGroupXIndex,
  inferChartGroupDomain,
  mergeChartGroupDomains,
  toChartGroupViewport,
  useChartGroupProps,
} from "../src/runtime";
import { LineChart } from "../src/charts/line-chart";
import { MultiPaneChart, type MultiPaneChartPane } from "../src/charts/multi-pane-chart";

type Row = { x: number; value: number };
const fine: Row[] = [0, 2, 4, 6, 8, 10].map((x) => ({ x, value: x * 2 }));
const coarse: Row[] = [2, 7, 12].map((x) => ({ x, value: x * 3 }));
const series = [{ key: "value", id: "v" }] as const;

describe("group X indexes", () => {
  it("matches different sampling, preserves original indices, and rejects distant and out-of-range points", () => {
    const index = createChartGroupXIndex(
      [{ x: 10 }, { x: 0 }, { x: 10 }, { x: NaN }],
      "x",
      "linear",
    );
    expect(index.domain).toEqual([0, 10]);
    expect(index.find(5)).toBe(0); // equal distance: earliest original row
    expect(index.find(10)).toBe(0); // duplicate X: earliest row
    expect(index.find(5, 4)).toBeNull();
    expect(index.find(-1)).toBeNull();
    expect(index.find(11)).toBeNull();
    expect(index.valueAt(3)).toBeNull();
    expect(index.find(NaN)).toBeNull();
    expect(inferChartGroupDomain(fine, "x", "linear")).toEqual([0, 10]);
    expect(mergeChartGroupDomains([undefined, index.domain, [7, 13]])).toEqual([0, 13]);
  });

  it("keeps categorical keys, time, and invalid data distinct", () => {
    const categories = createChartGroupXIndex(
      [{ x: "2026" }, { x: "2025" }, { x: 2026 }],
      "x",
      "band",
    );
    expect(categories.find("2026")).toBe(0);
    expect(categories.find("2024")).toBeNull();
    const times = createChartGroupXIndex(
      [{ x: new Date(1_000) }, { x: 2_000 }, { x: new Date(NaN) }],
      "x",
      "time",
    );
    expect(times.find(1_600, 500)).toBe(1);
    expect(times.find(1_600, 300)).toBeNull();
    expect(times.domain).toEqual([1_000, 2_000]);
  });
});

describe("group state", () => {
  it("owns one viewport, preserves span, resets across unequal ranges, and suppresses no-op publications", () => {
    const group = createChartGroup({ xScale: "linear", fullDomain: [0, 12] });
    const listener = vi.fn();
    group.subscribe(listener);
    group.setViewport([20, 25]);
    expect(group.getSnapshot().xDomain).toEqual([7, 12]);
    group.setViewport([20, 25]);
    expect(listener).toHaveBeenCalledTimes(1);
    const domain = group.getSnapshot().xDomain;
    group.select(5);
    expect(group.getSnapshot().xDomain).toBe(domain);
    group.setFullDomain([0, 30]);
    expect(group.getSnapshot().xDomain).toEqual([20, 25]);
    group.resetZoom();
    expect(group.getSnapshot()).toMatchObject({ xDomain: [0, 30], zoomed: false });
    expect(() => group.setViewport([0, Infinity])).toThrow(RangeError);
    group.dispose();
    group.setViewport([1, 2]);
    expect(group.getSnapshot().xDomain).toEqual([0, 30]);
  });

  it("ignores stale source clears; serializes time bounds; orders reentrant publications", () => {
    const date = new Date(10);
    const group = createChartGroup({ xScale: "time", fullDomain: [date, new Date(100)] });
    date.setTime(200);
    expect(group.getSnapshot().fullDomain).toEqual([10, 100]);
    const revisions: number[] = [];
    group.subscribe(({ activeX }) => {
      if (activeX === 20) group.select(new Date(30), "b");
    });
    group.subscribe(({ revision }) => revisions.push(revision));
    group.select(new Date(20), "a");
    group.clearSelection("a");
    expect(group.getSnapshot()).toMatchObject({ activeX: 30, sourceId: "b" });
    expect(revisions).toEqual([1, 2]);
    group.clearSelection("b");
    expect(group.getSnapshot().activeX).toBeNull();
    expect(toChartGroupViewport(group.getSnapshot().xDomain, "time")).toEqual([
      new Date(10),
      new Date(100),
    ]);
    expect(() => createChartGroup({ xScale: "point", fullDomain: [0, 1] })).toThrow(RangeError);
  });
});

describe("Preact group binding", () => {
  it("maps selection by X, does not echo peer changes, clears by ownership and respects viewport", () => {
    const group = createChartGroup({ xScale: "linear", fullDomain: [0, 12] });
    const onChange = vi.fn();
    const Member = ({ id, data }: { id: string; data: Row[] }) => {
      const props = useChartGroupProps(group, {
        id,
        data,
        xKey: "x",
        maxDistance: 2,
        zoom: true,
        onActiveChange: onChange,
      });
      return (
        <div
          data-member={id}
          data-active={props.activeIndex ?? "none"}
          data-domain={props.xDomain?.join(",")}
        >
          <button
            data-pick={id}
            onClick={() =>
              props.onActiveChange({ activeIndex: 2, activeSeriesId: null, source: "pointer" })
            }
          >
            Pick
          </button>
          <button
            data-clear={id}
            onClick={() =>
              props.onActiveChange({ activeIndex: null, activeSeriesId: null, source: "pointer" })
            }
          >
            Clear
          </button>
          <LineChart {...props} series={series} width={500} title={id} tooltip />
        </div>
      );
    };
    const { container, unmount } = render(
      <>
        <Member id="a" data={fine} />
        <Member id="b" data={coarse} />
      </>,
    );
    const active = (id: string) =>
      container.querySelector(`[data-member="${id}"]`)?.getAttribute("data-active");
    fireEvent.click(container.querySelector('[data-pick="a"]')!);
    expect(active("a")).toBe("2");
    expect(active("b")).toBe("0");
    expect(onChange).toHaveBeenCalledTimes(1);
    fireEvent.click(container.querySelector('[data-clear="b"]')!);
    expect(active("a")).toBe("2");
    act(() => group.setViewport([3, 8]));
    expect(active("b")).toBe("none"); // nearest X=2 is outside view
    act(() => group.resetZoom());
    expect(active("b")).toBe("0");
    fireEvent.click(container.querySelector('[data-clear="a"]')!);
    expect(active("b")).toBe("none");
    unmount();
    group.select(4);
    expect(group.getSnapshot().activeX).toBe(4);
  });
});

describe("multi-pane layout", () => {
  const panes: readonly MultiPaneChartPane<Row>[] = [
    {
      id: "fine",
      type: "line",
      props: { title: "Fine", data: fine, xKey: "x", series, height: 160, tooltip: true },
    },
    {
      id: "coarse",
      type: "area",
      props: { title: "Coarse", data: coarse, xKey: "x", series, height: 200, tooltip: true },
    },
  ];
  const tickText = (element: Element) =>
    element.querySelector("[data-kamod-chart-x-axis]")?.textContent;
  it("SSR renders distinct native charts, same width, shared axis, and unique ids", () => {
    const html = renderToString(
      <MultiPaneChart
        title="Two metrics"
        panes={panes}
        xScale="linear"
        initialWidth={600}
        margin={{ left: 64 }}
      />,
    );
    expect(html).toContain('aria-label="Two metrics"');
    expect(html.match(/data-kamod-chart-surface/g)).toHaveLength(2);
    expect(html.match(/width="600"/g)?.length).toBeGreaterThanOrEqual(2);
    expect(html).not.toMatch(/NaN|Infinity/);
    const { container } = render(
      <MultiPaneChart
        title="Two metrics"
        panes={panes}
        xScale="linear"
        initialWidth={600}
        margin={{ left: 64 }}
      />,
    );
    const surfaces = Array.from(
      (container as HTMLElement).querySelectorAll("[data-kamod-chart-surface]"),
    );
    expect(surfaces.map((surface) => surface.getAttribute("data-kamod-plot-x"))).toEqual([
      "64",
      "64",
    ]);
    expect(surfaces[0]?.getAttribute("data-kamod-plot-width")).toBe(
      surfaces[1]?.getAttribute("data-kamod-plot-width"),
    );
    expect(tickText(surfaces[0]!)).toBe(tickText(surfaces[1]!));
    expect(surfaces[0]?.id).not.toBe(surfaces[1]?.id);
    const initialTicks = tickText(surfaces[0]!);
    fireEvent.keyDown(surfaces[1]!, { key: "=", altKey: true });
    expect(tickText(surfaces[0]!)).toBe(tickText(surfaces[1]!));
    expect(tickText(surfaces[0]!)).not.toBe(initialTicks);
    fireEvent.keyDown(surfaces[0]!, { key: "r" });
    expect(tickText(surfaces[1]!)).toBe(initialTicks);
  });

  it("measures the shared width with one observer and resizes both panes", () => {
    const observers: ResizeObserverCallback[] = [];
    const disconnectSpy = vi.fn();
    class Observer {
      constructor(callback: ResizeObserverCallback) {
        observers.push(callback);
      }
      observe() {}
      disconnect() {
        disconnectSpy();
      }
    }
    vi.stubGlobal("ResizeObserver", Observer);
    try {
      const { container, unmount } = render(
        <MultiPaneChart title="Resizable" panes={panes} xScale="linear" initialWidth={600} />,
      );
      const widths = () =>
        Array.from(
          (container as HTMLElement).querySelectorAll("[data-kamod-chart-surface]"),
          (svg) => svg.getAttribute("width"),
        );
      expect(observers).toHaveLength(1);
      expect(widths()).toEqual(["600", "600"]);
      act(() =>
        observers[0]!(
          [{ contentRect: { width: 480 } } as ResizeObserverEntry],
          {} as ResizeObserver,
        ),
      );
      expect(widths()).toEqual(["480", "480"]);
      act(() =>
        observers[0]!([{ contentRect: { width: 0 } } as ResizeObserverEntry], {} as ResizeObserver),
      );
      expect(widths()).toEqual(["480", "480"]);
      act(() => unmount());
      expect(disconnectSpy).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("renders empty group and rejects duplicate pane ids", () => {
    const html = renderToString(<MultiPaneChart title="Empty" panes={[]} xScale="time" />);
    expect(html).toContain("No chart panes");
    expect(() =>
      renderToString(
        <MultiPaneChart title="Duplicate" panes={[panes[0]!, panes[0]!]} xScale="linear" />,
      ),
    ).toThrow("unique");
  });
});
