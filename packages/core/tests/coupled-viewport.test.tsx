import { useState } from "preact/hooks";
import { fireEvent, render } from "./testing-library";
import { describe, expect, it } from "vitest";
import { AreaChartWithXBrush, LineChart, resolveFollowWindow } from "../src";
import { clampXViewportDomain, resolveSynchronizedXExtents } from "../src/charts/x-viewport";

type Row = { t: Date; y: number };

const at = (seconds: number, y: number): Row => ({
  t: new Date(Date.UTC(2024, 0, 1, 0, 0, seconds)),
  y,
});

describe("coupled brush and follow", () => {
  it("keeps a paused window and jumps to the end on resume", () => {
    const later = [at(0, 1).t, at(30, 1).t] as const;
    const paused = resolveFollowWindow({
      paused: true,
      current: [at(0, 1).t, at(5, 1).t],
      extents: later,
      span: 5_000,
      xScale: "time",
    });
    if (!paused) {
      throw new Error("paused window");
    }
    expect((paused[0] as Date).getUTCSeconds()).toBe(0);
    expect((paused[1] as Date).getUTCSeconds()).toBe(5);

    const resumed = resolveFollowWindow({
      paused: false,
      current: paused,
      extents: later,
      span: 5_000,
      xScale: "time",
    });
    if (!resumed) {
      throw new Error("resumed window");
    }
    expect((resumed[1] as Date).getUTCSeconds()).toBe(30);

    const trimmed = clampXViewportDomain(
      [at(0, 1).t, at(10, 1).t],
      [at(8, 1).t, at(30, 1).t],
      "time",
    );
    expect((trimmed[0] as Date).getTime()).toBeGreaterThanOrEqual(at(8, 1).t.getTime());
  });

  it("couples a 1s series and a 5s series that start apart", () => {
    const fine = [0, 1, 2, 3, 4, 5, 6].map((second) => at(second, second));
    const coarse = [2, 7, 12].map((second) => at(second, second));
    const extents = resolveSynchronizedXExtents(
      [
        [fine[0]!.t, fine[fine.length - 1]!.t],
        [coarse[0]!.t, coarse[coarse.length - 1]!.t],
      ],
      "time",
    );
    expect(extents?.[0]).toEqual(at(2, 0).t);
    expect(extents?.[1]).toEqual(at(6, 0).t);

    const empty = resolveSynchronizedXExtents(
      [
        [at(0, 0).t, at(1, 0).t],
        [at(10, 0).t, at(12, 0).t],
      ],
      "time",
    );
    if (!empty) {
      throw new Error("union window");
    }
    expect((empty[0] as Date).getUTCSeconds()).toBe(0);
    expect((empty[1] as Date).getUTCSeconds()).toBe(12);
    expect(fine[1]?.y).toBe(1);
    expect(coarse[0]?.y).toBe(2);
  });

  it("changes the shared window once per zoom and keeps index accessors on the original row", () => {
    const data = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((second) => at(second, second));
    const reasons: string[] = [];
    const Probe = () => {
      const [domain, setDomain] = useState<readonly [Date, Date] | undefined>([
        data[0]!.t,
        data[10]!.t,
      ]);
      return (
        <LineChart
          data={data}
          xKey="t"
          xScale="time"
          xDomain={domain}
          yAutoscale="visible"
          series={[
            {
              key: (_row, index) => index * 10,
              id: "index",
              label: "Index",
            },
          ]}
          width={640}
          height={320}
          xViewportInteraction
          onXViewportChange={(next, reason) => {
            reasons.push(reason);
            setDomain(next as [Date, Date]);
          }}
        />
      );
    };
    const { container, rerender } = render(<Probe />);
    const surface = container.querySelector("[data-kamod-chart-surface]");
    expect(surface).toBeTruthy();
    fireEvent.keyDown(surface!, { key: "ArrowRight", altKey: true });
    expect(reasons).toHaveLength(1);
    rerender(<Probe />);

    const { container: tight } = render(
      <LineChart
        data={data}
        xKey="t"
        xScale="time"
        xDomain={[data[8]!.t, data[10]!.t]}
        yAutoscale="visible"
        series={[{ key: (_row, index) => index * 10, id: "index", label: "Index" }]}
        width={640}
        height={320}
      />,
    );
    const ticks = [...tight.querySelectorAll("[data-kamod-chart-tick-value]")].map((node) =>
      Number(node.getAttribute("data-kamod-chart-tick-value")),
    );
    expect(Math.max(...ticks)).toBeGreaterThanOrEqual(80);
  });

  it("renders an area brush without replacing the line brush", () => {
    const data = [0, 1, 2, 3, 4].map((second) => at(second, second + 1));
    const { container } = render(
      <AreaChartWithXBrush
        data={data}
        xKey="t"
        xScale="time"
        xBrush
        series={[{ key: "y", id: "y", label: "Y" }]}
        width={640}
        height={320}
      />,
    );
    expect(container.querySelector("[data-kamod-chart-with-x-brush]")).toBeTruthy();
    expect(container.querySelector("[data-kamod-chart-area-series]")).toBeTruthy();
    expect(container.querySelector("[data-kamod-line-chart-with-x-brush]")).toBeNull();
  });
});
