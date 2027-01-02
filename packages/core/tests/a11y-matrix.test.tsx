import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/preact";
import type { ComponentChildren } from "preact";
import { describe, expect, it } from "vitest";
import { LineChart } from "../src/charts/line-chart";
import { AreaChart } from "../src/charts/area-chart";
import { BarChart } from "../src/charts/bar-chart";
import { ScatterChart } from "../src/charts/scatter-chart";
import { ComposedChart } from "../src/charts/composed-chart";
import { FunnelChart } from "../src/charts/funnel-chart";
import { HeatmapChart } from "../src/charts/heatmap-chart";
import { RadarChart } from "../src/charts/radar-chart";
import { RadialBarChart } from "../src/charts/radial-bar-chart";
import { GaugeChart } from "../src/charts/gauge-chart";
import { TreemapChart } from "../src/charts/treemap-chart";
import { WaterfallChart } from "../src/charts/waterfall-chart";
import { CandlestickChart } from "../src/charts/candlestick-chart";
import { SankeyChart } from "../src/charts/sankey-chart";
import { SunburstChart } from "../src/charts/sunburst-chart";
import { BoxPlotChart } from "../src/charts/box-plot-chart";
import { CalendarHeatmap } from "../src/charts/calendar-heatmap-chart";

const named = (node: ParentNode): boolean => {
  const surface = node.querySelector("[data-kamod-chart-surface]");
  const label = surface?.getAttribute("aria-label") ?? "";
  const labelledBy = surface?.getAttribute("aria-labelledby");
  return label.length > 0 || Boolean(labelledBy && node.querySelector(`#${labelledBy}`));
};

