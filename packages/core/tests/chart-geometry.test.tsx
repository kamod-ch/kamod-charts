import { act, fireEvent, render } from "./testing-library";
import renderToString from "preact-render-to-string";
import { describe, expect, it, vi } from "vitest";
import { AreaChart, BarChart, LineChart, ScatterChart } from "../src";
import { calculatePlotArea, normalizeMargin } from "../src/core/chart-layout";
import { ResponsiveContainer } from "../src/core/responsive-container";

const points = [
  { x: 0, y: 1 },
  { x: 1, y: 2 },
  { x: 2, y: 3 },
];

const series = [{ key: "y" as const, id: "y", label: "Y" }];

const requireSurface = (container: ParentNode) => {
  const surface = container.querySelector("svg");
  if (!(surface instanceof SVGSVGElement)) {
    throw new Error("expected chart surface");
  }
  return surface;
};

const tooltipLabel = (container: ParentNode) =>
  container.querySelector("[data-kamod-chart-tooltip-label]")?.textContent ?? "";

describe("chart geometry", () => {
  it("stamps one plot rect and selects the right edge after a narrow width", () => {
    const margin = { top: 8, right: 24, bottom: 12, left: 80 };
    const { container } = render(
      <LineChart
        data={points}
        xKey="x"
        xScale="linear"
        series={series}
        width={320}
        height={200}
        margin={margin}
        tooltip
        title="Geometry"
      />,
    );
    const surface = requireSurface(container);
    const plot = calculatePlotArea({ width: 320, height: 200 }, normalizeMargin(margin));
    expect(surface.getAttribute("viewBox")).toBe("0 0 320 200");
    expect(surface.getAttribute("data-kamod-plot-width")).toBe(String(plot.width));
    expect(surface.getAttribute("data-kamod-plot-x")).toBe(String(plot.x));
    expect(container.innerHTML).not.toContain("NaN");

    Object.defineProperty(surface, "getBoundingClientRect", {
      configurable: true,
      value: () => ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 160,
        bottom: 100,
        width: 160,
        height: 100,
        toJSON: () => ({}),
      }),
    });
    fireEvent.pointerMove(surface, {
      clientX: (plot.x + plot.width - 0.5) / 2,
      clientY: (plot.y + plot.height / 2) / 2,
    });
    expect(tooltipLabel(container)).toBe("2");

    fireEvent.keyDown(surface, { key: "Escape" });
    fireEvent.keyDown(surface, { key: "ArrowLeft" });
    expect(tooltipLabel(container)).toBe("0");
    fireEvent.keyDown(surface, { key: "ArrowRight" });
    expect(tooltipLabel(container)).toBe("1");
    fireEvent.keyDown(surface, { key: "ArrowRight" });
    expect(tooltipLabel(container)).toBe("2");
  });

  it("renders a deterministic server svg without NaN", () => {
    const html = renderToString(
      <LineChart
        data={points}
        xKey="x"
        xScale="linear"
        series={series}
        initialWidth={640}
        height={240}
        title="Server"
      />,
    );
    expect(html).toContain('viewBox="0 0 640 240"');
    expect(html).not.toContain("NaN");
  });

  it("keeps a zero-width chart finite", () => {
    const { container } = render(
      <AreaChart
        data={points}
        xKey="x"
        xScale="linear"
        series={series}
        width={0}
        height={180}
        title="Empty width"
      />,
    );
    const surface = requireSurface(container);
    expect(surface.getAttribute("data-kamod-plot-width")).toBe("0");
    expect(container.innerHTML).not.toContain("NaN");
  });

  it("uses the aspect ratio for the stamped height", () => {
    const { container } = render(
      <ScatterChart
        data={points}
        xKey="x"
        xScale="linear"
        series={series}
        width={320}
        aspectRatio={2}
        tooltip
        title="Scatter"
      />,
    );
    const surface = requireSurface(container);
    expect(surface.getAttribute("viewBox")).toBe("0 0 320 160");
    const plotWidth = Number(surface.getAttribute("data-kamod-plot-width"));
    const plotX = Number(surface.getAttribute("data-kamod-plot-x"));
    const plotY = Number(surface.getAttribute("data-kamod-plot-y"));
    const plotHeight = Number(surface.getAttribute("data-kamod-plot-height"));
    Object.defineProperty(surface, "getBoundingClientRect", {
      configurable: true,
      value: () => ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 320,
        bottom: 160,
        width: 320,
        height: 160,
        toJSON: () => ({}),
      }),
    });
    fireEvent.pointerMove(surface, {
      clientX: plotX + plotWidth - 1,
      clientY: plotY + plotHeight / 2,
    });
    expect(tooltipLabel(container)).toBe("2");
  });

  it("selects the last horizontal bar from the stamped plot", () => {
    const { container } = render(
      <BarChart
        data={points}
        xKey="x"
        series={series}
        width={320}
        height={200}
        orientation="horizontal"
        margin={{ top: 10, right: 10, bottom: 10, left: 40 }}
        tooltip={{ mode: "axis" }}
        title="Bars"
      />,
    );
    const surface = requireSurface(container);
    const plotWidth = Number(surface.getAttribute("data-kamod-plot-width"));
    const plotHeight = Number(surface.getAttribute("data-kamod-plot-height"));
    const plotX = Number(surface.getAttribute("data-kamod-plot-x"));
    const plotY = Number(surface.getAttribute("data-kamod-plot-y"));
    expect(plotWidth).toBe(320 - 50);
    Object.defineProperty(surface, "getBoundingClientRect", {
      configurable: true,
      value: () => ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 320,
        bottom: 200,
        width: 320,
        height: 200,
        toJSON: () => ({}),
      }),
    });
    fireEvent.pointerMove(surface, {
      clientX: plotX + plotWidth / 2,
      clientY: plotY + plotHeight - 1,
    });
    expect(tooltipLabel(container)).toBe("2");
  });

  it("does not render again when the observer reports the same width", async () => {
    const callbacks: ResizeObserverCallback[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: ResizeObserverCallback) {
          callbacks.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", () => undefined);
    let renders = 0;
    render(
      <ResponsiveContainer initialWidth={640} responsive>
        {() => {
          renders += 1;
          return <span>width</span>;
        }}
      </ResponsiveContainer>,
    );
    const baseline = renders;
    const entry = { contentRect: { width: 320 } } as ResizeObserverEntry;
    await act(async () => {
      callbacks[0]?.([entry], {} as ResizeObserver);
      callbacks[0]?.([entry], {} as ResizeObserver);
    });
    expect(renders).toBe(baseline + 1);
    vi.unstubAllGlobals();
  });
});
