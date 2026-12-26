/** @jsxImportSource preact */
import { useEffect } from "preact/hooks";
import { describe, expect, it } from "vitest";
import { createMonitoringSimulation } from "../../docs/lib/monitoring-simulation";
import { useTimeSeriesBuffer } from "../src";
import { render } from "./testing-library";

describe("monitoring clock", () => {
  it("simulates 20 minutes with a gap, a late sample, and a peak", () => {
    const simulation = createMonitoringSimulation({
      seed: 7,
      outageStartTick: 60,
      outageEndTick: 90,
      peakTick: 200,
      lateTick: 400,
    });
    const rows = simulation.bootstrap(20 * 60);
    expect(rows).toHaveLength(1_200);
    expect(rows[60]?.cpuPercent).toBeNull();
    expect(rows[89]?.cpuPercent).toBeNull();
    expect(rows[90]?.cpuPercent).not.toBeNull();
    expect(rows[200]?.cpuPercent).toBe(99);
    expect(rows[400]!.t.getTime()).toBe(rows[399]!.t.getTime() - 1_000);
    expect(rows[0]!.ramBytes).toBeGreaterThan(0);
  });

  it("keeps the buffer inside its capacity", () => {
    const simulation = createMonitoringSimulation({ seed: 3 });
    const Probe = () => {
      const stream = useTimeSeriesBuffer({
        capacity: 100,
        readTime: (row: { t: Date }) => row.t.getTime(),
      });
      useEffect(() => {
        stream.append(simulation.bootstrap(250));
      }, [simulation, stream]);
      return (
        <p data-count={stream.view.data.length} data-truncated={String(stream.historyTruncated)} />
      );
    };
    const { container } = render(<Probe />);
    const count = Number(container.querySelector("p")?.getAttribute("data-count"));
    expect(count).toBeLessThanOrEqual(100);
    expect(count).toBeGreaterThan(0);
  });
});
