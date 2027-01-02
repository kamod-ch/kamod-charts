import { DataAccessor } from '../charts/radial-bar-chart.js';
import { ScaleKind, DomainPadding } from '../index.js';
import { A as AxisScale } from '../ticks-B_KtcBMN.js';
export { a as AxisTick, b as AxisTickValue, g as getScalePosition, c as getTicks } from '../ticks-B_KtcBMN.js';
import * as preact from 'preact';
import { T as TickCollisionOptions } from '../tick-collision-DmNK1AU3.js';
export { P as PreparedAxisTick, a as TickCollisionStrategy, e as estimateTickLabelWidth, p as prepareAxisTicks, t as truncateTickLabel } from '../tick-collision-DmNK1AU3.js';
import 'd3-scale';
import '../log-scale-SejrysdQ.js';

interface AxisScaleOptions<TDatum> {
    dataKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
    scale?: ScaleKind;
    domain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
    padding?: number | DomainPadding;
    nice?: boolean | number;
    tickCount?: number;
    orientation: "x" | "y";
}
declare const useAxisScale: <TDatum>({ dataKey, scale, domain, padding, nice, orientation, }: AxisScaleOptions<TDatum>) => AxisScale;

type TickValue = string | number | Date;
type TickFormatter<TValue extends TickValue = TickValue> = (value: TValue, index: number) => string;
interface TickFormatOptions<TValue extends TickValue = TickValue> {
    formatter?: TickFormatter<TValue>;
    formatSpecifier?: string;
}
/** SI-style compact labels (e.g. 52k) when magnitudes exceed typical left-margin width. */
declare const inferNumericTickFormatSpecifier: (domain: readonly [number, number]) => string | undefined;
declare const formatTick: <TValue extends TickValue>(value: TValue, index: number, options?: TickFormatOptions<TValue>) => string;

interface XAxisProps<TDatum> extends TickCollisionOptions {
    dataKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
    scale?: ScaleKind;
    domain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
    padding?: number | DomainPadding;
    nice?: boolean | number;
    tickCount?: number;
    tickFormatter?: TickFormatter;
    formatSpecifier?: string;
    label?: string;
    tickRotation?: number;
    tickLabelOffset?: number;
    class?: string;
}
declare const XAxis: <TDatum>({ dataKey, scale, domain, padding, nice, tickCount, tickFormatter, formatSpecifier, label, tickRotation, tickLabelOffset, tickCollision, maxTickLabelLength, maxTickLabelWidth, class: className, }: XAxisProps<TDatum>) => preact.JSX.Element;

interface YAxisProps<TDatum> extends TickCollisionOptions {
    dataKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
    scale?: ScaleKind;
    domain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
    padding?: number | DomainPadding;
    nice?: boolean | number;
    tickCount?: number;
    tickValues?: readonly (string | number | Date)[];
    tickFormatter?: TickFormatter;
    formatSpecifier?: string;
    label?: string;
    class?: string;
    id?: string;
    orientation?: "left" | "right";
}
declare const YAxis: <TDatum>({ dataKey, scale, domain, padding, nice, tickCount, tickValues, tickFormatter, formatSpecifier, label, tickCollision, maxTickLabelLength, maxTickLabelWidth, class: className, id, orientation, }: YAxisProps<TDatum>) => preact.JSX.Element;

export { AxisScale, TickCollisionOptions, XAxis, YAxis, formatTick, inferNumericTickFormatSpecifier, useAxisScale };
export type { AxisScaleOptions, TickFormatOptions, TickFormatter, TickValue, XAxisProps, YAxisProps };
