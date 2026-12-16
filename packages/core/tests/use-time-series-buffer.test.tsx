import { render } from "@testing-library/preact";
import { renderToString } from "preact-render-to-string";
import { act } from "preact/test-utils";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  useTimeSeriesBuffer,
  type TimeSeriesVisualScheduler,
  type UseTimeSeriesBufferOptions,
} from "../src/streaming/use-time-series-buffer";

type Row = { t: number; v: number };

interface ManualScheduler extends TimeSeriesVisualScheduler {
  advance: (ms: number) => void;
  fireNextEarly: () => void;
  pending: number;
}

const createManualScheduler = (): ManualScheduler => {
  let now = 0;
  let nextId = 1;
  const jobs: Array<{ id: number; due: number; run: () => void }> = [];
  return {
    now: () => now,
    pending: 0,
    request(run, delayMs) {
      const id = nextId++;
      jobs.push({ id, due: now + delayMs, run });
      this.pending = jobs.length;
      return id;
    },
    fireNextEarly() {
      const job = jobs.shift();
      this.pending = jobs.length;
      job?.run();
    },
    cancel(id) {
      const index = jobs.findIndex((job) => job.id === id);
      if (index >= 0) {
        jobs.splice(index, 1);
      }
      this.pending = jobs.length;
    },
    advance(ms) {
      now += ms;
      const due = jobs.filter((job) => job.due <= now).sort((left, right) => left.due - right.due);
      for (const job of due) {
        const index = jobs.indexOf(job);
        if (index < 0) {
          continue;
        }
        jobs.splice(index, 1);
        this.pending = jobs.length;
        job.run();
      }
    },
  };
};

const Probe = ({
  onReady,
  options,
}: {
  onReady: (api: ReturnType<typeof useTimeSeriesBuffer<Row>>) => void;
  options?: Partial<UseTimeSeriesBufferOptions<Row>>;
}) => {
  const api = useTimeSeriesBuffer<Row>({
    capacity: 50,
    readTime: (row) => row.t,
    windowMs: 100,
    maxUpdateFps: 60,
    now: () => 200,
    ...options,
  });
  onReady(api);
  return null;
};

