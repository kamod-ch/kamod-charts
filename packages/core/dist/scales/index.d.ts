import { ScaleBand, ScaleLinear, ScalePoint, ScaleTime } from 'd3-scale';
import { N as NumericDomain, T as TimeDomain } from '../domain-BYhrUH8d.js';
export { C as CategoricalDomain, a as ContinuousDomain, b as ContinuousDomainOptions, c as ContinuousDomainValue, D as DomainPadding, S as ScaleKind, e as ensureNumericDomain, i as includeZero, d as inferCategoricalDomain, f as inferNumericDomain, g as inferTimeDomain, t as toNumber } from '../domain-BYhrUH8d.js';
export { L as LogChartScale, a as LogScaleOptions, c as createLogScale, i as inferPositiveDomain, b as isLogDomain, l as logBaselineMarkMessage, d as logIncludeZeroMessage, e as logNonPositiveDomainMessage } from '../log-scale-SejrysdQ.js';
import '../types-DSgph6Vm.js';
import 'preact';

interface BandScaleOptions {
    domain: readonly string[];
    range: readonly [number, number];
    paddingInner?: number;
    paddingOuter?: number;
    align?: number;
    round?: boolean;
}
type BandChartScale = ScaleBand<string>;
declare const createBandScale: ({ domain, range, paddingInner, paddingOuter, align, round, }: BandScaleOptions) => BandChartScale;

interface LinearScaleOptions {
    domain: NumericDomain;
    range: readonly [number, number];
    nice?: boolean | number;
    clamp?: boolean;
}
type LinearChartScale = ScaleLinear<number, number, never>;
declare const createLinearScale: ({ domain, range, nice, clamp, }: LinearScaleOptions) => LinearChartScale;

interface PointScaleOptions {
    domain: readonly string[];
    range: readonly [number, number];
    padding?: number;
    align?: number;
    round?: boolean;
}
type PointChartScale = ScalePoint<string>;
declare const createPointScale: ({ domain, range, padding, align, round, }: PointScaleOptions) => PointChartScale;

interface TimeScaleOptions {
    domain: TimeDomain;
    range: readonly [number, number];
    nice?: boolean | number;
    clamp?: boolean;
}
type TimeChartScale = ScaleTime<number, number, never>;
declare const createTimeScale: ({ domain, range, nice, clamp, }: TimeScaleOptions) => TimeChartScale;

export { NumericDomain, TimeDomain, createBandScale, createLinearScale, createPointScale, createTimeScale };
export type { BandChartScale, BandScaleOptions, LinearChartScale, LinearScaleOptions, PointChartScale, PointScaleOptions, TimeChartScale, TimeScaleOptions };
