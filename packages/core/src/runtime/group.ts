import type { ChartCartesianScaleKind, DomainDataAccessor } from "../core/types";
import { normalizeAccessor } from "../core/accessors";
import type { ChartXViewportDomain } from "../charts/x-viewport";

export type ChartGroupScale = ChartCartesianScaleKind;
export type ChartGroupX = string | number | Date;
export type ChartGroupDomain = readonly [number, number];

export interface ChartGroupSnapshot {
  readonly revision: number;
  /** Time is stored as epoch milliseconds; categories use canonical string keys. */
  readonly activeX: string | number | null;
  readonly sourceId: string | null;
  readonly fullDomain: ChartGroupDomain | undefined;
  /** Effective numeric viewport (epoch milliseconds for time). */
  readonly xDomain: ChartGroupDomain | undefined;
  readonly zoomed: boolean;
}

export interface ChartGroupOptions {
  xScale: ChartGroupScale;
  /** Shared extent, normally the union of all member data domains. */
  fullDomain?: ChartXViewportDomain;
  initialDomain?: ChartXViewportDomain;
  initialX?: ChartGroupX | null;
}

export interface ChartGroupController {
  readonly xScale: ChartGroupScale;
  getSnapshot(): ChartGroupSnapshot;
  subscribe(listener: (snapshot: ChartGroupSnapshot) => void): () => void;
  select(x: ChartGroupX, sourceId?: string): void;
  /** A source-qualified clear cannot dismiss a newer selection from another chart. */
  clearSelection(sourceId?: string): void;
  setFullDomain(domain?: ChartXViewportDomain): void;
  setViewport(domain: ChartXViewportDomain): void;
  resetZoom(): void;
  dispose(): void;
}

const continuous = (scale: ChartGroupScale) => scale === "linear" || scale === "time";

const canonicalX = (value: unknown, scale: ChartGroupScale): string | number | null => {
  if (!continuous(scale)) {
    if (typeof value === "string") return value;
    return typeof value === "number" && Number.isFinite(value) ? String(value) : null;
  }
  const n = scale === "time" && value instanceof Date ? value.getTime() : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  if (scale === "time") {
    const timestamp = new Date(n).getTime();
    return Number.isFinite(timestamp) ? timestamp : null;
  }
  return n;
};

const numericDomain = (
  domain: ChartXViewportDomain | undefined,
  scale: ChartGroupScale,
): ChartGroupDomain | undefined => {
  if (domain == null) return undefined;
  if (!continuous(scale)) throw new RangeError("Chart group viewport requires a continuous scale");
  const a = canonicalX(domain[0], scale);
  const b = canonicalX(domain[1], scale);
  if (typeof a !== "number" || typeof b !== "number")
    throw new RangeError("Chart group domain requires finite bounds matching its X scale");
  return Object.freeze([Math.min(a, b), Math.max(a, b)] as const);
};

const equalDomain = (a?: ChartGroupDomain, b?: ChartGroupDomain) =>
  a === b || (a != null && b != null && a[0] === b[0] && a[1] === b[1]);

/** Clamp by shifting the requested window; preserve its span whenever it fits. */
const fitDomain = (domain: ChartGroupDomain, full?: ChartGroupDomain): ChartGroupDomain => {
  if (!full) return domain;
  const span = domain[1] - domain[0];
  if (span >= full[1] - full[0]) return full;
  const start = Math.max(full[0], Math.min(domain[0], full[1] - span));
  return Object.freeze([start, start + span] as const);
};

export const toChartGroupViewport = (
  domain: ChartGroupDomain | undefined,
  scale: ChartGroupScale,
): ChartXViewportDomain | undefined =>
  !domain ? undefined : scale === "time" ? [new Date(domain[0]), new Date(domain[1])] : domain;

