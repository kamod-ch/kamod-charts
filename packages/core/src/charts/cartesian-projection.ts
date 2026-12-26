import { createBandScale, createLinearScale, createPointScale, createTimeScale } from "../scales";
import type { NumericDomain, TimeDomain } from "../scales";

/** Shared with `createBandScale` defaults so axes, bars, and lines use one band. */
export const CATEGORY_BAND_PADDING = {
  paddingInner: 0.2,
  paddingOuter: 0.05,
  align: 0.5,
} as const;

export const toCategoryKey = (
  value: string | number | Date | null | undefined,
  index = 0,
): string => {
  if (value == null) {
    return String(index);
  }

  return value instanceof Date ? value.toISOString() : String(value);
};

export type CategoryLocation = {
  start: number;
  bandwidth: number;
  midpoint: number;
};

export type CategoryProjection = {
  kind: "band" | "point";
  domain: readonly string[];
  bandwidth: number;
  locate: (
    value: string | number | Date | null | undefined,
    index?: number,
  ) => CategoryLocation | null;
};

export const createCategoryProjection = ({
  kind,
  domain,
  range,
}: {
  kind: "band" | "point";
  domain: readonly string[];
  range: readonly [number, number];
}): CategoryProjection => {
  const scale =
    kind === "band"
      ? createBandScale({ domain, range, ...CATEGORY_BAND_PADDING })
      : createPointScale({ domain, range });
  const bandwidth = kind === "band" ? scale.bandwidth() : 0;

  return {
    kind,
    domain,
    bandwidth,
    locate: (value, index = 0) => {
      const start = scale(toCategoryKey(value, index));
      if (start == null) {
        return null;
      }

      return { start, bandwidth, midpoint: start + bandwidth / 2 };
    },
  };
};

/** Applies `nice` once and returns the domain a scale must use with `nice: false`. */
export const resolveDisplayedNumericDomain = (
  domain: NumericDomain,
  nice?: boolean | number,
): NumericDomain => {
  if (!nice) {
    return [domain[0], domain[1]];
  }

  const [start, end] = createLinearScale({ domain, range: [0, 1], nice }).domain();
  return [start ?? domain[0], end ?? domain[1]];
};

export const resolveDisplayedTimeDomain = (
  domain: TimeDomain,
  nice?: boolean | number,
): TimeDomain => {
  if (!nice) {
    return [domain[0], domain[1]];
  }

  const [start, end] = createTimeScale({ domain, range: [0, 1], nice }).domain();
  return [start ?? domain[0], end ?? domain[1]];
};
