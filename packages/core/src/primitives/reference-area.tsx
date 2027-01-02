import { useChartContext, type DataAccessor } from "../core";
import type { DomainPadding, ScaleKind } from "../scales";
import { useAxisScale } from "../axes/axis-scale";
import {
  resolveHorizontalReferenceArea,
  resolveVerticalReferenceArea,
} from "./reference-area-geometry";

export interface ReferenceAreaProps<TDatum> {
  x1?: string | number | Date;
  x2?: string | number | Date;
  y1?: string | number | Date;
  y2?: string | number | Date;
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  yKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ScaleKind;
  yScale?: ScaleKind;
  xDomain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
  yDomain?: readonly [number, number] | readonly [Date, Date] | readonly string[];
  xPadding?: number | DomainPadding;
  yPadding?: number | DomainPadding;
  id?: string;
  label?: string;
  fill?: string;
  fillOpacity?: number;
  class?: string;
  showArea?: boolean;
  showLabel?: boolean;
}

const hasCompletePair = (start: unknown, end: unknown): boolean => start != null && end != null;

export const ReferenceArea = <TDatum,>({
  x1,
  x2,
  y1,
  y2,
  xKey,
  yKey,
  xScale,
  yScale = "linear",
  xDomain,
  yDomain,
  xPadding,
  yPadding,
  id,
  label,
  fill = "var(--chart-reference-area)",
  fillOpacity = 0.35,
  class: className,
  showArea = true,
  showLabel = true,
}: ReferenceAreaProps<TDatum>) => {
  const { plotArea } = useChartContext<TDatum>();
  const vertical = hasCompletePair(x1, x2);
  const horizontal = hasCompletePair(y1, y2);

  if (vertical === horizontal) {
    return null;
  }

  const xAxisScale = useAxisScale<TDatum>({
    dataKey: xKey,
    scale: xScale,
    domain: xDomain,
    padding: xPadding,
    orientation: "x",
  });
  const yAxisScale = useAxisScale<TDatum>({
    dataKey: yKey,
    scale: yScale,
    domain: yDomain,
    padding: yPadding,
    orientation: "y",
  });

  const rect = vertical
    ? resolveVerticalReferenceArea(
        xAxisScale,
        x1 as string | number | Date,
        x2 as string | number | Date,
        plotArea.width,
        plotArea.height,
      )
    : resolveHorizontalReferenceArea(
        yAxisScale,
        y1 as string | number | Date,
        y2 as string | number | Date,
        plotArea.width,
        plotArea.height,
      );

  if (!rect || !Number.isFinite(rect.width) || !Number.isFinite(rect.height)) {
    return null;
  }

  const labelWidth = label ? Math.max(28, label.length * 6.4 + 10) : 0;
  const labelFits = Boolean(label) && rect.width >= 36;
  const labelX = rect.x + 6;
  const labelY = rect.y + 13;

  return (
    <g
      id={id}
      class={className}
      data-kamod-chart-reference-area={showArea ? "" : undefined}
      data-kamod-chart-reference-area-label={showLabel && labelFits ? "" : undefined}
      aria-hidden="true"
      pointerEvents="none"
    >
      {showArea ? (
        <rect
          x={rect.x}
          y={rect.y}
          width={rect.width}
          height={rect.height}
          fill={fill}
          fill-opacity={fillOpacity}
        />
      ) : null}
      {showLabel && labelFits ? (
        <>
          <rect
            x={labelX - 3}
            y={labelY - 11}
            width={Math.min(labelWidth, Math.max(0, rect.width - 6))}
            height={14}
            rx={3}
            fill="var(--background, white)"
            fill-opacity={0.88}
          />
          <text
            x={labelX}
            y={labelY}
            fill="currentColor"
            font-size="11"
            font-weight="600"
            pointerEvents="none"
          >
            {label}
          </text>
        </>
      ) : null}
    </g>
  );
};
