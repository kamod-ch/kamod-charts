import { readChartField, type ChartDataScalar } from "../data/dataset";
import { readChartTimestamp } from "../data/time-analytics";
import type { ChartSpecIssue } from "../spec/types";
import type { PreparedDashboardPanel } from "./prepare";

export interface DashboardFilterField {
  readonly panel: string;
  /** Literal own field of a raw dataset row, never a path or expression. */
  readonly field: string;
}
export interface DashboardFilterDefinition {
  readonly id: string;
  readonly label: string;
  readonly source?: DashboardFilterField;
  readonly targets: readonly DashboardFilterField[];
}
export type DashboardFilterCriteria =
  | { readonly type: "eq"; readonly value: ChartDataScalar }
  | { readonly type: "in"; readonly values: readonly ChartDataScalar[] }
  | {
      readonly type: "range";
      readonly min: number;
      readonly max: number;
      readonly scale?: "number" | "time";
    };
export interface DashboardActiveFilter {
  readonly id: string;
  readonly criteria: DashboardFilterCriteria;
}
export interface DashboardFilterSnapshot {
  readonly revision: number;
  readonly filters: readonly DashboardActiveFilter[];
}
export interface DashboardFilterController {
  readonly filterIds: readonly string[];
  getSnapshot(): DashboardFilterSnapshot;
  subscribe(listener: () => void): () => void;
  setFilter(id: string, criteria: DashboardFilterCriteria): void;
  toggleFilter(id: string, criteria: DashboardFilterCriteria): void;
  clearFilter(id: string): void;
  clear(): void;
  replaceFilters(filters: readonly DashboardActiveFilter[]): void;
}

const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(v));
const closed = (v: unknown, keys: string[]): v is Record<string, unknown> =>
  record(v) && Object.keys(v).every((k) => keys.includes(k));
const safeId = (v: unknown): v is string =>
  typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(v);
const field = (v: unknown): v is string =>
  typeof v === "string" &&
  !!v.trim() &&
  v.length <= 256 &&
  !["__proto__", "constructor", "prototype"].includes(v);
const scalar = (v: unknown): v is ChartDataScalar =>
  v === null ||
  typeof v === "boolean" ||
  (typeof v === "string" && v.length <= 256) ||
  (typeof v === "number" && Number.isFinite(v));

export const validateDashboardFilters = (
  input: unknown,
  panelIds: ReadonlySet<string>,
): ChartSpecIssue[] => {
  const issues: ChartSpecIssue[] = [];
  const issue = (path: string, message: string) => issues.push({ path, message });
  if (!Array.isArray(input) || input.length > 12) {
    issue("$.filters", "Expected at most 12 filters");
    return issues;
  }
  const ids = new Set<string>();
  const sources = new Set<string>();
  const mapping = (v: unknown, path: string): v is DashboardFilterField => {
    if (
      !closed(v, ["panel", "field"]) ||
      !safeId(v.panel) ||
      !panelIds.has(v.panel) ||
      !field(v.field)
    ) {
      issue(path, "Expected known panel and safe literal field");
      return false;
    }
    return true;
  };
  for (const [i, v] of input.entries()) {
    const path = `$.filters[${i}]`;
    if (!closed(v, ["id", "label", "source", "targets"])) {
      issue(path, "Invalid filter definition");
      continue;
    }
    if (!safeId(v.id) || ids.has(v.id)) issue(`${path}.id`, "Expected unique filter id");
    else ids.add(v.id);
    if (typeof v.label !== "string" || !v.label.trim() || v.label.length > 256)
      issue(`${path}.label`, "Expected nonempty label");
    let source: string | undefined;
    if (Object.hasOwn(v, "source") && mapping(v.source, `${path}.source`)) {
      source = v.source.panel;
      if (sources.has(source))
        issue(`${path}.source`, "Only one source filter per panel is supported");
      sources.add(source);
    }
    if (!Array.isArray(v.targets) || !v.targets.length || v.targets.length > 24) {
      issue(`${path}.targets`, "Expected 1–24 targets");
      continue;
    }
    const targets = new Set<string>();
    for (const [j, target] of v.targets.entries()) {
      const targetPath = `${path}.targets[${j}]`;
      if (!mapping(target, targetPath)) continue;
      if (targets.has(target.panel) || source === target.panel)
        issue(targetPath, "Duplicate target or source panel cannot target itself");
      targets.add(target.panel);
    }
  }
  return issues;
};

const normalizeCriteria = (v: unknown): DashboardFilterCriteria => {
  if (closed(v, ["type", "value"]) && v.type === "eq" && scalar(v.value))
    return Object.freeze({ type: "eq", value: v.value });
  if (
    closed(v, ["type", "values"]) &&
    v.type === "in" &&
    Array.isArray(v.values) &&
    v.values.length >= 1 &&
    v.values.length <= 64 &&
    Array.from(v.values).every(scalar) &&
    new Set(v.values).size === v.values.length
  )
    return Object.freeze({ type: "in", values: Object.freeze([...v.values] as ChartDataScalar[]) });
  if (
    closed(v, ["type", "min", "max", "scale"]) &&
    v.type === "range" &&
    typeof v.min === "number" &&
    Number.isFinite(v.min) &&
    typeof v.max === "number" &&
    Number.isFinite(v.max) &&
    v.min <= v.max &&
    (!Object.hasOwn(v, "scale") || v.scale === "number" || v.scale === "time") &&
    (v.scale !== "time" ||
      (readChartTimestamp(v.min) !== null && readChartTimestamp(v.max) !== null))
  )
    return Object.freeze({
      type: "range",
      min: v.min,
      max: v.max,
      scale: v.scale === "time" ? "time" : "number",
    });
  throw new Error("Invalid dashboard filter criteria");
};

