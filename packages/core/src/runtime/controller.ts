import type { CartesianActiveSelection, XViewportChangeReason } from "../charts/types";
import type { ChartXViewportDomain } from "../charts/x-viewport";

/** Published snapshots are immutable by convention; supply immutable data rows. */
export interface ChartRuntimeSnapshot<TDatum> {
  readonly revision: number;
  readonly data: readonly TDatum[];
  readonly selection: CartesianActiveSelection;
  readonly hiddenSeriesIds: readonly string[];
  readonly xDomain: ChartXViewportDomain | undefined;
  readonly viewportReason?: XViewportChangeReason | "external";
}

export type ChartRuntimeChange = "data" | "selection" | "visibility" | "viewport";

export type ChartRuntimeAction<TDatum> =
  | { type: "setData"; data: readonly TDatum[] }
  | { type: "appendData"; data: readonly TDatum[] }
  | { type: "select"; selection: CartesianActiveSelection }
  | { type: "setHiddenSeries"; ids: readonly string[] }
  | { type: "toggleSeries"; id: string }
  | { type: "setViewport"; domain?: ChartXViewportDomain; reason?: XViewportChangeReason };

export interface ChartRuntimeUpdate<TDatum> {
  readonly previous: ChartRuntimeSnapshot<TDatum>;
  readonly snapshot: ChartRuntimeSnapshot<TDatum>;
  readonly changes: readonly ChartRuntimeChange[];
}

/** Schedule one publication. The returned function must cancel outstanding work. */
export type ChartRuntimeScheduler = (publish: () => void) => () => void;

export interface ChartControllerOptions<TDatum> {
  data?: readonly TDatum[];
  /** Keeps the newest rows, including when appending. No limit by default. */
  maxPoints?: number;
  hiddenSeriesIds?: readonly string[];
  xDomain?: ChartXViewportDomain;
  /** Default: synchronous publication. Opt into a scheduler for streaming. */
  scheduler?: ChartRuntimeScheduler;
}

export interface ChartController<TDatum> {
  getSnapshot: () => ChartRuntimeSnapshot<TDatum>;
  subscribe: (listener: (update: ChartRuntimeUpdate<TDatum>) => void) => () => void;
  dispatch: (action: ChartRuntimeAction<TDatum>) => void;
  dispatchMany: (actions: readonly ChartRuntimeAction<TDatum>[]) => void;
  setData: (data: readonly TDatum[]) => void;
  appendData: (data: readonly TDatum[]) => void;
  select: (index: number | null, seriesId?: string | null) => void;
  clearSelection: () => void;
  toggleSeries: (id: string) => void;
  setHiddenSeries: (ids: readonly string[]) => void;
  setViewport: (domain: ChartXViewportDomain) => void;
  resetZoom: () => void;
  /** Immediately publish the latest state, cancelling a pending scheduled publication. */
  flush: () => void;
  dispose: () => void;
}

const emptySelection: CartesianActiveSelection = Object.freeze({
  activeIndex: null,
  activeSeriesId: null,
});

const equalSelection = (a: CartesianActiveSelection, b: CartesianActiveSelection) =>
  a.activeIndex === b.activeIndex && a.activeSeriesId === b.activeSeriesId && a.source === b.source;

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, index) => id === b[index]);

const boundValue = (value: number | Date) => (value instanceof Date ? value.getTime() : value);

const copyDomain = (domain?: ChartXViewportDomain): ChartXViewportDomain | undefined => {
  if (domain == null) return undefined;
  const [a, b] = domain;
  if (
    a instanceof Date !== b instanceof Date ||
    !Number.isFinite(boundValue(a)) ||
    !Number.isFinite(boundValue(b))
  ) {
    throw new RangeError("Chart viewport requires two finite numbers or two valid dates");
  }
  const low = Math.min(boundValue(a), boundValue(b));
  const high = Math.max(boundValue(a), boundValue(b));
  return a instanceof Date ? [new Date(low), new Date(high)] : [low, high];
};

const sameDomain = (a?: ChartXViewportDomain, b?: ChartXViewportDomain) =>
  a === b ||
  (a != null &&
    b != null &&
    a[0] instanceof Date === b[0] instanceof Date &&
    boundValue(a[0]) === boundValue(b[0]) &&
    boundValue(a[1]) === boundValue(b[1]));

const changesBetween = <TDatum>(
  a: ChartRuntimeSnapshot<TDatum>,
  b: ChartRuntimeSnapshot<TDatum>,
): ChartRuntimeChange[] => {
  const changes: ChartRuntimeChange[] = [];
  if (a.data !== b.data) changes.push("data");
  if (!equalSelection(a.selection, b.selection)) changes.push("selection");
  if (!sameIds(a.hiddenSeriesIds, b.hiddenSeriesIds)) changes.push("visibility");
  if (!sameDomain(a.xDomain, b.xDomain)) changes.push("viewport");
  return changes;
};

/** Browser scheduling is opt-in and never runs at module import or during SSR. */
export const scheduleChartFrame: ChartRuntimeScheduler = (publish) => {
  if (typeof requestAnimationFrame !== "function") {
    publish();
    return () => {};
  }
  const id = requestAnimationFrame(publish);
  return () => {
    if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(id);
  };
};

