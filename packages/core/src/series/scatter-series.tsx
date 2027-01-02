import { useMemo } from "preact/hooks";
import { scatterPointKeys, type ScatterPointIdAccessor } from "../charts/scatter-point-key";
import type { ScatterCategoryContext } from "../charts/scatter-model";
import type { ScatterSizeScale } from "../charts/types";
import {
  ACTIVE_SCATTER_STROKE_WIDTH,
  buildScatterSeriesLayout,
  DEFAULT_SCATTER_STROKE_WIDTH,
  renderedScatterRadius,
} from "../charts/scatter-series-layout";
import { normalizeAccessor, useChartContext, type DataAccessor } from "../core";
import type { ScaleKind } from "../scales";
import { getCartesianPoints, useCartesianScales } from "./cartesian";
import type { RenderPoint } from "./mark-slots";
import { renderPointSlot } from "./mark-slots";

export interface ScatterSeriesProps<TDatum> {
  yKey: DataAccessor<TDatum, number | null | undefined>;
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ScaleKind;
  xDomain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
  yDomain?: readonly [number, number];
  yScale?: "linear" | "log";
  logBase?: number;
  id?: string;
  color?: string | ((datum: TDatum, index: number) => string);
  /** Marker radius in pixels for low-level composable usage. */
  radius?: number | ((datum: TDatum, index: number) => number);
  /** @deprecated Prefer {@link ScatterSeriesProps.radius}. */
  size?: number | ((datum: TDatum, index: number) => number);
  pointOpacity?: number | ((datum: TDatum, index: number) => number);
  sizeKey?: DataAccessor<TDatum, number | null | undefined>;
  sizeScale?: ScatterSizeScale;
  sizeDomain?: readonly [number, number];
  pointRadiusRange?: readonly [number, number];
  pointRadius?: number | ((datum: TDatum, index: number) => number);
  pointSize?: number | ((datum: TDatum, index: number) => number);
  seriesPointRadius?: number | ((datum: TDatum, index: number) => number);
  sortByRadius?: boolean;
  pointIdKey?: ScatterPointIdAccessor<TDatum>;
  activeIndex?: number | null;
  /** @internal */
  categoryContext?: ScatterCategoryContext<TDatum> | null;
  seriesLabel?: string;
  renderPoint?: RenderPoint<TDatum>;
  class?: string;
}

/** @internal Shared projection for SVG and the private renderer benchmark. */
export const useScatterSeriesGeometry = <TDatum,>({
  yKey,
  xKey,
  xScale,
  xDomain,
  yDomain,
  yScale,
  logBase,
  id,
  color = "var(--chart-1)",
  radius,
  size = 4,
  pointOpacity,
  sizeKey,
  sizeScale,
  sizeDomain,
  pointRadiusRange,
  pointRadius,
  pointSize,
  seriesPointRadius,
  sortByRadius,
  pointIdKey,
  categoryContext = null,
}: ScatterSeriesProps<TDatum>) => {
  const { data, xKey: contextXKey, plotArea } = useChartContext<TDatum>();
  const resolvedXKey = xKey ?? contextXKey;
  const readY = useMemo(() => normalizeAccessor(yKey), [yKey]);
  const scales = useCartesianScales({
    xKey: resolvedXKey,
    yKey,
    xScale,
    xDomain,
    yDomain,
    yScale,
    logBase,
  });
  const points = useMemo(
    () => getCartesianPoints(data, scales.xScale, scales.yScale, resolvedXKey, yKey),
    [data, resolvedXKey, scales.xScale, scales.yScale, yKey],
  );
  const seriesId = id ?? "series";
  const keys = useMemo(
    () => scatterPointKeys(points, seriesId, pointIdKey),
    [pointIdKey, points, seriesId],
  );
  const layouts = useMemo(
    () =>
      buildScatterSeriesLayout({
        points,
        seriesId,
        keys,
        color,
        activeIndex: null,
        pointOpacity,
        data,
        sizeKey,
        sizeScale,
        sizeDomain,
        pointRadiusRange,
        pointRadius,
        pointSize,
        seriesPointRadius,
        radius,
        size,
        categoryContext,
        sortByRadius,
      }),
    [
      points,
      seriesId,
      keys,
      color,
      pointOpacity,
      data,
      sizeKey,
      sizeScale,
      sizeDomain,
      pointRadiusRange,
      pointRadius,
      pointSize,
      seriesPointRadius,
      radius,
      size,
      categoryContext,
      sortByRadius,
    ],
  );

  return { layouts, plotArea, readY, seriesId };
};

export const ScatterSeries = <TDatum,>(props: ScatterSeriesProps<TDatum>) => {
  const { class: className, id, activeIndex = null, renderPoint, seriesLabel } = props;
  const { layouts, readY, seriesId } = useScatterSeriesGeometry(props);
  return (
    <g class={className} data-kamod-chart-scatter-series="" data-kamod-chart-series-id={id}>
      {layouts
        .filter((point) => point.visible)
        .map((point) => {
          const active = activeIndex === point.index;
          const renderedRadius = renderedScatterRadius(point.baseRadius, active);
          const slotContext = {
            datum: point.datum,
            index: point.index,
            seriesId,
            seriesLabel,
            value: readY(point.datum, point.index) ?? null,
            x: point.cx,
            y: point.cy,
            color: point.fill,
            opacity: point.opacity,
            active,
            hidden: false,
            key: point.key,
            pointRadius: renderedRadius,
          };

          if (renderPoint) {
            return (
              <g
                key={point.key}
                data-kamod-chart-scatter-point=""
                data-kamod-chart-base-radius={point.baseRadius}
                data-kamod-chart-category-id={point.categoryId ?? undefined}
              >
                {renderPointSlot(slotContext, renderPoint)}
              </g>
            );
          }

          return (
            <circle
              key={point.key}
              cx={point.cx}
              cy={point.cy}
              r={renderedRadius}
              fill={point.fill}
              fill-opacity={point.opacity}
              stroke="var(--chart-tooltip-background)"
              stroke-width={active ? ACTIVE_SCATTER_STROKE_WIDTH : DEFAULT_SCATTER_STROKE_WIDTH}
              stroke-opacity={point.opacity}
              data-kamod-chart-key={point.key}
              data-kamod-chart-base-radius={point.baseRadius}
              data-kamod-chart-category-id={point.categoryId ?? undefined}
              data-kamod-chart-active={active ? "true" : undefined}
            />
          );
        })}
    </g>
  );
};