/** Explicit group owner. No DOM, global registry or shared data array is required. */
export const createChartGroup = ({
  xScale,
  fullDomain,
  initialDomain,
  initialX = null,
}: ChartGroupOptions): ChartGroupController => {
  let full = numericDomain(fullDomain, xScale);
  let viewport = numericDomain(initialDomain, xScale);
  let snapshot: ChartGroupSnapshot = Object.freeze({
    revision: 0,
    activeX: canonicalX(initialX, xScale),
    sourceId: null,
    fullDomain: full,
    xDomain: viewport ? fitDomain(viewport, full) : full,
    zoomed: viewport != null,
  });
  let published = snapshot;
  let publishing = false;
  let disposed = false;
  const listeners = new Set<(snapshot: ChartGroupSnapshot) => void>();
  const update = (activeX = snapshot.activeX, sourceId = snapshot.sourceId) => {
    if (disposed) return;
    const xDomain = viewport ? fitDomain(viewport, full) : full;
    if (
      activeX === snapshot.activeX &&
      sourceId === snapshot.sourceId &&
      equalDomain(full, snapshot.fullDomain) &&
      equalDomain(xDomain, snapshot.xDomain) &&
      (viewport != null) === snapshot.zoomed
    )
      return;
    snapshot = Object.freeze({
      revision: snapshot.revision + 1,
      activeX,
      sourceId,
      fullDomain: equalDomain(full, snapshot.fullDomain) ? snapshot.fullDomain : full,
      xDomain: equalDomain(xDomain, snapshot.xDomain) ? snapshot.xDomain : xDomain,
      zoomed: viewport != null,
    });
    if (publishing) return;
    publishing = true;
    try {
      while (!disposed && published !== snapshot) {
        published = snapshot;
        const current = published;
        for (const listener of Array.from(listeners)) {
          if (!disposed && listeners.has(listener)) listener(current);
        }
      }
    } finally {
      publishing = false;
    }
  };
  return {
    xScale,
    getSnapshot: () => snapshot,
    subscribe(listener) {
      if (!disposed) listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    select(x, sourceId) {
      const value = canonicalX(x, xScale);
      if (value != null) update(value, sourceId ?? null);
    },
    clearSelection(sourceId) {
      if (sourceId == null || sourceId === snapshot.sourceId) update(null, null);
    },
    setFullDomain(domain) {
      if (disposed) return;
      full = numericDomain(domain, xScale);
      update();
    },
    setViewport(domain) {
      if (disposed) return;
      viewport = numericDomain(domain, xScale);
      update();
    },
    resetZoom() {
      if (disposed) return;
      viewport = undefined;
      update();
    },
    dispose() {
      disposed = true;
      listeners.clear();
    },
  };
};

export interface ChartGroupXIndex {
  readonly domain: ChartGroupDomain | undefined;
  /** Reads the normalized X of this row without projecting it to pixels. */
  valueAt(index: number): string | number | null;
  /** Closest within the member's sampled extent; category matching is exact. */
  find(x: string | number | null, maxDistance?: number): number | null;
}

/** Build once per immutable data/accessor change; selection lookups are O(log n) or O(1). */
export const createChartGroupXIndex = <TDatum>(
  data: readonly TDatum[],
  xKey: DomainDataAccessor<TDatum> | undefined,
  scale: ChartGroupScale,
): ChartGroupXIndex => {
  const read = normalizeAccessor(xKey ?? ((_row: TDatum, index: number) => index));
  const values = Array.from(data, (row, index) => canonicalX(read(row, index), scale));
  const categories = new Map<string | number, number>();
  for (const [index, value] of values.entries())
    if (value != null && !categories.has(value)) categories.set(value, index);
  const ordered = continuous(scale)
    ? Array.from(categories, ([x, index]) => ({ x: x as number, index })).sort((a, b) => a.x - b.x)
    : [];
  const domain: ChartGroupDomain | undefined = ordered.length
    ? [ordered[0]!.x, ordered[ordered.length - 1]!.x]
    : undefined;
  return {
    domain,
    valueAt: (index) => values[index] ?? null,
    find(x, maxDistance = Infinity) {
      if (x == null || maxDistance < 0 || Number.isNaN(maxDistance)) return null;
      if (!continuous(scale)) return categories.get(x) ?? null;
      if (typeof x !== "number" || !Number.isFinite(x) || !domain || x < domain[0] || x > domain[1])
        return null;
      let low = 0;
      let high = ordered.length - 1;
      while (low < high) {
        const mid = (low + high) >>> 1;
        if (ordered[mid]!.x < x) low = mid + 1;
        else high = mid;
      }
      const right = ordered[low]!;
      const left = ordered[Math.max(0, low - 1)]!;
      const dl = Math.abs(left.x - x);
      const dr = Math.abs(right.x - x);
      const nearest = dl < dr || (dl === dr && left.index < right.index) ? left : right;
      return Math.min(dl, dr) <= maxDistance ? nearest.index : null;
    },
  };
};

/** Scan a member extent without allocating an index, for a shared responsive layout. */
export const inferChartGroupDomain = <TDatum>(
  data: readonly TDatum[],
  xKey: DomainDataAccessor<TDatum> | undefined,
  scale: ChartGroupScale,
): ChartGroupDomain | undefined => {
  if (!continuous(scale)) return undefined;
  const read = normalizeAccessor(xKey ?? ((_row: TDatum, index: number) => index));
  let min = Infinity;
  let max = -Infinity;
  for (const [index, row] of data.entries()) {
    const value = canonicalX(read(row, index), scale);
    if (typeof value !== "number") continue;
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return min === Infinity ? undefined : [min, max];
};

/** Smallest continuous extent covering all nonempty member indexes. */
export const mergeChartGroupDomains = (
  domains: readonly (ChartGroupDomain | undefined)[],
): ChartGroupDomain | undefined => {
  let min = Infinity;
  let max = -Infinity;
  for (const domain of domains) {
    if (!domain) continue;
    if (!Number.isFinite(domain[0]) || !Number.isFinite(domain[1]) || domain[0] > domain[1])
      throw new RangeError("Invalid member domain");
    min = Math.min(min, domain[0]);
    max = Math.max(max, domain[1]);
  }
  return min === Infinity ? undefined : [min, max];
};