/** A framework-independent state owner. Reuses existing chart controlled-prop contracts. */
export const createChartController = <TDatum>(
  options: ChartControllerOptions<TDatum> = {},
): ChartController<TDatum> => {
  const { maxPoints, scheduler } = options;
  if (maxPoints != null && (!Number.isSafeInteger(maxPoints) || maxPoints <= 0)) {
    throw new RangeError("maxPoints must be a positive safe integer");
  }
  const cap = (data: readonly TDatum[]) =>
    maxPoints != null && data.length > maxPoints ? data.slice(-maxPoints) : data;
  let state: ChartRuntimeSnapshot<TDatum> = {
    revision: 0,
    data: cap(options.data ?? []),
    selection: emptySelection,
    hiddenSeriesIds: [...new Set(options.hiddenSeriesIds ?? [])],
    xDomain: copyDomain(options.xDomain),
  };
  let lastPublished = state;
  let disposed = false;
  let publishing = false;
  let pending: { cancel?: () => void } | undefined;
  const listeners = new Set<(update: ChartRuntimeUpdate<TDatum>) => void>();

  const cancelPending = () => {
    const work = pending;
    pending = undefined;
    work?.cancel?.();
  };

  const publish = () => {
    if (disposed || publishing) return;
    publishing = true;
    try {
      while (!disposed && lastPublished !== state) {
        const previous = lastPublished;
        const snapshot = state;
        lastPublished = snapshot;
        const changes = changesBetween(previous, snapshot);
        // Changes that cancel each other before publication do not force a render.
        if (changes.length === 0) continue;
        for (const listener of Array.from(listeners)) {
          if (disposed) break;
          if (listeners.has(listener)) listener({ previous, snapshot, changes });
        }
      }
    } finally {
      publishing = false;
    }
  };

  const schedule = () => {
    if (publishing || pending || disposed) return;
    if (!scheduler) {
      publish();
      return;
    }
    const work: { cancel?: () => void } = {};
    pending = work;
    try {
      work.cancel = scheduler(() => {
        if (pending !== work) return;
        pending = undefined;
        publish();
      });
    } catch (error) {
      if (pending === work) pending = undefined;
      throw error;
    }
  };

  const reduce = (
    current: ChartRuntimeSnapshot<TDatum>,
    action: ChartRuntimeAction<TDatum>,
  ): ChartRuntimeSnapshot<TDatum> => {
    switch (action.type) {
      case "setData": {
        if (action.data === current.data) return current;
        return { ...current, data: cap(action.data), selection: emptySelection };
      }
      case "appendData": {
        if (action.data.length === 0) return current;
        const data = cap([...current.data, ...action.data]);
        const removed = current.data.length + action.data.length - data.length;
        const index = current.selection.activeIndex;
        const selection =
          index == null || removed === 0
            ? current.selection
            : index < removed
              ? emptySelection
              : { ...current.selection, activeIndex: index - removed };
        return { ...current, data, selection };
      }
      case "select": {
        const { activeIndex, activeSeriesId, source } = action.selection;
        const selection =
          activeIndex != null &&
          Number.isSafeInteger(activeIndex) &&
          activeIndex >= 0 &&
          activeIndex < current.data.length &&
          (activeSeriesId == null || !current.hiddenSeriesIds.includes(activeSeriesId))
            ? { activeIndex, activeSeriesId, source }
            : { ...emptySelection, source };
        return equalSelection(current.selection, selection) ? current : { ...current, selection };
      }
      case "setHiddenSeries": {
        const ids = [...new Set(action.ids)];
        if (sameIds(ids, current.hiddenSeriesIds)) return current;
        return {
          ...current,
          hiddenSeriesIds: ids,
          selection:
            current.selection.activeSeriesId != null &&
            ids.includes(current.selection.activeSeriesId)
              ? emptySelection
              : current.selection,
        };
      }
      case "toggleSeries":
        return reduce(current, {
          type: "setHiddenSeries",
          ids: current.hiddenSeriesIds.includes(action.id)
            ? current.hiddenSeriesIds.filter((id) => id !== action.id)
            : [...current.hiddenSeriesIds, action.id],
        });
      case "setViewport": {
        const domain = copyDomain(action.domain);
        return sameDomain(current.xDomain, domain)
          ? current
          : { ...current, xDomain: domain, viewportReason: action.reason ?? "external" };
      }
    }
  };

  const dispatchMany = (actions: readonly ChartRuntimeAction<TDatum>[]) => {
    if (disposed) return;
    let next = state;
    for (const action of actions) next = reduce(next, action);
    if (next === state || changesBetween(state, next).length === 0) return;
    state = { ...next, revision: state.revision + 1 };
    schedule();
  };
  const dispatch = (action: ChartRuntimeAction<TDatum>) => dispatchMany([action]);

  return {
    getSnapshot: () => state,
    subscribe: (listener) => {
      if (!disposed) listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispatch,
    dispatchMany,
    setData: (data) => dispatch({ type: "setData", data }),
    appendData: (data) => dispatch({ type: "appendData", data }),
    select: (index, seriesId = null) =>
      dispatch({
        type: "select",
        selection: { activeIndex: index, activeSeriesId: seriesId, source: "external" },
      }),
    clearSelection: () => dispatch({ type: "select", selection: emptySelection }),
    toggleSeries: (id) => dispatch({ type: "toggleSeries", id }),
    setHiddenSeries: (ids) => dispatch({ type: "setHiddenSeries", ids }),
    setViewport: (domain) => dispatch({ type: "setViewport", domain }),
    resetZoom: () => dispatch({ type: "setViewport", reason: "reset" }),
    flush: () => {
      cancelPending();
      publish();
    },
    dispose: () => {
      disposed = true;
      cancelPending();
      listeners.clear();
    },
  };
};