describe("useTimeSeriesBuffer", () => {
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.stubGlobal("performance", { now: () => 0 });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("decouples ingest from live visual updates and respects pause", () => {
    let api!: ReturnType<typeof useTimeSeriesBuffer<Row>>;
    render(<Probe onReady={(value) => (api = value)} />);

    act(() => {
      api.append([
        { t: 50, v: 1 },
        { t: 120, v: 2 },
        { t: 180, v: 3 },
      ]);
      return undefined;
    });
    expect(api.view.data.length).toBe(2);

    act(() => api.pause());
    expect(api.mode).toBe("paused");
    act(() => {
      api.append([{ t: 190, v: 4 }]);
      return undefined;
    });
    expect(api.view.data.length).toBe(2);

    act(() => api.resumeLive());
    expect(api.mode).toBe("live");
    expect(api.view.data.length).toBe(3);
  });

  it("schedules the browser frame without a vitest shortcut", () => {
    const raf = vi.fn(() => 1);
    vi.stubGlobal("requestAnimationFrame", raf);
    let api!: ReturnType<typeof useTimeSeriesBuffer<Row>>;
    render(<Probe onReady={(value) => (api = value)} />);
    api.append([{ t: 1, v: 1 }]);
    expect(raf).toHaveBeenCalled();
  });

  it("flushes the last batch after the frame interval without another append", () => {
    const scheduler = createManualScheduler();
    let api!: ReturnType<typeof useTimeSeriesBuffer<Row>>;
    render(
      <Probe
        onReady={(value) => (api = value)}
        options={{ scheduler, maxUpdateFps: 30, windowMs: 1_000, now: () => 0 }}
      />,
    );

    act(() => {
      api.append([{ t: 10, v: 1 }]);
      scheduler.advance(0);
      return undefined;
    });
    expect(api.view.data.map((row) => row.t)).toEqual([10]);

    act(() => {
      api.append([{ t: 20, v: 2 }]);
      return undefined;
    });
    expect(api.view.data.map((row) => row.t)).toEqual([10]);

    act(() => {
      scheduler.fireNextEarly();
      return undefined;
    });
    expect(api.view.data.map((row) => row.t)).toEqual([10]);
    expect(scheduler.pending).toBe(1);

    act(() => {
      scheduler.advance(34);
      return undefined;
    });
    expect(api.view.data.map((row) => row.t)).toEqual([10, 20]);
    expect(scheduler.pending).toBe(0);
  });

  it("keeps the paused snapshot while eviction sets historyTruncated", () => {
    const scheduler = createManualScheduler();
    let api!: ReturnType<typeof useTimeSeriesBuffer<Row>>;
    render(
      <Probe
        onReady={(value) => (api = value)}
        options={{
          scheduler,
          capacity: 3,
          retentionMs: 30,
          windowMs: 40,
          maxUpdateFps: 30,
          now: () => 0,
        }}
      />,
    );

    act(() => {
      api.append([
        { t: 0, v: 1 },
        { t: 10, v: 2 },
        { t: 20, v: 3 },
      ]);
      scheduler.advance(0);
      api.pause();
      return undefined;
    });
    expect(api.view.data.map((row) => row.t)).toEqual([0, 10, 20]);
    expect(api.historyTruncated).toBe(false);

    act(() => {
      api.append([{ t: 40, v: 4 }]);
      return undefined;
    });
    expect(api.view.data.map((row) => row.t)).toEqual([0, 10, 20]);
    expect(api.historyTruncated).toBe(true);

    act(() => api.resumeLive());
    expect(api.mode).toBe("live");
    expect(api.historyTruncated).toBe(false);
    expect(api.view.data.map((row) => row.t)).toEqual([10, 20, 40]);
  });

  it("does not treat a late series start as discarded history", () => {
    const scheduler = createManualScheduler();
    let api!: ReturnType<typeof useTimeSeriesBuffer<Row>>;
    render(
      <Probe
        onReady={(value) => (api = value)}
        options={{ scheduler, windowMs: 100, maxUpdateFps: 30, now: () => 0 }}
      />,
    );
    act(() => {
      api.append([{ t: 80, v: 1 }]);
      scheduler.advance(0);
      api.pause();
      return undefined;
    });
    expect(api.historyTruncated).toBe(false);
  });

  it("cancels a pending frame on pause, clear, and unmount", () => {
    const scheduler = createManualScheduler();
    let api!: ReturnType<typeof useTimeSeriesBuffer<Row>>;
    const view = render(
      <Probe
        onReady={(value) => (api = value)}
        options={{ scheduler, maxUpdateFps: 30, windowMs: 100, now: () => 0 }}
      />,
    );

    act(() => {
      api.append([{ t: 1, v: 1 }]);
      scheduler.advance(0);
      api.append([{ t: 2, v: 2 }]);
      return undefined;
    });
    expect(scheduler.pending).toBe(1);
    act(() => api.pause());
    expect(scheduler.pending).toBe(0);
    expect(api.view.data.map((row) => row.t)).toEqual([1, 2]);

    act(() => {
      api.resumeLive();
      api.append([{ t: 3, v: 3 }]);
      return undefined;
    });
    expect(scheduler.pending).toBe(1);
    act(() => api.clear());
    expect(scheduler.pending).toBe(0);
    expect(api.view.data).toEqual([]);

    act(() => {
      api.append([{ t: 4, v: 4 }]);
      return undefined;
    });
    expect(scheduler.pending).toBe(1);
    act(() => {
      view.unmount();
    });
    expect(scheduler.pending).toBe(0);
  });

  it("renders on the server without touching the browser", () => {
    const html = renderToString(
      <Probe onReady={() => undefined} options={{ scheduler: createManualScheduler() }} />,
    );
    expect(html).toBe("");
  });
});
