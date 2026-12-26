import type { DataAccessor } from "../core";
import { normalizeAccessor } from "../core";
import type { NumericDomain } from "../scales";
import { getSignedStackValues, signedStackExtent, type StackSeries } from "../series/stack";

export const stackAxisMismatchMessage = (stackId: string): string =>
  `[kamod-charts] Stack "${stackId}" mixes series on different y axes.`;

export const stackUnitMismatchMessage = (stackId: string): string =>
  `[kamod-charts] Stack "${stackId}" mixes incompatible units.`;

export const stackGeometryMismatchMessage = (stackId: string): string =>
  `[kamod-charts] Stack "${stackId}" mixes incompatible mark types.`;

export const stackContinuousBarMessage =
  "[kamod-charts] stackId on bars needs a band x scale. Set barSize only for unstacked continuous bars.";

export type StackGeometry = "bar" | "line" | "area";

export interface StackGroupMember {
  id: string;
  stackId?: string;
  axisId?: string;
  unit?: string;
  geometry: StackGeometry;
}

export interface ResolvedStackGroup {
  /** Explicit stack id, or the series id when the series is free. */
  id: string;
  stacked: boolean;
  geometry: "bar" | "path";
  memberIds: string[];
}

export interface BarStackGroup {
  seriesIndexes: readonly number[];
  stacked: boolean;
}

const freeKey = (id: string): string => `\u0000free:${id}`;

const geometryFamily = (geometry: StackGeometry): "bar" | "path" =>
  geometry === "bar" ? "bar" : "path";

/**
 * Groups series by explicit `stackId`. The chart-level stacked flag assigns
 * series without an id to one group. An explicit id wins over that shorthand.
 * Free series stay beside the stacks and are not added into them.
 */
export const planStackGroups = (
  members: readonly StackGroupMember[],
  options?: { chartStacked?: boolean },
): { groups: ResolvedStackGroup[]; error: string | null } => {
  const buckets = new Map<string, StackGroupMember[]>();
  const order: string[] = [];

  for (const member of members) {
    const explicit = member.stackId != null && member.stackId !== "";
    const key = explicit ? member.stackId! : options?.chartStacked ? "stacked" : freeKey(member.id);
    if (!buckets.has(key)) {
      buckets.set(key, []);
      order.push(key);
    }
    buckets.get(key)?.push(member);
  }

  const groups: ResolvedStackGroup[] = [];
  for (const key of order) {
    const group = buckets.get(key) ?? [];
    const explicit = !key.startsWith("\u0000free:");
    const family = geometryFamily(group[0]?.geometry ?? "line");
    if (explicit) {
      const axis = group[0]?.axisId ?? "";
      const unit = group[0]?.unit ?? "";
      for (const member of group) {
        if ((member.axisId ?? "") !== axis) {
          return { groups: [], error: stackAxisMismatchMessage(key) };
        }
        if ((member.unit ?? "") !== unit) {
          return { groups: [], error: stackUnitMismatchMessage(key) };
        }
        if (geometryFamily(member.geometry) !== family) {
          return { groups: [], error: stackGeometryMismatchMessage(key) };
        }
      }
    }

    groups.push({
      id: explicit ? key : (group[0]?.id ?? key),
      stacked: explicit && group.length > 1,
      geometry: family,
      memberIds: group.map((member) => member.id),
    });
  }

  return { groups, error: null };
};

export const seriesUseExplicitStacks = (members: readonly { stackId?: string }[]): boolean =>
  members.some((member) => member.stackId != null && member.stackId !== "");

export const barStackGroupsFor = (
  members: readonly { id: string; stackId?: string; unit?: string; axisId?: string }[],
  chartStacked = false,
): { error: string | null; groups: BarStackGroup[] | null } => {
  if (!seriesUseExplicitStacks(members)) {
    return { error: null, groups: null };
  }

  const planned = planStackGroups(
    members.map((member) => ({ ...member, geometry: "bar" as const })),
    { chartStacked },
  );
  if (planned.error) {
    return { error: planned.error, groups: null };
  }

  const indexById = new Map(members.map((member, index) => [member.id, index]));
  return {
    error: null,
    groups: planned.groups
      .filter((group) => group.geometry === "bar")
      .map((group) => ({
        stacked: group.stacked,
        seriesIndexes: group.memberIds.map((id) => indexById.get(id) ?? -1),
      })),
  };
};

export const domainForBarStackGroups = <TDatum>(
  data: readonly TDatum[],
  series: readonly { key: DataAccessor<TDatum, number | null | undefined> }[],
  groups: readonly BarStackGroup[],
): NumericDomain => {
  let min = 0;
  let max = 0;

  const include = (value: number) => {
    min = Math.min(min, value);
    max = Math.max(max, value);
  };

  for (const group of groups) {
    const stackSeries: StackSeries<TDatum>[] = group.seriesIndexes.map((index) => ({
      id: String(index),
      value: series[index]?.key ?? (() => null),
    }));
    if (group.stacked) {
      const [low, high] = signedStackExtent(getSignedStackValues(data, stackSeries));
      include(low);
      include(high);
      continue;
    }

    for (const entry of stackSeries) {
      const read = normalizeAccessor(entry.value);
      for (const [index, datum] of data.entries()) {
        const raw = read(datum, index);
        if (typeof raw === "number" && Number.isFinite(raw)) {
          include(raw);
        }
      }
    }
  }

  if (min === max) {
    return [min - 1, max + 1];
  }

  return [min, max];
};

export const domainForResolvedGroups = <TDatum>(
  data: readonly TDatum[],
  seriesById: ReadonlyMap<string, { key: DataAccessor<TDatum, number | null | undefined> }>,
  groups: readonly ResolvedStackGroup[],
): NumericDomain => {
  let min = 0;
  let max = 0;
  const include = (value: number) => {
    min = Math.min(min, value);
    max = Math.max(max, value);
  };

  for (const group of groups) {
    const stackSeries: StackSeries<TDatum>[] = group.memberIds.map((id) => ({
      id,
      value: seriesById.get(id)?.key ?? (() => null),
    }));
    if (group.stacked) {
      const [low, high] = signedStackExtent(getSignedStackValues(data, stackSeries));
      include(low);
      include(high);
      continue;
    }
    for (const entry of stackSeries) {
      const read = normalizeAccessor(entry.value);
      for (const [index, datum] of data.entries()) {
        const raw = read(datum, index);
        if (typeof raw === "number" && Number.isFinite(raw)) {
          include(raw);
        }
      }
    }
  }

  if (min === max) {
    return [min - 1, max + 1];
  }

  return [min, max];
};
