import { describe, expect, it } from "vitest";
import { useState } from "preact/hooks";
import { fireEvent, render } from "./testing-library";
import { ScatterChart, type CartesianTooltipOptions } from "../src";

const start = Date.UTC(2024, 0, 1);
const rows = Array.from({ length: 100 }, (_, i) => ({
  t: start + i * 3_600_000,
  a: i % 5,
  c: i % 7,
}));
const tooltip: CartesianTooltipOptions<(typeof rows)[number]> = {
  mode: "nearest",
  render: ({ index, datum }) => (
    <span data-probe-tooltip-index={index}>{`Sample ${index}: ${datum.a.toFixed(2)}`}</span>
  ),
};
const Chart = () => {
  const [activeIndex, setActive] = useState<number | null>(null);
  return (
    <>
      <button onClick={() => setActive(75)} data-select="">
        Select
      </button>
      <button onClick={() => setActive(null)} data-reset="">
        Reset
      </button>
      <ScatterChart
        width={960}
        height={320}
        margin={{ top: 16, right: 16, bottom: 32, left: 48 }}
        data={rows}
        xKey="t"
        xScale="time"
        xDomain={[new Date(start), new Date(rows.at(-1)!.t)]}
        yDomain={[-20, 60]}
        series={[
          { key: "a", id: "a" },
          { key: "c", id: "c" },
        ]}
        activeIndex={activeIndex}
        tooltip={tooltip}
        pointRadius={3}
        animate={false}
        clipPlotArea
        title="Comparison fixture"
      />
    </>
  );
};
describe("controlled dense scatter comparison contract", () => {
  it("renders all marks and an exact selected tooltip with fixed plot dimensions", () => {
    const { container } = render(<Chart />);
    const root = container as HTMLElement;
    const surface = root.querySelector("[data-kamod-chart-surface]")!;
    expect(surface.getAttribute("data-kamod-plot-width")).toBe("896");
    expect(surface.getAttribute("data-kamod-plot-height")).toBe("272");
    expect(root.querySelectorAll("[data-kamod-chart-scatter-series] > circle")).toHaveLength(200);
    fireEvent.click(root.querySelector("[data-select]")!);
    expect(root.querySelector('[data-probe-tooltip-index="75"]')?.textContent).toBe(
      "Sample 75: 0.00",
    );
    expect(
      root.querySelectorAll(
        '[data-kamod-chart-scatter-series] circle[data-kamod-chart-active="true"]',
      ),
    ).toHaveLength(1);
    fireEvent.click(root.querySelector("[data-reset]")!);
    expect(root.querySelector("[data-probe-tooltip-index]")).toBeNull();
  });
});