export const normalizeDashboardFilters = (
  input: unknown,
  ids: readonly string[],
): readonly DashboardActiveFilter[] => {
  if (!Array.isArray(input) || input.length > 12) throw new Error("Invalid dashboard filter state");
  const byId = new Map<string, DashboardActiveFilter>();
  for (const v of input) {
    if (
      !closed(v, ["id", "criteria"]) ||
      typeof v.id !== "string" ||
      !ids.includes(v.id) ||
      byId.has(v.id)
    )
      throw new Error("Unknown or duplicate dashboard filter id");
    byId.set(v.id, Object.freeze({ id: v.id, criteria: normalizeCriteria(v.criteria) }));
  }
  return Object.freeze(ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])));
};
const equal = (a: DashboardFilterCriteria, b: DashboardFilterCriteria): boolean => {
  if (a.type === "eq" && b.type === "eq") return a.value === b.value;
  if (a.type === "in" && b.type === "in")
    return a.values.length === b.values.length && a.values.every((v) => b.values.includes(v));
  if (a.type === "range" && b.type === "range")
    return a.min === b.min && a.max === b.max && (a.scale ?? "number") === (b.scale ?? "number");
  return false;
};

/** Synchronous external store; immutable snapshots and atomic state replacement. */
export const createDashboardFilterController = (
  definitions: readonly DashboardFilterDefinition[],
  initial: readonly DashboardActiveFilter[] = [],
): DashboardFilterController => {
  const ids = Object.freeze(definitions.map((d) => d.id));
  if (ids.length > 12 || ids.some((id) => !safeId(id)) || new Set(ids).size !== ids.length)
    throw new Error("Invalid dashboard filter ids");
  let snapshot: DashboardFilterSnapshot = Object.freeze({
    revision: 0,
    filters: normalizeDashboardFilters(initial, ids),
  });
  const listeners = new Set<() => void>();
  const replace = (input: readonly DashboardActiveFilter[]) => {
    const filters = normalizeDashboardFilters(input, ids);
    if (
      filters.length === snapshot.filters.length &&
      filters.every(
        (v, i) =>
          v.id === snapshot.filters[i]!.id && equal(v.criteria, snapshot.filters[i]!.criteria),
      )
    )
      return;
    snapshot = Object.freeze({ revision: snapshot.revision + 1, filters });
    // Snapshot subscriptions so a listener added during delivery waits until the next change.
    const subscribers = [...listeners];
    for (const listener of subscribers) listener();
  };
  const check = (id: string) => {
    if (!ids.includes(id)) throw new Error("Unknown dashboard filter id");
  };
  const clearFilter = (id: string) => {
    check(id);
    replace(snapshot.filters.filter((v) => v.id !== id));
  };
  const setFilter = (id: string, criteria: DashboardFilterCriteria) => {
    check(id);
    replace([...snapshot.filters.filter((v) => v.id !== id), { id, criteria }]);
  };
  return {
    filterIds: ids,
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setFilter,
    toggleFilter(id, criteria) {
      check(id);
      const next = normalizeCriteria(criteria);
      const current = snapshot.filters.find((v) => v.id === id);
      if (current && equal(current.criteria, next)) clearFilter(id);
      else setFilter(id, next);
    },
    clearFilter,
    clear: () => replace([]),
    replaceFilters: replace,
  };
};

export const compileDashboardFilter = (
  fieldName: string,
  criteria: DashboardFilterCriteria,
): ((row: object) => boolean) => {
  if (criteria.type === "eq") return (row) => readChartField(row, fieldName) === criteria.value;
  if (criteria.type === "in") {
    const values = new Set<unknown>(criteria.values);
    return (row) => values.has(readChartField(row, fieldName));
  }
  return (row) => {
    const value = readChartField(row, fieldName);
    const n =
      criteria.scale === "time"
        ? readChartTimestamp(value)
        : typeof value === "number"
          ? value
          : null;
    return n !== null && Number.isFinite(n) && n >= criteria.min && n <= criteria.max;
  };
};

/** Resolve a prepared mark back to ALL associated original rows; never silently select a subset. */
export const resolveDashboardFilterSelection = (
  definition: DashboardFilterDefinition,
  prepared: PreparedDashboardPanel,
  dataset: readonly object[],
  index: number,
): DashboardFilterCriteria => {
  if (definition.source?.panel !== prepared.panel.id || !Number.isSafeInteger(index) || index < 0)
    throw new Error("Invalid dashboard filter selection");
  const indices = prepared.sourceIndices[index];
  if (!indices?.length) throw new Error("Selected point has no source rows");
  const values = new Set<ChartDataScalar>();
  for (const i of indices) {
    const value = dataset[i] && readChartField(dataset[i]!, definition.source.field);
    if (!scalar(value))
      throw new Error("Selected point contains an unsupported or missing filter value");
    values.add(value);
    if (values.size > 64)
      throw new Error("Selected point contains more than 64 distinct filter values");
  }
  return normalizeCriteria(
    values.size === 1 ? { type: "eq", value: [...values][0] } : { type: "in", values: [...values] },
  );
};
