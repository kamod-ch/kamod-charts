import { scaleLinear } from "d3-scale";
import { estimateTickLabelWidth, type TickCollisionStrategy } from "../axes/tick-collision";
import { defaultChartMargin } from "../core/chart-layout";
import { formatChartAxisValue } from "../formatting/chart-format";
import { normalizeAccessor } from "../core";
import {
  inferPositiveDomain,
  isLogDomain,
  logBaselineMarkMessage,
  logIncludeZeroMessage,
  logNonPositiveDomainMessage,
  type NumericDomain,
} from "../scales";
import { inferCombinedNumericDomain } from "../series/cartesian";
import { inferGroupedDomain } from "../series/stack";
import { getSeriesId } from "./series-identity";
import type {
  ChartFormatOptions,
  ChartMargin,
  ComposedSeriesConfig,
  ComposedYAxisConfig,
} from "./types";

export const composedDuplicateYAxisMessage =
  "[kamod-charts] ComposedChart yAxes ids must be unique.";

export const composedYAxisOrientationMessage =
  "[kamod-charts] ComposedChart supports one left y axis and one right y axis.";

export const composedMissingDefaultYAxisMessage =
  "[kamod-charts] ComposedChart needs a left y axis when a series or reference omits yAxisId.";

export const composedConflictingYDomainMessage =
  "[kamod-charts] ComposedChart yDomain conflicts with the primary y axis domain. Set the domain on that axis.";

export const composedUnknownYAxisMessage = (id: string): string =>
  `[kamod-charts] ComposedChart has no y axis with id "${id}".`;

const MIN_PLOT_WIDTH = 64;
const TICK_GUTTER = 18;
const MIN_AUTO_MARGIN = 28;
const IMPLICIT_Y_AXIS_ID = "y";

export interface ResolvedComposedYAxis {
  id: string;
  orientation: "left" | "right";
  domain: NumericDomain;
  scale: "linear" | "log";
  logBase?: number;
  primary: boolean;
  label?: string;
  tickValues?: readonly number[];
  formatValue: (value: number | null) => string;
  tickFormatter: (value: number, index: number) => string;
  maxTickLabelWidth?: number;
  tickCollision?: TickCollisionStrategy;
}

export interface ResolvedComposedYAxes {
  explicit: boolean;
  error: string | null;
  axes: readonly ResolvedComposedYAxis[];
  primary: ResolvedComposedYAxis;
  margin?: ChartMargin;
}

const styleHasSymbol = (style: Intl.NumberFormatOptions["style"] | undefined): boolean =>
  style === "percent" || style === "currency" || style === "unit";

export const formatComposedAxisValue = (
  value: number | null,
  axis: Pick<ComposedYAxisConfig, "unit" | "format" | "tickFormatter">,
  chartFormat?: ChartFormatOptions,
): string => {
  if (value == null || !Number.isFinite(value)) {
    return "";
  }
  const style = axis.format?.number?.style;
  if (axis.tickFormatter) {
    const formatted = axis.tickFormatter(value, 0);
    if (!axis.unit || styleHasSymbol(style) || formatted.includes(axis.unit)) {
      return formatted;
    }
    return `${formatted} ${axis.unit}`;
  }
  const formatted = formatChartAxisValue(value, {
    format: {
      locale: axis.format?.locale ?? chartFormat?.locale,
      timeZone: axis.format?.timeZone ?? chartFormat?.timeZone,
      number: axis.format?.number ?? chartFormat?.number,
      y: axis.format?.y ?? chartFormat?.y,
    },
    axis: "y",
  });
  if (!axis.unit || styleHasSymbol(style) || formatted.includes(axis.unit)) {
    return formatted;
  }
  return `${formatted} ${axis.unit}`;
};

const sampleTickValues = (
  domain: NumericDomain,
  ticks: readonly number[] | undefined,
): readonly number[] => {
  if (ticks && ticks.length > 0) {
    return ticks;
  }
  const generated = scaleLinear().domain([domain[0], domain[1]]).ticks(5);
  return generated.length > 0 ? generated : [domain[0], domain[1]];
};

