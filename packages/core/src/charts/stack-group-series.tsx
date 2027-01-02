import { useMemo } from "preact/hooks";
import { getScalePosition } from "../axes";
import { normalizeAccessor, useChartContext, type DataAccessor } from "../core";
import type { ScaleKind } from "../scales";
import {
  getSignedStackValues,
  isDefinedStackSeriesIndex,
  type StackMissingMode,
} from "../series/stack";
import { useCartesianScales } from "../series/cartesian";

export interface StackGroupMember<TDatum> {
  id: string;
  key: DataAccessor<TDatum, number | null | undefined>;
  color?: string;
}

export const StackGroupSeries = <TDatum,>({
  members,
  xKey,
  xScale = "linear",
  xDomain,
  yDomain,
  geometryIndices,
  stackMissing = "zero",
}: {
  members: readonly StackGroupMember<TDatum>[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ScaleKind;
  xDomain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
  yDomain: readonly [number, number];
  geometryIndices?: readonly number[];
  stackMissing?: StackMissingMode;
}) => {
  const { data, xKey: contextXKey } = useChartContext<TDatum>();
  const resolvedXKey = xKey ?? contextXKey;
  const scales = useCartesianScales({
    xKey: resolvedXKey,
    yKey: members[0]?.key,
    xScale,
    xDomain,
    yDomain,
  });
  const readX = normalizeAccessor(resolvedXKey ?? ((_datum: TDatum, index: number) => index));
  const keep = geometryIndices ? new Set(geometryIndices) : null;
  const stackSeries = useMemo(
    () => members.map((member) => ({ id: member.id, value: member.key })),
    [members],
  );
  const layers = useMemo(() => getSignedStackValues(data, stackSeries), [data, stackSeries]);

  return (
    <g data-kamod-chart-stack-group="">
      {members.map((member, memberIndex) => (
        <g key={member.id} data-kamod-chart-series-id={member.id} data-kamod-chart-stack-member="">
          {layers[memberIndex]?.map((point, index) => {
            if (!point.defined || (keep && !keep.has(index))) {
              return null;
            }
            if (
              stackMissing === "gap" &&
              !isDefinedStackSeriesIndex(data[index] as TDatum, index, stackSeries, memberIndex)
            ) {
              return null;
            }
            const xValue = readX(data[index] as TDatum, index);
            const x =
              xValue == null ? null : (getScalePosition(scales.xScale, xValue as never) ?? null);
            const y = scales.yScale(point.y1 as never);
            if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) {
              return null;
            }
            return (
              <circle
                key={`${member.id}-${index}`}
                cx={x}
                cy={y}
                r={3}
                fill={member.color ?? "currentColor"}
                data-kamod-chart-stack-point=""
                data-kamod-chart-index={index}
                data-kamod-chart-value={point.value ?? ""}
                data-kamod-chart-stack-start={point.y0}
                data-kamod-chart-stack-end={point.y1}
              />
            );
          })}
        </g>
      ))}
    </g>
  );
};
