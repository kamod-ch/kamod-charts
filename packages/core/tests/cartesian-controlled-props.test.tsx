import { fireEvent, render } from "./testing-library";
import type { ComponentChild } from "preact";
import { describe, expect, it, vi } from "vitest";
import { AreaChart, BarChart, LineChart, ScatterChart } from "../src";
import type { AreaChartProps, BarChartProps, LineChartProps, ScatterChartProps } from "../src";

interface Row {
  date: Date;
  x: number;
  label: string;
  revenue: number;
  cost: number;
}

const rows: Row[] = [
  { date: new Date("2026-01-01T00:00:00.000Z"), x: 0, label: "a", revenue: 10, cost: 4 },
  { date: new Date("2026-01-02T00:00:00.000Z"), x: 10, label: "b", revenue: 20, cost: 8 },
  { date: new Date("2026-01-03T00:00:00.000Z"), x: 100, label: "c", revenue: 100, cost: 1 },
];

const series = [
  { key: "revenue" as const, id: "revenue", label: "Revenue" },
  { key: "cost" as const, id: "cost", label: "Cost" },
];

type ChartName = "LineChart" | "AreaChart" | "BarChart" | "ScatterChart";

const chartElement = (name: ChartName, extra: Record<string, unknown> = {}): ComponentChild => {
  const props = { ...baseProps(name), ...extra };
  if (name === "LineChart") {
    return <LineChart {...(props as unknown as LineChartProps<Row>)} />;
  }
  if (name === "AreaChart") {
    return <AreaChart {...(props as unknown as AreaChartProps<Row>)} />;
  }
  if (name === "BarChart") {
    return <BarChart {...(props as unknown as BarChartProps<Row>)} />;
  }
  return <ScatterChart {...(props as unknown as ScatterChartProps<Row>)} />;
};

const baseProps = (name: ChartName): Record<string, unknown> => {
  if (name === "BarChart") {
    return {
      data: rows,
      xKey: "label",
      xScale: "band",
      series,
      width: 640,
      height: 320,
      showLegend: true,
    };
  }
  if (name === "ScatterChart") {
    return {
      data: rows,
      xKey: "x",
      xScale: "linear",
      series,
      width: 640,
      height: 320,
      showLegend: true,
    };
  }
  return {
    data: rows,
    xKey: "date",
    xScale: "time",
    series,
    width: 640,
    height: 320,
    showLegend: true,
  };
};

const renderChart = (name: ChartName, extra: Record<string, unknown> = {}) =>
  render(chartElement(name, extra));

const legendButton = (container: ParentNode, label: string) => {
  const button = [...container.querySelectorAll("button")].find((node) =>
    node.textContent?.includes(label),
  );
  if (!button) {
    throw new Error(`expected legend button ${label}`);
  }
  return button;
};

