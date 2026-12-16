import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import type { ChartXViewportDomain } from "../charts/x-viewport";
import {
  TimeSeriesBuffer,
  type TimeSeriesAppendStats,
  type TimeSeriesBufferOptions,
  type TimeSeriesTrailingView,
} from "./time-series-buffer";

export type TimeSeriesBufferMode = "live" | "paused";

/** Clock and one-shot timer used to coalesce visual refreshes. */
export interface TimeSeriesVisualScheduler {
  now: () => number;
  request: (callback: () => void, delayMs: number) => number;
  cancel: (id: number) => void;
}

export interface UseTimeSeriesBufferOptions<T> extends TimeSeriesBufferOptions<T> {
  /** Trailing window for live follow (default 5 minutes). */
  windowMs?: number;
  /** Max visual refresh rate while live (default 30 fps). */
  maxUpdateFps?: number;
  now?: () => number;
  /** Replaces animation frames and timeouts. Tests pass a manual clock. */
  scheduler?: TimeSeriesVisualScheduler;
}

export interface TimeSeriesBufferView<T> {
  data: readonly T[];
  xDomain: ChartXViewportDomain;
  clippedStart: boolean;
}

export interface UseTimeSeriesBufferResult<T> {
  view: TimeSeriesBufferView<T>;
  mode: TimeSeriesBufferMode;
  pause: () => void;
  resumeLive: () => void;
  append: (batch: readonly T[]) => TimeSeriesAppendStats;
  clear: () => void;
  /**
   * True when retention or capacity discarded a sample that belonged to the
   * frozen pause window. A series that simply starts inside the window stays false.
   */
  historyTruncated: boolean;
}

const defaultWindowMs = 5 * 60_000;

const createBrowserScheduler = (): TimeSeriesVisualScheduler => {
  const jobs = new Map<number, { kind: "frame" | "timer"; nativeId: number }>();
  let nextId = 1;
  return {
    now: () =>
      typeof performance !== "undefined" && typeof performance.now === "function"
        ? performance.now()
        : 0,
    request: (callback, delayMs) => {
      if (typeof window === "undefined") {
        return 0;
      }
      const id = nextId++;
      if (delayMs <= 0 && typeof requestAnimationFrame === "function") {
        const nativeId = requestAnimationFrame(() => {
          jobs.delete(id);
          callback();
        });
        jobs.set(id, { kind: "frame", nativeId });
        return id;
      }
      if (typeof setTimeout !== "function") {
        return 0;
      }
      const nativeId = setTimeout(() => {
        jobs.delete(id);
        callback();
      }, delayMs) as unknown as number;
      jobs.set(id, { kind: "timer", nativeId });
      return id;
    },
    cancel: (id) => {
      const job = jobs.get(id);
      if (!job) {
        return;
      }
      jobs.delete(id);
      if (job.kind === "frame" && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(job.nativeId);
        return;
      }
      if (typeof clearTimeout === "function") {
        clearTimeout(job.nativeId);
      }
    },
  };
};

