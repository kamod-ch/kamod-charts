import { useState } from "preact/hooks";
import { Chart, type DataAccessor } from "../core";
import { nonNegativeRadius, polarPoint, valueAngle } from "../series/polar";
import { Legend } from "../primitives";

export interface RadialBarSeries {
  id: string;
  label: string;
  value: number | null;
  color?: string;
}

export interface RadialBarChartProps {
  series: readonly RadialBarSeries[];
  min?: number;
  max?: number;
  startAngle?: number;
  endAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  gap?: number;
  showBackground?: boolean;
  width?: number;
  height?: number;
  title?: string;
}

const arc = (cx: number, cy: number, radius: number, start: number, end: number): string => {
  const safeRadius = nonNegativeRadius(radius);
  const from = polarPoint(cx, cy, safeRadius, start);
  const to = polarPoint(cx, cy, safeRadius, end);
  const large = Math.abs(end - start) > Math.PI ? 1 : 0;
  if (safeRadius === 0 || start === end) {
    return `M${from.x},${from.y}`;
  }
  return `M${from.x},${from.y} A${safeRadius},${safeRadius} 0 ${large} 1 ${to.x},${to.y}`;
};

export const RadialBarChart = ({
  series,
  min = 0,
  max = 100,
  startAngle = -Math.PI / 2,
  endAngle = Math.PI * 1.5,
  innerRadius = 28,
  outerRadius,
  gap = 4,
  showBackground = true,
  width = 360,
  height = 360,
  title = "Radial bars",
}: RadialBarChartProps) => {
  const [hidden, setHidden] = useState<string[]>([]);
  const visible = series.filter((entry) => !hidden.includes(entry.id));
  const room = Math.min(width, height) / 2 - 24;
  const outer = nonNegativeRadius(outerRadius ?? room);
  const track = nonNegativeRadius(Math.min(innerRadius, outer));
  const band = visible.length === 0 ? 0 : nonNegativeRadius((outer - track) / visible.length - gap);

  return (
    <div data-kamod-chart-radial="">
      <Chart data={series} width={width} height={height} title={title} role="group" tabIndex={0}>
        <g data-kamod-chart-radial-bars="">
          {visible.map((entry, index) => {
            const radius = nonNegativeRadius(track + band * index + band / 2);
            const angle =
              entry.value == null || !Number.isFinite(entry.value)
                ? null
                : valueAngle(entry.value, min, max, startAngle, endAngle);
            const full = angle != null && entry.value === max && angle.overflow == null;
            return (
              <g
                key={entry.id}
                data-kamod-chart-series-id={entry.id}
                data-label={entry.label}
                data-value={entry.value ?? ""}
                data-share={angle?.share ?? ""}
                data-angle-start={startAngle}
                data-angle-end={angle?.angle ?? ""}
                data-overflow={angle?.overflow ?? ""}
                data-full={full ? "true" : "false"}
                data-radius={radius}
              >
                {showBackground ? (
                  <path
                    d={arc(width / 2 - 16, height / 2 - 16, radius, startAngle, endAngle)}
                    fill="none"
                    stroke="var(--chart-grid)"
                    stroke-width={Math.max(band, 0)}
                    data-kamod-chart-radial-background=""
                  />
                ) : null}
                {angle ? (
                  <path
                    d={arc(width / 2 - 16, height / 2 - 16, radius, startAngle, angle.angle)}
                    fill="none"
                    stroke={entry.color ?? `var(--chart-${(index % 4) + 1})`}
                    stroke-width={Math.max(band, 0)}
                    data-kamod-chart-radial-bar=""
                  />
                ) : null}
                {angle?.overflow ? (
                  <circle
                    cx={polarPoint(width / 2 - 16, height / 2 - 16, radius, angle.angle).x}
                    cy={polarPoint(width / 2 - 16, height / 2 - 16, radius, angle.angle).y}
                    r={3}
                    data-kamod-chart-overflow=""
                  />
                ) : null}
              </g>
            );
          })}
        </g>
      </Chart>
      <Legend
        items={series.map((entry, index) => ({
          id: entry.id,
          label: entry.label,
          color: entry.color ?? `var(--chart-${(index % 4) + 1})`,
          hidden: hidden.includes(entry.id),
        }))}
        onToggle={(id) =>
          setHidden((current) =>
            current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
          )
        }
      />
    </div>
  );
};

export type { DataAccessor };