describe.each(["LineChart", "AreaChart", "BarChart", "ScatterChart"] as const)(
  "%s controlled props",
  (name) => {
    it("applies hiddenSeriesIds without a callback", () => {
      const onHiddenSeriesChange = vi.fn();
      const { container } = renderChart(name, {
        hiddenSeriesIds: ["revenue"],
        onHiddenSeriesChange,
      });
      expect(container.querySelector('[data-kamod-chart-series-id="revenue"]')).toBeNull();
      expect(container.querySelector('[data-kamod-chart-series-id="cost"]')).not.toBeNull();
      expect(onHiddenSeriesChange).not.toHaveBeenCalled();
    });

    it("proposes one legend change and lets a controlled parent discard it", () => {
      const onHiddenSeriesChange = vi.fn();
      const { container } = renderChart(name, {
        hiddenSeriesIds: [],
        onHiddenSeriesChange,
      });
      fireEvent.click(legendButton(container, "Revenue"));
      expect(onHiddenSeriesChange).toHaveBeenCalledTimes(1);
      expect(onHiddenSeriesChange).toHaveBeenCalledWith(["revenue"]);
      expect(container.querySelector('[data-kamod-chart-series-id="revenue"]')).not.toBeNull();
    });

    it("hides a series after an uncontrolled legend toggle", () => {
      const onHiddenSeriesChange = vi.fn();
      const { container } = renderChart(name, { onHiddenSeriesChange });
      fireEvent.click(legendButton(container, "Revenue"));
      expect(onHiddenSeriesChange).toHaveBeenCalledTimes(1);
      expect(container.querySelector('[data-kamod-chart-series-id="revenue"]')).toBeNull();
    });

    it("does not toggle a locked legend", () => {
      const onHiddenSeriesChange = vi.fn();
      const { container } = renderChart(name, {
        legend: { interactive: false },
        onHiddenSeriesChange,
      });
      fireEvent.click(legendButton(container, "Revenue"));
      expect(onHiddenSeriesChange).not.toHaveBeenCalled();
      expect(container.querySelector('[data-kamod-chart-series-id="revenue"]')).not.toBeNull();
    });

    it("accepts an external activeIndex without a callback", () => {
      const onActiveChange = vi.fn();
      const view = renderChart(name, { activeIndex: 0, onActiveChange });
      view.rerender(chartElement(name, { activeIndex: 1, onActiveChange }));
      expect(onActiveChange).not.toHaveBeenCalled();
    });

    it("proposes one keyboard selection and keeps a discarded null", () => {
      const onActiveChange = vi.fn();
      const { container } = renderChart(name, {
        activeIndex: null,
        onActiveChange,
        tooltip: true,
      });
      const surface = container.querySelector("[data-kamod-chart-surface]");
      if (!surface) {
        throw new Error("expected chart surface");
      }
      fireEvent.keyDown(surface, { key: "ArrowRight" });
      expect(onActiveChange).toHaveBeenCalledTimes(1);
      expect(container.querySelector("[data-kamod-chart-tooltip]")).toBeNull();
    });

    it("renders empty data", () => {
      const { container } = renderChart(name, {
        data: [],
        emptyContent: "No rows",
      });
      expect(container.textContent).toContain("No rows");
    });

    it("renders plot foreground", () => {
      const { container } = renderChart(name, {
        plotForeground: <g data-testid="plot-foreground" />,
      });
      expect(container.querySelector("[data-testid=plot-foreground]")).not.toBeNull();
    });

    it("omits the active series when that series is hidden", () => {
      const { container } = renderChart(name, {
        activeIndex: 0,
        hiddenSeriesIds: ["revenue"],
      });
      expect(container.querySelector('[data-kamod-chart-series-id="revenue"]')).toBeNull();
      expect(container.querySelector('[data-kamod-chart-series-id="cost"]')).not.toBeNull();
    });

    it("keeps function-accessor ids after a series is filtered out", () => {
      const { container } = renderChart(name, {
        series: [
          { key: (row: Row) => row.revenue, label: "Revenue" },
          { key: (row: Row) => row.cost, label: "Cost" },
        ],
        hiddenSeriesIds: ["series-0"],
      });
      expect(container.querySelector('[data-kamod-chart-series-id="series-0"]')).toBeNull();
      expect(container.querySelector('[data-kamod-chart-series-id="series-1"]')).not.toBeNull();
    });
  },
);

describe("continuous viewport contract", () => {
  it("warns when a categorical chart is given a continuous window", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    renderChart("LineChart", { xScale: "band", xKey: "label", xDomain: [0, 1] });
    renderChart("BarChart", { xDomain: [0, 1], yAutoscale: "visible" });
    renderChart("ScatterChart", { xScale: "point", xDomain: [0, 1] });
    const messages = warn.mock.calls.map((call) => String(call[0]));
    expect(
      messages.some((message) => message.includes("LineChart") && message.includes("band")),
    ).toBe(true);
    expect(
      messages.some((message) => message.includes("BarChart") && message.includes("band")),
    ).toBe(true);
    expect(
      messages.some((message) => message.includes("ScatterChart") && message.includes("point")),
    ).toBe(true);
    warn.mockRestore();
  });

  it("threads a linear window through scatter marks and gestures", () => {
    const { container } = render(
      <ScatterChart
        data={rows}
        xKey="x"
        xScale="linear"
        xDomain={[0, 10]}
        yAutoscale="visible"
        xViewportInteraction
        series={[{ key: "revenue", id: "revenue" }]}
        width={640}
        height={320}
      />,
    );
    const xs = [...container.querySelectorAll("circle")].map((circle) =>
      Number(circle.getAttribute("cx")),
    );
    expect(Math.max(...xs)).toBeGreaterThan(1000);
    expect(container.querySelector("[data-kamod-chart-viewport-interactive]")).not.toBeNull();
    expect(container.textContent).not.toContain("100");
  });
});