export const useTimeSeriesBuffer = <T>({
  windowMs = defaultWindowMs,
  maxUpdateFps = 30,
  now = () => Date.now(),
  scheduler,
  ...bufferOptions
}: UseTimeSeriesBufferOptions<T>): UseTimeSeriesBufferResult<T> => {
  const bufferRef = useRef<TimeSeriesBuffer<T> | null>(null);
  if (bufferRef.current == null) {
    bufferRef.current = new TimeSeriesBuffer(bufferOptions);
  }
  const schedulerRef = useRef<TimeSeriesVisualScheduler | null>(null);
  if (schedulerRef.current == null) {
    schedulerRef.current = scheduler ?? createBrowserScheduler();
  }

  const settingsRef = useRef({ windowMs, maxUpdateFps, now });
  settingsRef.current = { windowMs, maxUpdateFps, now };

  const [mode, setMode] = useState<TimeSeriesBufferMode>("live");
  const [view, setView] = useState<TimeSeriesBufferView<T>>({
    data: [],
    xDomain: [new Date(now() - windowMs), new Date(now())],
    clippedStart: false,
  });
  const [historyTruncated, setHistoryTruncated] = useState(false);
  const pauseAnchorRef = useRef<number | null>(null);
  const pendingRef = useRef<number | null>(null);
  const lastFlushRef = useRef<number | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const cancelPending = useCallback(() => {
    if (pendingRef.current == null) {
      return;
    }
    schedulerRef.current?.cancel(pendingRef.current);
    pendingRef.current = null;
  }, []);

  const readTruncated = useCallback((anchor: number) => {
    const buffer = bufferRef.current!;
    const start = anchor - settingsRef.current.windowMs;
    const evicted = buffer.newestEvictedTime;
    return evicted != null && evicted >= start && evicted <= anchor;
  }, []);

  const applyView = useCallback((trailing: TimeSeriesTrailingView<T>) => {
    setView({
      data: trailing.items,
      xDomain: trailing.domain as ChartXViewportDomain,
      clippedStart: trailing.clippedStart,
    });
  }, []);

  const flushVisual = useCallback(() => {
    const buffer = bufferRef.current!;
    const anchor = pauseAnchorRef.current;
    const paused = modeRef.current === "paused" && anchor != null;
    const endMs = paused ? anchor : (buffer.newestTime ?? settingsRef.current.now());
    applyView(buffer.viewTrailing(settingsRef.current.windowMs, endMs));
    setHistoryTruncated(paused ? readTruncated(anchor) : false);
    lastFlushRef.current = schedulerRef.current?.now() ?? 0;
  }, [applyView, readTruncated]);

  const scheduleFlush = useCallback(() => {
    if (modeRef.current !== "live" || pendingRef.current != null) {
      return;
    }
    const clock = schedulerRef.current;
    if (!clock) {
      return;
    }
    const minInterval = 1000 / Math.max(1, settingsRef.current.maxUpdateFps);
    const elapsed = lastFlushRef.current == null ? minInterval : clock.now() - lastFlushRef.current;
    const delay = elapsed < minInterval ? minInterval - elapsed : 0;
    const id = clock.request(() => {
      pendingRef.current = null;
      if (modeRef.current !== "live") {
        return;
      }
      const latest = schedulerRef.current;
      const interval = 1000 / Math.max(1, settingsRef.current.maxUpdateFps);
      const age =
        lastFlushRef.current == null ? interval : (latest?.now() ?? 0) - lastFlushRef.current;
      if (age < interval) {
        scheduleFlush();
        return;
      }
      flushVisual();
    }, delay);
    if (id !== 0) {
      pendingRef.current = id;
    }
  }, [flushVisual]);

  useEffect(() => cancelPending, [cancelPending]);

  const append = useCallback(
    (batch: readonly T[]) => {
      const stats = bufferRef.current!.append(batch);
      const anchor = pauseAnchorRef.current;
      if (modeRef.current === "paused" && anchor != null) {
        setHistoryTruncated(readTruncated(anchor));
        return stats;
      }
      scheduleFlush();
      return stats;
    },
    [readTruncated, scheduleFlush],
  );

  const pause = useCallback(() => {
    cancelPending();
    pauseAnchorRef.current = bufferRef.current?.newestTime ?? settingsRef.current.now();
    modeRef.current = "paused";
    setMode("paused");
    flushVisual();
  }, [cancelPending, flushVisual]);

  const resumeLive = useCallback(() => {
    cancelPending();
    pauseAnchorRef.current = null;
    modeRef.current = "live";
    setMode("live");
    flushVisual();
  }, [cancelPending, flushVisual]);

  const clear = useCallback(() => {
    cancelPending();
    bufferRef.current!.clear();
    pauseAnchorRef.current = null;
    setHistoryTruncated(false);
    const stamp = settingsRef.current.now();
    applyView({
      items: [],
      domain: [new Date(stamp - settingsRef.current.windowMs), new Date(stamp)],
      clippedStart: false,
    });
  }, [applyView, cancelPending]);

  return {
    view,
    mode,
    pause,
    resumeLive,
    append,
    clear,
    historyTruncated,
  };
};
