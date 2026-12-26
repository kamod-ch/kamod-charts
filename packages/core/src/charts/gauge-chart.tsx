import { Chart } from "../core";
import { nonNegativeRadius, polarPoint, valueAngle } from "../series/polar";

export interface GaugeThreshold {
  value: number;
  label: string;
  color?: string;
}

export interface GaugeChartProps {
  value: number | null;
  min?: number;
  max?: number;
  unit?: string;
  target?: number;
  thresholds?: readonly GaugeThreshold[];
  label?: string;
  status?: string;
  width?: number;
  height?: number;
  showPointer?: boolean;
}

export const GaugeChart = ({
  value,
  min = 0,
  max = 100,
  unit = "",
  target,
  thresholds = [],
  label = "Gauge",
  status,
  width = 280,
  height = 180,
  showPointer = false,
}: GaugeChartProps) => {
  const invalidRange = !(max > min);
  const missing = value == null || !Number.isFinite(value);
  const placed = !invalidRange && !missing ? valueAngle(value, min, max, Math.PI, 0) : null;
  const text = missing ? "–" : `${value}${unit ? ` ${unit}` : ""}`;
  const statusText =
    status ??
    (placed?.overflow === "above"
      ? "above range"
      : placed?.overflow === "below"
        ? "below range"
        : "in range");
  const radius = nonNegativeRadius(Math.min(width, height) / 2 - 16);
  const center = { x: width / 2, y: height - 24 };

  return (
    <Chart data={[{ value }]} width={width} height={height} role="img" description={statusText}>
      <g
        data-kamod-chart-gauge=""
        data-status={
          invalidRange ? "invalid-range" : missing ? "missing" : (placed?.overflow ?? "in-range")
        }
        role={invalidRange || missing ? undefined : "meter"}
        aria-valuemin={invalidRange || missing ? undefined : min}
        aria-valuemax={invalidRange || missing ? undefined : max}
        aria-valuenow={invalidRange || missing ? undefined : value}
        aria-valuetext={invalidRange ? "Invalid range" : `${text}, ${statusText}`}
      >
        {invalidRange ? (
          <text x={center.x} y={center.y} text-anchor="middle">
            Invalid range
          </text>
        ) : (
          <>
            <path
              d={`M${polarPoint(center.x, center.y, radius, Math.PI).x},${polarPoint(center.x, center.y, radius, Math.PI).y} A${radius},${radius} 0 0 1 ${polarPoint(center.x, center.y, radius, 0).x},${polarPoint(center.x, center.y, radius, 0).y}`}
              fill="none"
              stroke="var(--chart-grid)"
              stroke-width="12"
              data-kamod-chart-gauge-track=""
            />
            {placed ? (
              <path
                d={`M${polarPoint(center.x, center.y, radius, Math.PI).x},${polarPoint(center.x, center.y, radius, Math.PI).y} A${radius},${radius} 0 ${placed.angle - Math.PI > Math.PI ? 1 : 0} 1 ${polarPoint(center.x, center.y, radius, placed.angle).x},${polarPoint(center.x, center.y, radius, placed.angle).y}`}
                fill="none"
                stroke="var(--chart-1)"
                stroke-width="12"
                data-kamod-chart-gauge-value=""
                data-angle={placed.angle}
                data-midpoint={(Math.PI + 0) / 2}
              />
            ) : null}
            {thresholds.map((threshold, index) => {
              const marker = valueAngle(threshold.value, min, max, Math.PI, 0);
              const point = polarPoint(center.x, center.y, radius, marker.angle);
              return (
                <circle
                  key={`${threshold.label}-${index}`}
                  cx={point.x}
                  cy={point.y}
                  r={4}
                  fill={threshold.color ?? "var(--chart-3)"}
                  data-kamod-chart-gauge-threshold=""
                  data-value={threshold.value}
                  data-label={threshold.label}
                />
              );
            })}
            {target != null ? (
              <circle
                cx={
                  polarPoint(
                    center.x,
                    center.y,
                    radius,
                    valueAngle(target, min, max, Math.PI, 0).angle,
                  ).x
                }
                cy={
                  polarPoint(
                    center.x,
                    center.y,
                    radius,
                    valueAngle(target, min, max, Math.PI, 0).angle,
                  ).y
                }
                r={3}
                data-kamod-chart-gauge-target=""
              />
            ) : null}
            {showPointer && placed ? (
              <line
                x1={center.x}
                y1={center.y}
                x2={polarPoint(center.x, center.y, radius - 8, placed.angle).x}
                y2={polarPoint(center.x, center.y, radius - 8, placed.angle).y}
                data-kamod-chart-gauge-pointer=""
              />
            ) : null}
            <text
              x={center.x}
              y={center.y - 8}
              text-anchor="middle"
              data-kamod-chart-gauge-value-text=""
            >
              {text}
            </text>
            <text
              x={center.x}
              y={center.y + 12}
              text-anchor="middle"
              data-kamod-chart-gauge-status=""
            >
              {label}: {statusText}
            </text>
          </>
        )}
      </g>
    </Chart>
  );
};
