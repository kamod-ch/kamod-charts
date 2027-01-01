import type { DataAccessor } from "../core";
import { normalizeAccessor } from "../core";
import { estimateTickLabelWidth } from "../axes/tick-collision";
import type { ChartXViewportDomain } from "./x-viewport";
import { getSeriesId } from "./series-identity";
import type { CartesianSeriesConfig } from "./types";

export type CalloutPreferredPosition = "top" | "bottom" | "left" | "right";

export interface ChartCallout<TDatum> {
  id?: string;
  x: string | number | Date;
  y?: number;
  seriesId?: string;
  title: string;
  text: string;
  mobileText?: string;
  preferred?: CalloutPreferredPosition;
  priority?: number;
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
}

export interface ResolvedCallout<TDatum> {
  id: string;
  index: number;
  x: string | number | Date;
  y: number;
  title: string;
  text: string;
  mobileText: string;
  preferred: CalloutPreferredPosition;
  priority: number;
  datum?: TDatum;
}

export interface PlacedCallout extends ResolvedCallout<unknown> {
  plotX: number;
  plotY: number;
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  lines: readonly string[];
}

export interface OccupiedBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MOBILE_WIDTH = 480;
const MAX_LINES = 3;
const MAX_BOX_WIDTH = 148;
const LINE_HEIGHT = 13;
const BOX_PAD = 6;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const xAsNumber = (value: string | number | Date | null | undefined): number | null => {
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }
  return isFiniteNumber(value) ? value : null;
};

const sameX = (
  left: string | number | Date | null | undefined,
  right: string | number | Date,
): boolean => {
  if (left == null) {
    return false;
  }
  if (left instanceof Date && right instanceof Date) {
    return left.getTime() === right.getTime();
  }
  if (left instanceof Date || right instanceof Date) {
    return xAsNumber(left) === xAsNumber(right);
  }
  return String(left) === String(right);
};

const inWindow = (
  xValue: string | number | Date,
  xDomain: ChartXViewportDomain | undefined,
): boolean => {
  if (!xDomain) {
    return true;
  }
  const numeric = xAsNumber(xValue);
  if (numeric == null) {
    return true;
  }
  const min = xAsNumber(xDomain[0]);
  const max = xAsNumber(xDomain[1]);
  if (min == null || max == null) {
    return true;
  }
  return numeric >= min && numeric <= max;
};

export const wrapCalloutText = (text: string, maxWidth = MAX_BOX_WIDTH): string[] => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (estimateTickLabelWidth(next) <= maxWidth || current === "") {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
    if (lines.length === MAX_LINES) {
      break;
    }
  }
  if (current && lines.length < MAX_LINES) {
    lines.push(current);
  }
  if (lines.length === MAX_LINES && words.join(" ") !== lines.join(" ")) {
    const last = lines[MAX_LINES - 1]!;
    lines[MAX_LINES - 1] =
      last.length > 1 ? `${last.slice(0, Math.max(1, last.length - 1))}…` : last;
  }
  return lines;
};

const lookupY = <TDatum>(
  data: readonly TDatum[],
  xKey: DataAccessor<TDatum, string | number | Date | null | undefined> | undefined,
  series: readonly CartesianSeriesConfig<TDatum>[],
  callout: ChartCallout<TDatum>,
  hiddenSeriesIds: readonly string[],
): { y: number; datum: TDatum } | null => {
  if (isFiniteNumber(callout.y)) {
    return { y: callout.y, datum: data[0] as TDatum };
  }
  const hidden = new Set(hiddenSeriesIds);
  const visible = series.filter((entry, index) => {
    const id = getSeriesId(entry, index);
    return !entry.hidden && !hidden.has(id);
  });
  const target =
    (callout.seriesId
      ? visible.find((entry) => {
          const originalIndex = series.indexOf(entry);
          return getSeriesId(entry, originalIndex) === callout.seriesId;
        })
      : visible[0]) ?? null;
  if (!target) {
    return null;
  }
  const readX = normalizeAccessor(
    callout.xKey ?? xKey ?? ((_datum: TDatum, index: number) => index),
  );
  const readY = normalizeAccessor(target.key);
  for (let index = 0; index < data.length; index += 1) {
    const datum = data[index]!;
    if (!sameX(readX(datum, index), callout.x)) {
      continue;
    }
    const y = readY(datum, index);
    if (!isFiniteNumber(y)) {
      return null;
    }
    return { y, datum };
  }
  return null;
};