const assignOrientations = (
  configs: readonly ComposedYAxisConfig[],
): { error: string | null; orientations: Map<string, "left" | "right"> } => {
  const orientations = new Map<string, "left" | "right">();
  const used = { left: false, right: false };
  for (const config of configs) {
    if (!config.orientation) {
      continue;
    }
    if (used[config.orientation]) {
      return { error: composedYAxisOrientationMessage, orientations };
    }
    used[config.orientation] = true;
    orientations.set(config.id, config.orientation);
  }
  for (const config of configs) {
    if (orientations.has(config.id)) {
      continue;
    }
    if (!used.left) {
      used.left = true;
      orientations.set(config.id, "left");
      continue;
    }
    if (!used.right) {
      used.right = true;
      orientations.set(config.id, "right");
      continue;
    }
    return { error: composedYAxisOrientationMessage, orientations };
  }
  return { error: null, orientations };
};

const preferredMargin = (labels: readonly string[], floor: number): number => {
  const widest = labels.reduce((max, label) => Math.max(max, estimateTickLabelWidth(label)), 0);
  return Math.max(floor, Math.ceil(widest + TICK_GUTTER));
};

const inferAxisDomain = <TDatum>(
  data: readonly TDatum[],
  assigned: readonly ComposedSeriesConfig<TDatum>[],
  includeZero: boolean,
): NumericDomain => {
  if (includeZero) {
    return inferGroupedDomain(
      data,
      assigned.map((entry, index) => ({
        id: getSeriesId(entry, index),
        value: entry.key,
      })),
    );
  }
  return inferCombinedNumericDomain(
    data,
    assigned.map((entry) => entry.key),
  );
};

export const groupSeriesByAxis = <T extends { entry: { yAxisId?: string } }>(
  entries: readonly T[],
  primaryId: string,
): Map<string, T[]> => {
  const groups = new Map<string, T[]>();
  for (const entry of entries) {
    const id = entry.entry.yAxisId ?? primaryId;
    const group = groups.get(id);
    if (group) {
      group.push(entry);
    } else {
      groups.set(id, [entry]);
    }
  }
  return groups;
};

