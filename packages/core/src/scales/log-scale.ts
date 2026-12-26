import { scaleLog } from "d3-scale";
import type { NumericDomain } from "./domain";

export const logNonPositiveDomainMessage =
  "[kamod-charts] A logarithmic domain must use finite values greater than 0.";

export const logIncludeZeroMessage =
  "[kamod-charts] includeZero is not valid on a logarithmic scale.";

export const logBaselineMarkMessage =
  "[kamod-charts] Bars and areas use a zero baseline and cannot use a logarithmic y scale.";

export type LogChartScale = ReturnType<typeof scaleLog<number, number>>;

export interface LogScaleOptions {
  domain: NumericDomain;
  range: readonly [number, number];
  base?: number;
  nice?: boolean | number;
  clamp?: boolean;
}

/** Positive finite values only. A single value is padded by one decade. Empty input stays a valid fallback. */
export const inferPositiveDomain = (values: readonly number[]): NumericDomain => {
  if (values.length === 0) {
    return [1, 10];
  }
  const low = Math.min(...values);
  const high = Math.max(...values);
  if (low === high) {
    return [low / 10, high * 10];
  }
  return [low, high];
};

export const isLogDomain = (domain: readonly [number, number]): boolean => {
  const [start, end] = domain;
  return start > 0 && end > 0 && Number.isFinite(start) && Number.isFinite(end) && start !== end;
};

export const createLogScale = ({
  domain,
  range,
  base = 10,
  nice,
  clamp = false,
}: LogScaleOptions): LogChartScale => {
  if (!isLogDomain(domain)) {
    throw new Error(logNonPositiveDomainMessage);
  }

  const scale = scaleLog<number, number>()
    .base(base)
    .domain([domain[0], domain[1]])
    .range([...range])
    .clamp(clamp);

  if (nice) {
    scale.nice();
  }

  return scale;
};
