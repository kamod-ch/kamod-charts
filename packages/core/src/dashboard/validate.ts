import { validateDashboardFilters } from "./filters";
import { parseChartSpec } from "../spec/validate";
import type { ChartSpecIssue } from "../spec/types";
import type { DashboardChartGroup, DashboardSpec, DashboardSpecResult } from "./types";

export const DASHBOARD_SPEC_VERSION = 1 as const;
const isRecord = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};
const id = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(value);
const text = (v: unknown, max: number) =>
  typeof v === "string" && v.length <= max && (max > 256 || !!v.trim());
const intRange = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const distance = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;
const continuous = (scale: unknown) => scale === "linear" || scale === "time";

/** Bounded, flat document: no executable expressions, embedded data, external resources or nested dashboard references. */
export const parseDashboardSpec = (input: unknown): DashboardSpecResult => {
  const issues: ChartSpecIssue[] = [];
  const issue = (path: string, message: string) => issues.push({ path, message });
  const obj = (value: unknown, path: string, allowed: readonly string[]) => {
    if (!isRecord(value)) {
      issue(path, "Expected object");
      return null;
    }
    for (const key of Object.keys(value))
      if (!allowed.includes(key)) issue(`${path}.${key}`, "Unsupported field");
    return value;
  };
  const optional = (
    value: Record<string, unknown>,
    key: string,
    path: string,
    check: (v: unknown) => boolean,
  ) => {
    if (Object.hasOwn(value, key) && !check(value[key])) issue(`${path}.${key}`, "Invalid value");
  };
  const root = obj(input, "$", [
    "version",
    "title",
    "description",
    "layout",
    "groups",
    "panels",
    "filters",
  ]);
  if (!root) return { ok: false, issues };
  if (root.version !== 1) issue("$.version", "Expected dashboard spec version 1");
  if (!text(root.title, 256)) issue("$.title", "Expected nonempty title");
  optional(root, "description", "$", (v) => text(v, 4096));
  if (Object.hasOwn(root, "layout")) {
    const layout = obj(root.layout, "$.layout", ["columns", "minColumnWidth", "gap"]);
    if (layout) {
      optional(layout, "columns", "$.layout", (v) => intRange(v, 1, 4));
      optional(layout, "minColumnWidth", "$.layout", (v) => intRange(v, 200, 1200));
      optional(layout, "gap", "$.layout", (v) => intRange(v, 0, 48));
    }
  }
  const groups = new Map<string, DashboardChartGroup>();
  if (Object.hasOwn(root, "groups")) {
    if (!Array.isArray(root.groups) || root.groups.length > 12)
      issue("$.groups", "Expected at most 12 groups");
    else
      for (const [i, value] of root.groups.entries()) {
        const path = `$.groups[${i}]`;
        const group = obj(value, path, ["id", "xScale", "zoom", "maxDistance"]);
        if (!group) continue;
        const before = issues.length;
        if (!id(group.id)) issue(`${path}.id`, "Expected safe group id");
        else if (groups.has(group.id)) issue(`${path}.id`, "Duplicate group id");
        if (!["time", "linear", "point", "band"].includes(group.xScale as string))
          issue(`${path}.xScale`, "Unsupported scale");
        optional(group, "zoom", path, (v) => typeof v === "boolean");
        optional(group, "maxDistance", path, distance);
        if (group.zoom === true && !continuous(group.xScale))
          issue(`${path}.zoom`, "Zoom requires continuous scale");
        if (issues.length === before)
          groups.set(group.id as string, group as unknown as DashboardChartGroup);
      }
  }
  const panelIds = new Set<string>();
  if (!Array.isArray(root.panels) || root.panels.length < 1 || root.panels.length > 24)
    issue("$.panels", "Expected 1–24 panels");
  else
    for (const [i, value] of root.panels.entries()) {
      const path = `$.panels[${i}]`;
      const panel = obj(value, path, ["id", "chart", "group", "maxDistance"]);
      if (!panel) continue;
      if (!id(panel.id)) issue(`${path}.id`, "Expected safe panel id");
      else if (panelIds.has(panel.id)) issue(`${path}.id`, "Duplicate panel id");
      else panelIds.add(panel.id);
      optional(panel, "maxDistance", path, distance);
      const member = Object.hasOwn(panel, "group");
      const group = id(panel.group) ? groups.get(panel.group) : undefined;
      if (member && !group) issue(`${path}.group`, "Unknown group id");
      if (!member && Object.hasOwn(panel, "maxDistance"))
        issue(`${path}.maxDistance`, "Requires group");
      const result = parseChartSpec(panel.chart);
      if (!result.ok) {
        for (const problem of result.issues)
          issue(`${path}.chart${problem.path.slice(1)}`, problem.message);
        continue;
      }
      const chart = result.spec;
      if (!id(chart.dataset)) issue(`${path}.chart.dataset`, "Expected named local dataset id");
      if (!chart.title) issue(`${path}.chart.title`, "Dashboard chart requires accessible title");
      if (chart.layout?.width != null || chart.layout?.responsive === false)
        issue(`${path}.chart.layout`, "Dashboard owns responsive width");
      if (group) {
        if (!("x" in chart) || chart.x.scale !== group.xScale)
          issue(`${path}.chart.x`, "Grouped chart must have matching Cartesian X scale");
        if (chart.interaction?.zoom != null && chart.interaction.zoom !== (group.zoom ?? false))
          issue(`${path}.chart.interaction.zoom`, "Group owns the zoom setting");
      }
    }
  if (Object.hasOwn(root, "filters"))
    issues.push(...validateDashboardFilters(root.filters, panelIds));
  return issues.length ? { ok: false, issues } : { ok: true, spec: input as DashboardSpec };
};