export const resolveComposedYAxes = <TDatum>({
  data,
  series,
  visibleSeries,
  yAxes,
  yDomain,
  format,
  margin,
  width,
  tickCollision,
  referenceAxisIds = [],
}: {
  data: readonly TDatum[];
  series: readonly ComposedSeriesConfig<TDatum>[];
  visibleSeries: readonly ComposedSeriesConfig<TDatum>[];
  yAxes?: readonly ComposedYAxisConfig[];
  yDomain?: readonly [number, number];
  format?: ChartFormatOptions;
  margin?: ChartMargin;
  width: number;
  tickCollision?: TickCollisionStrategy;
  referenceAxisIds?: readonly (string | undefined)[];
}): ResolvedComposedYAxes => {
  const explicit = yAxes != null && yAxes.length > 0;
  const configs: readonly ComposedYAxisConfig[] = explicit
    ? yAxes
    : [{ id: IMPLICIT_Y_AXIS_ID, orientation: "left" }];
  const ids = configs.map((axis) => axis.id);
  const duplicate = ids.find((id, index) => ids.indexOf(id) !== index);
  const orientationResult = duplicate ? null : assignOrientations(configs);
  const orientations =
    orientationResult?.orientations ??
    new Map<string, "left" | "right">(configs.map((axis) => [axis.id, "left"]));
  const idSet = new Set(ids);
  const primaryConfig = configs.find((axis) => orientations.get(axis.id) === "left") ?? configs[0]!;
  const primaryId = primaryConfig.id;

  let error: string | null = null;
  if (duplicate) {
    error = composedDuplicateYAxisMessage;
  } else if (orientationResult?.error) {
    error = orientationResult.error;
  } else if (explicit && yDomain && primaryConfig.domain) {
    error = composedConflictingYDomainMessage;
  } else {
    const requested = [...series.map((entry) => entry.yAxisId), ...referenceAxisIds];
    const needsDefault = requested.some((id) => id == null);
    if (explicit && needsDefault && orientations.get(primaryId) !== "left") {
      error = composedMissingDefaultYAxisMessage;
    } else {
      const unknown = requested.find((id) => id != null && !idSet.has(id));
      if (unknown) {
        error = composedUnknownYAxisMessage(unknown);
      }
    }
  }

  const axes: ResolvedComposedYAxis[] = configs.map((config) => {
    const assigned = visibleSeries.filter((entry) => (entry.yAxisId ?? primaryId) === config.id);
    const scaleKind = config.scale ?? "linear";
    const includeZero = config.includeZero ?? assigned.some((entry) => entry.type === "bar");
    if (scaleKind === "log" && config.includeZero && !error) {
      error = logIncludeZeroMessage;
    }
    if (
      scaleKind === "log" &&
      assigned.some((entry) => entry.type === "bar" || entry.type === "area") &&
      !error
    ) {
      error = logBaselineMarkMessage;
    }
    let domain: NumericDomain;
    if (config.domain) {
      domain = [config.domain[0], config.domain[1]];
    } else if (!explicit && yDomain) {
      domain = [yDomain[0], yDomain[1]];
    } else if (explicit && config.id === primaryId && yDomain && !config.domain) {
      domain = [yDomain[0], yDomain[1]];
    } else if (scaleKind === "log") {
      const positive: number[] = [];
      for (const entry of assigned) {
        const read = normalizeAccessor(entry.key);
        for (const [index, datum] of data.entries()) {
          const raw = read(datum, index);
          if (typeof raw === "number" && raw > 0 && Number.isFinite(raw)) {
            positive.push(raw);
          }
        }
      }
      domain = inferPositiveDomain(positive);
    } else {
      domain = inferAxisDomain(data, assigned, includeZero);
    }
    if (scaleKind === "log" && !isLogDomain(domain)) {
      if (!error) {
        error = logNonPositiveDomainMessage;
      }
      domain = [1, 10];
    }
    const formatValue = (value: number | null) => formatComposedAxisValue(value, config, format);
    return {
      id: config.id,
      orientation: orientations.get(config.id) ?? "left",
      domain,
      scale: scaleKind,
      logBase: config.logBase,
      primary: config.id === primaryId,
      label: config.label,
      tickValues: config.ticks,
      formatValue,
      tickFormatter: (value: number) => formatValue(Number.isFinite(value) ? value : null),
    };
  });

  const primary = axes.find((axis) => axis.primary) ?? axes[0]!;
  if (!explicit) {
    return { explicit, error, axes, primary };
  }

  const labelsFor = (orientation: "left" | "right"): string[] =>
    axes
      .filter((axis) => axis.orientation === orientation)
      .flatMap((axis) => {
        const config = configs.find((entry) => entry.id === axis.id);
        return sampleTickValues(axis.domain, axis.tickValues).map((value) =>
          formatComposedAxisValue(value, config ?? { id: axis.id }, format),
        );
      });

  const leftLabels = labelsFor("left");
  const rightLabels = labelsFor("right");
  const hasRight = axes.some((axis) => axis.orientation === "right");
  let left = margin?.left ?? preferredMargin(leftLabels, defaultChartMargin.left);
  let right =
    margin?.right ??
    (hasRight ? preferredMargin(rightLabels, defaultChartMargin.right) : defaultChartMargin.right);
  let overflow = left + right + MIN_PLOT_WIDTH - width;
  if (overflow > 0 && width > 0) {
    if (margin?.left == null) {
      const take = Math.min(Math.max(0, left - MIN_AUTO_MARGIN), overflow);
      left -= take;
      overflow -= take;
    }
    if (margin?.right == null && overflow > 0) {
      const take = Math.min(Math.max(0, right - MIN_AUTO_MARGIN), overflow);
      right -= take;
    }
  }

  const collisionFor = (sideMargin: number, labels: readonly string[]) => {
    const available = Math.max(8, sideMargin - TICK_GUTTER);
    const widest = labels.reduce((max, label) => Math.max(max, estimateTickLabelWidth(label)), 0);
    if (widest <= available + 0.5) {
      return undefined;
    }
    return available;
  };
  const leftCap = collisionFor(left, leftLabels);
  const rightCap = collisionFor(right, rightLabels);
  for (const axis of axes) {
    const cap = axis.orientation === "right" ? rightCap : leftCap;
    if (cap == null) {
      continue;
    }
    axis.maxTickLabelWidth = cap;
    axis.tickCollision = tickCollision ?? "truncate";
  }

  return {
    explicit,
    error,
    axes,
    primary,
    margin: {
      top: margin?.top ?? defaultChartMargin.top,
      bottom: margin?.bottom ?? defaultChartMargin.bottom,
      left,
      right,
    },
  };
};
