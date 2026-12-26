import { useMemo } from "preact/hooks";
import { pointKey, uniquifyKeys } from "../animation/keys";
import { normalizeAccessor, useChartContext, type DataAccessor } from "../core";
import type { ScaleKind } from "../scales";
import type { AreaFill } from "./area-fill";
import { isAreaGradientFill } from "./area-fill";
import {
  AreaGradientDef,
  AreaPointMarkers,
  createAreaGradientId,
  resolveAreaPathFill,
  resolveAreaStrokeStyle,
  shouldShowAreaPoints,
} from "./area-style";
import { getCartesianPoints, useCartesianScales } from "./cartesian";
import { applySeriesGeometry } from "./geometry-points";
import type { RenderPoint } from "./mark-slots";
import { buildAreaPath, type LineCurve } from "./paths";

export type { AreaFill, AreaGradientDirection, AreaGradientFill } from "./area-fill";

export interface AreaSeriesProps<TDatum> {
  dataKey: DataAccessor<TDatum, number | null | undefined>;
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ScaleKind;
  xDomain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
  yDomain?: readonly [number, number];
  baseline?: number;
  id?: string;
  color?: string;
  opacity?: number;
  fill?: AreaFill;
  curve?: LineCurve;
  outline?: boolean;
  strokeWidth?: number;
  strokeDasharray?: string;
  showPoints?: boolean | "auto";
  pointRadius?: number;
  activeIndex?: number | null;
  seriesLabel?: string;
  renderPoint?: RenderPoint<TDatum>;
  class?: string;
  geometryIndices?: readonly number[];
  geometryGapXs?: readonly number[];
}

export const AreaSeries = <TDatum,>({
  dataKey,
  xKey,
  xScale,
  xDomain,
  yDomain,
  baseline = 0,
  id,
  color = "var(--chart-1)",
  opacity = 0.2,
  fill = "solid",
  curve = "linear",
  outline = false,
  strokeWidth,
  strokeDasharray,
  showPoints = false,
  pointRadius = 2.5,
  activeIndex = null,
  seriesLabel,
  renderPoint,
  class: className,
  geometryIndices,
  geometryGapXs,
}: AreaSeriesProps<TDatum>) => {
  const { data, xKey: contextXKey, ids } = useChartContext<TDatum>();
  const readValue = useMemo(() => normalizeAccessor(dataKey), [dataKey]);
  const resolvedXKey = xKey ?? contextXKey;
  const seriesId = id ?? "series";
  const gradientId = createAreaGradientId(ids.root, seriesId);
  const scales = useCartesianScales({
    xKey: resolvedXKey,
    yKey: dataKey,
    xScale,
    xDomain,
    yDomain,
  });
  const baselineY = scales.yScale(baseline as never) ?? 0;
  const points = useMemo(
    () =>
      applySeriesGeometry(
        getCartesianPoints(data, scales.xScale, scales.yScale, resolvedXKey, dataKey),
        geometryIndices,
        geometryGapXs,
      ),
    [data, dataKey, geometryGapXs, geometryIndices, resolvedXKey, scales.xScale, scales.yScale],
  );
  const keys = uniquifyKeys(points.map((point) => pointKey(seriesId, point.xValue, point.index)));
  const path = useMemo(() => buildAreaPath(points, curve, baselineY), [baselineY, curve, points]);
  const pathFill = resolveAreaPathFill(fill, color, opacity, gradientId);
  const strokeStyle = resolveAreaStrokeStyle(outline, color, strokeWidth, strokeDasharray);
  const markerPoints = useMemo(
    () =>
      points.flatMap((point, pointIndex) => {
        if (!point.defined || point.x == null || point.y == null) {
          return [];
        }

        return [
          {
            key: keys[pointIndex] ?? pointKey(seriesId, point.xValue, point.index),
            index: point.index,
            x: point.x,
            y: point.y,
          },
        ];
      }),
    [keys, points, seriesId],
  );
  const renderPoints = shouldShowAreaPoints(showPoints, points.length);

  return (
    <g
      class={className}
      data-kamod-chart-area-series=""
      data-kamod-chart-series-id={id}
      data-kamod-chart-geometry-count={
        geometryIndices ? points.filter((point) => point.defined).length : undefined
      }
    >
      {isAreaGradientFill(fill) ? (
        <defs>
          <AreaGradientDef id={gradientId} color={color} fill={fill} opacity={opacity} />
        </defs>
      ) : null}
      <path
        d={path}
        fill={pathFill.fill}
        fill-opacity={pathFill.fillOpacity}
        stroke={strokeStyle.stroke}
        stroke-width={strokeStyle.strokeWidth}
        stroke-dasharray={strokeStyle.strokeDasharray}
      />
      {renderPoints ? (
        <AreaPointMarkers<TDatum>
          points={markerPoints}
          color={color}
          pointRadius={pointRadius}
          activeIndex={activeIndex}
          seriesId={seriesId}
          seriesLabel={seriesLabel}
          renderPoint={renderPoint}
          readDatum={(index) => data[index] as TDatum}
          readValue={(datum, index) => readValue(datum, index) ?? null}
        />
      ) : null}
    </g>
  );
};
