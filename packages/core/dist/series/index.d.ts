import { C as CartesianPoint } from '../cartesian-CTdQINbZ.js';
export { a as CartesianScaleOptions, i as inferCombinedNumericDomain } from '../cartesian-CTdQINbZ.js';
import { s as StackSeries, au as StackedValue, t as StackMissingMode } from '../types-BRfFUClc.js';
export { j as AreaFill, x as AreaGradientDirection, y as AreaGradientFill, E as BarRenderContext, m as CircularVariant, a3 as DEFAULT_INNER_RADIUS_RATIO, a4 as DEFAULT_PIE_ACTIVE_OFFSET, a7 as FULL_PIE_END_ANGLE, a8 as FULL_PIE_START_ANGLE, a9 as HALF_PIE_CENTER_Y_RATIO, aa as HALF_PIE_END_ANGLE, ab as HALF_PIE_START_ANGLE, k as LineCurve, ad as MAX_INNER_RADIUS_RATIO, ae as PieDatum, af as PieLabelCollision, ag as PieLabelLineOptions, ah as PieLabelOptions, P as PieLabels, ai as PieLayoutLabelOptions, aj as PieLayoutPlotArea, o as PieRose, al as PieRoseOptions, p as PieSliceContext, n as PieSortComparator, an as PointRenderContext, ao as RenderBar, R as RenderPoint, ap as ResolvePieLayoutOptions, aq as ResolvedPieLayout, av as computeOutsideLabelGeometry, aw as computeOutsideLabelGutter, ax as computeRoseOuterRadius, ay as getSignedStackValues, az as getStackedValues, aA as inferGroupedDomain, aB as inferStackedDomain, aC as isCompleteStackIndex, aD as isDefinedStackBaselineIndex, aE as isDefinedStackSeriesIndex, aF as isFiniteStackValue, aG as layoutPieLabels, aH as normalizePieData, aI as normalizePieValue, aJ as normalizeRoseScale, aK as resolveNextActiveIndexAfterHide, aL as resolvePieLabelOptions, aM as resolvePieLayout, aN as resolvePieOuterRadius, aO as resolvePieRoseOptions, aP as resolveRoseMinRadius, aQ as signedStackExtent } from '../types-BRfFUClc.js';
export { A as AreaSeries, a as AreaSeriesProps, B as BarSeries, b as BarSeriesProps, L as LineSeries, c as LineSeriesProps, P as PieSeries, d as PieSeriesProps, S as ScatterSeries, e as ScatterSeriesProps, f as StackedAreaSeries, g as StackedAreaSeriesProps, h as StackedLineSeries, i as StackedLineSeriesEntry, j as StackedLineSeriesProps } from '../stacked-line-series-CuAhibiT.js';
import { DataAccessor } from '../charts/radial-bar-chart.js';
import { AxisScale } from '../axes/index.js';
import '../domain-BYhrUH8d.js';
import 'preact';
import '../types-vhy5Wa3f.js';
import '../tick-collision-DmNK1AU3.js';
import '../x-viewport-hoWGuPqn.js';
import 'd3-scale';
import '../log-scale-SejrysdQ.js';

declare const stackedLayerToCartesianPoints: <TDatum>(layer: readonly StackedValue<TDatum>[], valueKey: DataAccessor<TDatum, number | null | undefined>, xScale: AxisScale, yScale: AxisScale, xKey: DataAccessor<TDatum, string | number | Date | null | undefined> | undefined, connectNulls: boolean, stackMissing?: StackMissingMode, stackSeries?: readonly StackSeries<TDatum>[]) => CartesianPoint<TDatum>[];
declare const getStackedSeriesValueAt: <TDatum>(data: readonly TDatum[], series: readonly StackSeries<TDatum>[], seriesId: string, index: number) => StackedValue<TDatum> | null;

export { CartesianPoint, StackMissingMode, StackSeries, StackedValue, getStackedSeriesValueAt, stackedLayerToCartesianPoints };