export const resolveCallouts = <TDatum>(options: {
  data: readonly TDatum[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  series: readonly CartesianSeriesConfig<TDatum>[];
  callouts: readonly ChartCallout<TDatum>[];
  hiddenSeriesIds?: readonly string[];
  xDomain?: ChartXViewportDomain;
}): ResolvedCallout<TDatum>[] => {
  const resolved: ResolvedCallout<TDatum>[] = [];
  options.callouts.forEach((callout, index) => {
    if (!inWindow(callout.x, options.xDomain)) {
      return;
    }
    const found = lookupY(
      options.data,
      options.xKey,
      options.series,
      callout,
      options.hiddenSeriesIds ?? [],
    );
    if (!found) {
      return;
    }
    resolved.push({
      id: callout.id ?? `callout-${index + 1}`,
      index,
      x: callout.x,
      y: found.y,
      title: callout.title,
      text: callout.text,
      mobileText: callout.mobileText ?? callout.text,
      preferred: callout.preferred ?? "top",
      priority: callout.priority ?? 0,
      datum: found.datum,
    });
  });
  return resolved.sort((left, right) => right.priority - left.priority || left.index - right.index);
};

const overlaps = (left: OccupiedBox, right: OccupiedBox): boolean =>
  left.x < right.x + right.width &&
  left.x + left.width > right.x &&
  left.y < right.y + right.height &&
  left.y + left.height > right.y;

const clampBox = (box: OccupiedBox, plotWidth: number, plotHeight: number): OccupiedBox => ({
  ...box,
  x: Math.min(Math.max(0, box.x), Math.max(0, plotWidth - box.width)),
  y: Math.min(Math.max(0, box.y), Math.max(0, plotHeight - box.height)),
});

export const inferCalloutXScale = <TDatum>(
  data: readonly TDatum[],
  xKey: DataAccessor<TDatum, string | number | Date | null | undefined> | undefined,
  xScale?: "linear" | "time" | "band" | "point",
): "linear" | "time" | "band" | "point" => {
  if (xScale) {
    return xScale;
  }
  const readX = normalizeAccessor(xKey ?? ((_datum: TDatum, index: number) => index));
  for (let index = 0; index < data.length; index += 1) {
    const value = readX(data[index]!, index);
    if (value instanceof Date) {
      return "time";
    }
    if (typeof value === "string") {
      return "point";
    }
    if (typeof value === "number") {
      return "linear";
    }
  }
  return "linear";
};

export const calloutsUseList = (chartWidth: number): boolean => chartWidth < MOBILE_WIDTH;

export const layoutCallouts = (options: {
  callouts: readonly ResolvedCallout<unknown>[];
  plotWidth: number;
  plotHeight: number;
  project: (callout: ResolvedCallout<unknown>) => { x: number; y: number } | null;
  occupied?: readonly OccupiedBox[];
}): PlacedCallout[] => {
  const occupied: OccupiedBox[] = [...(options.occupied ?? [])];
  const placed: PlacedCallout[] = [];

  for (const callout of options.callouts) {
    const projected = options.project(callout);
    if (!projected) {
      continue;
    }
    const lines = [callout.title, ...wrapCalloutText(callout.text)];
    const textWidth = lines.reduce((max, line) => Math.max(max, estimateTickLabelWidth(line)), 48);
    const boxWidth = Math.min(MAX_BOX_WIDTH + BOX_PAD * 2, Math.max(72, textWidth + BOX_PAD * 2));
    const boxHeight = lines.length * LINE_HEIGHT + BOX_PAD * 2;
    const candidates: OccupiedBox[] = [
      {
        x: projected.x - boxWidth / 2,
        y: projected.y - boxHeight - 10,
        width: boxWidth,
        height: boxHeight,
      },
      {
        x: projected.x - boxWidth / 2,
        y: projected.y + 10,
        width: boxWidth,
        height: boxHeight,
      },
      {
        x: projected.x + 10,
        y: projected.y - boxHeight / 2,
        width: boxWidth,
        height: boxHeight,
      },
      {
        x: projected.x - boxWidth - 10,
        y: projected.y - boxHeight / 2,
        width: boxWidth,
        height: boxHeight,
      },
    ];
    const preferredIndex =
      callout.preferred === "bottom"
        ? 1
        : callout.preferred === "right"
          ? 2
          : callout.preferred === "left"
            ? 3
            : 0;
    const ordered = [
      candidates[preferredIndex]!,
      ...candidates.filter((_, index) => index !== preferredIndex),
    ];
    let chosen = clampBox(ordered[0]!, options.plotWidth, options.plotHeight);
    for (const candidate of ordered) {
      const next = clampBox(candidate, options.plotWidth, options.plotHeight);
      if (!occupied.some((box) => overlaps(next, box))) {
        chosen = next;
        break;
      }
    }
    occupied.push(chosen);
    placed.push({
      ...callout,
      plotX: projected.x,
      plotY: projected.y,
      boxX: chosen.x,
      boxY: chosen.y,
      boxWidth: chosen.width,
      boxHeight: chosen.height,
      lines,
    });
  }

  return placed;
};