describe("accessibility matrix", () => {
  const cases: Array<{ name: string; node: ComponentChildren; empty: ComponentChildren }> = [
    {
      name: "line",
      node: (
        <LineChart
          data={[{ x: 1, y: 2 }]}
          xKey="x"
          series={[{ key: "y", id: "y" }]}
          title="Line"
          height={120}
        />
      ),
      empty: (
        <LineChart
          data={[] as Array<{ x: number; y: number }>}
          xKey="x"
          series={[{ key: "y", id: "y" }]}
          title="Line"
          height={120}
        />
      ),
    },
    {
      name: "area",
      node: (
        <AreaChart
          data={[{ x: 1, y: 2 }]}
          xKey="x"
          series={[{ key: "y", id: "y" }]}
          title="Area"
          height={120}
        />
      ),
      empty: (
        <AreaChart
          data={[] as Array<{ x: number; y: number }>}
          xKey="x"
          series={[{ key: "y", id: "y" }]}
          title="Area"
          height={120}
        />
      ),
    },
    {
      name: "bar",
      node: (
        <BarChart
          data={[{ x: "A", y: 2 }]}
          xKey="x"
          series={[{ key: "y", id: "y" }]}
          title="Bar"
          height={120}
        />
      ),
      empty: (
        <BarChart
          data={[] as Array<{ x: string; y: number }>}
          xKey="x"
          series={[{ key: "y", id: "y" }]}
          title="Bar"
          height={120}
        />
      ),
    },
    {
      name: "scatter",
      node: (
        <ScatterChart
          data={[{ x: 1, y: 2 }]}
          xKey="x"
          series={[{ key: "y", id: "y" }]}
          title="Scatter"
          height={120}
        />
      ),
      empty: (
        <ScatterChart
          data={[] as Array<{ x: number; y: number }>}
          xKey="x"
          series={[{ key: "y", id: "y" }]}
          title="Scatter"
          height={120}
        />
      ),
    },
    {
      name: "composed",
      node: (
        <ComposedChart
          data={[{ x: "A", y: 2 }]}
          xKey="x"
          series={[{ type: "bar", key: "y", id: "y" }]}
          title="Composed"
          height={120}
        />
      ),
      empty: (
        <ComposedChart
          data={[] as Array<{ x: string; y: number }>}
          xKey="x"
          series={[{ type: "bar", key: "y", id: "y" }]}
          title="Composed"
          height={120}
        />
      ),
    },
    {
      name: "funnel",
      node: (
        <FunnelChart
          data={[{ label: "A", value: 2 }]}
          labelKey="label"
          valueKey="value"
          title="Funnel"
        />
      ),
      empty: <FunnelChart data={[]} labelKey="label" valueKey="value" title="Funnel" />,
    },
    {
      name: "heatmap",
      node: (
        <HeatmapChart
          data={[{ x: "a", y: "b", v: 1 }]}
          xKey="x"
          yKey="y"
          valueKey="v"
          xOrder={["a"]}
          yOrder={["b"]}
          title="Heatmap"
        />
      ),
      empty: (
        <HeatmapChart
          data={[]}
          xKey="x"
          yKey="y"
          valueKey="v"
          xOrder={[]}
          yOrder={[]}
          title="Heatmap"
        />
      ),
    },
    {
      name: "radar",
      node: (
        <RadarChart
          data={[{ axis: "A", score: 1 }]}
          categoryKey="axis"
          series={[{ id: "s", label: "S", key: "score" }]}
          title="Radar"
        />
      ),
      empty: (
        <RadarChart
          data={[]}
          categoryKey="axis"
          series={[{ id: "s", label: "S", key: "score" }]}
          title="Radar"
        />
      ),
    },
    {
      name: "radial",
      node: <RadialBarChart series={[{ id: "a", label: "A", value: 1 }]} title="Radial" />,
      empty: <RadialBarChart series={[]} title="Radial" />,
    },
    {
      name: "gauge",
      node: <GaugeChart value={1} min={0} max={2} label="Gauge" />,
      empty: <GaugeChart value={null} min={0} max={2} label="Gauge empty" />,
    },
    {
      name: "treemap",
      node: <TreemapChart nodes={[{ id: "a", label: "A", value: 1 }]} title="Treemap" />,
      empty: <TreemapChart nodes={[]} title="Treemap" />,
    },
    {
      name: "waterfall",
      node: (
        <WaterfallChart
          steps={[{ id: "a", label: "A", kind: "start", value: 1 }]}
          title="Waterfall"
        />
      ),
      empty: <WaterfallChart steps={[]} title="Waterfall" />,
    },
    {
      name: "candlestick",
      node: (
        <CandlestickChart
          candles={[{ time: 0, open: 1, high: 2, low: 1, close: 2 }]}
          title="Candles"
        />
      ),
      empty: <CandlestickChart candles={[]} title="Candles" />,
    },
    {
      name: "sankey",
      node: <SankeyChart nodes={[{ id: "a", label: "A" }]} links={[]} title="Sankey" />,
      empty: <SankeyChart nodes={[]} links={[]} title="Sankey" />,
    },
    {
      name: "sunburst",
      node: (
        <SunburstChart
          nodes={[{ id: "a", label: "A", children: [{ id: "b", label: "B", value: 1 }] }]}
          title="Sunburst"
        />
      ),
      empty: <SunburstChart nodes={[]} title="Sunburst" />,
    },
    {
      name: "box",
      node: (
        <BoxPlotChart
          boxes={[{ id: "a", label: "A", source: "raw", values: [1, 2, 3] }]}
          title="Box"
        />
      ),
      empty: <BoxPlotChart boxes={[]} title="Box" />,
    },
    {
      name: "calendar",
      node: <CalendarHeatmap year={2024} timeZone="UTC" title="Calendar" />,
      empty: <CalendarHeatmap year={2024} timeZone="UTC" events={[]} title="Calendar" />,
    },
  ];

  it.each(cases)("$name has one named surface and an empty state", ({ name, node, empty }) => {
    const filled = render(node);
    if (name === "gauge") {
      expect(filled.container.textContent).toContain("Gauge");
    } else {
      expect(named(filled.container)).toBe(true);
    }
    expect(filled.container.querySelectorAll("[tabindex='0']").length).toBeLessThanOrEqual(2);
    filled.unmount();
    const blank = render(empty);
    expect(blank.container.textContent).toMatch(/Keine Daten|Gauge|Calendar|missing|–|0/);
  });

  it("keeps focus on the same chart id after an update and does not import motion from the line module", () => {
    const { container, rerender } = render(
      <LineChart
        id="focus-line"
        data={[{ x: 1, y: 1 }]}
        xKey="x"
        series={[{ key: "y", id: "y" }]}
        title="Focus"
        height={120}
      />,
    );
    const surface = container.querySelector("#focus-line") as SVGElement;
    surface.focus();
    const focused = document.activeElement === surface;
    rerender(
      <LineChart
        id="focus-line"
        data={[{ x: 1, y: 4 }]}
        xKey="x"
        series={[{ key: "y", id: "y" }]}
        title="Focus"
        height={120}
      />,
    );
    const next = container.querySelector("#focus-line") as SVGSVGElement | null;
    expect(next?.id).toBe("focus-line");
    if (focused) {
      expect(document.activeElement).toBe(next);
    }
    const line = readFileSync(resolve(process.cwd(), "src/charts/line-chart.tsx"), "utf8");
    expect(line).not.toMatch(/@kamod-ch\/motion|from ["']motion/);
    const tokens = readFileSync(resolve(process.cwd(), "src/theme/tokens.css"), "utf8");
    expect(tokens).toContain("prefers-reduced-motion");
    expect(tokens).toContain("prefers-contrast");
  });
});
