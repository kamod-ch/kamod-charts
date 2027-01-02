import { Chart, useChartContext } from "../core";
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
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  showPointer?: boolean;
}

const gaugeMargin = { top: 10, right: 12, bottom: 8, left: 12 };
const START_ANGLE = Math.PI;
const END_ANGLE = Math.PI * 2;
const MID_ANGLE = (START_ANGLE + END_ANGLE) / 2;

const formatGaugeNumber = (value: number): string => {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return (Math.round(value * 10) / 10).toFixed(1);
};

const formatGaugeValue = (value: number | null, unit: string): string => {
  if (value == null || !Number.isFinite(value)) {
    return "–";
  }
  return `${formatGaugeNumber(value)}${unit ? ` ${unit}` : ""}`;
};

const arcPath = (cx: number, cy: number, radius: number, start: number, end: number): string => {
  const from = polarPoint(cx, cy, radius, start);
  const to = polarPoint(cx, cy, radius, end);
  if (radius <= 0 || start === end) {
    return `M${from.x},${from.y}`;
  }
  const large = Math.abs(end - start) > Math.PI ? 1 : 0;
  const sweep = end >= start ? 1 : 0;
  return `M${from.x},${from.y} A${radius},${radius} 0 ${large} ${sweep} ${to.x},${to.y}`;
};

const GaugePlot = ({
  value,
  min,
  max,
  unit,
  target,
  thresholds,
  label,
  statusText,
  invalidRange,
  missing,
  placed,
  showPointer,
}: {
  value: number | null;
  min: number;
  max: number;
  unit: string;
  target?: number;
  thresholds: readonly GaugeThreshold[];
  label: string;
  statusText: string;
  invalidRange: boolean;
  missing: boolean;
  placed: ReturnType<typeof valueAngle> | null;
  showPointer: boolean;
}) => {
  const { plotArea } = useChartContext();
  const width = Math.max(plotArea.width, 1);
  const height = Math.max(plotArea.height, 1);
  const provisional = Math.min(width / 2 - 8, height - 28);
  const stroke = Math.max(8, Math.min(22, provisional * 0.12));
  const caption = Math.max(20, Math.min(30, height * 0.18));
  const radius = nonNegativeRadius(
    Math.min(width / 2 - stroke / 2 - 4, height - caption - stroke / 2 - 2),
  );
  const center = { x: width / 2, y: height - caption };
  const text = formatGaugeValue(value, unit);
  const compact = radius < 78 || height < 118;
  const fittedValue = Math.max(12, (radius * 1.35) / Math.max(text.length * 0.58, 1));
  const valueSize = Math.max(14, Math.min(44, radius * 0.28, fittedValue));
  const metaSize = Math.max(10, Math.min(14, radius * 0.12));
  const minPoint = polarPoint(center.x, center.y, radius, START_ANGLE);
  const maxPoint = polarPoint(center.x, center.y, radius, END_ANGLE);
  const valueColor =
    placed?.overflow === "above"
      ? "var(--chart-negative)"
      : placed?.overflow === "below"
        ? "var(--chart-2)"
        : "var(--chart-1)";

  if (invalidRange) {
    return (
      <g data-kamod-chart-gauge="" data-status="invalid-range">
        <text x={center.x} y={center.y} text-anchor="middle" data-kamod-chart-gauge-status="">
          Invalid range
        </text>
      </g>
    );
  }

  return (
    <g
      data-kamod-chart-gauge=""
      data-status={missing ? "missing" : (placed?.overflow ?? "in-range")}
      role={missing ? undefined : "meter"}
      aria-valuemin={missing ? undefined : min}
      aria-valuemax={missing ? undefined : max}
      aria-valuenow={missing ? undefined : (value ?? undefined)}
      aria-valuetext={missing ? undefined : `${text}, ${statusText}`}
    >
      <path
        d={arcPath(center.x, center.y, radius, START_ANGLE, END_ANGLE)}
        fill="none"
        stroke="var(--chart-grid)"
        stroke-width={stroke}
        stroke-linecap="round"
        data-kamod-chart-gauge-track=""
      />
      {placed && placed.angle !== START_ANGLE ? (
        <path
          d={arcPath(center.x, center.y, radius, START_ANGLE, placed.angle)}
          fill="none"
          stroke={valueColor}
          stroke-width={stroke}
          stroke-linecap="round"
          data-kamod-chart-gauge-value=""
          data-angle={placed.angle}
          data-midpoint={MID_ANGLE}
        />
      ) : placed ? (
        <path
          d={arcPath(center.x, center.y, radius, START_ANGLE, START_ANGLE + 0.001)}
          fill="none"
          stroke={valueColor}
          stroke-width={stroke}
          stroke-linecap="round"
          data-kamod-chart-gauge-value=""
          data-angle={placed.angle}
          data-midpoint={MID_ANGLE}
        />
      ) : null}
      {thresholds.map((threshold, index) => {
        const marker = valueAngle(threshold.value, min, max, START_ANGLE, END_ANGLE);
        const inner = polarPoint(center.x, center.y, radius - stroke / 2 - 1, marker.angle);
        const outer = polarPoint(center.x, center.y, radius + stroke / 2 + 1, marker.angle);
        const point = polarPoint(center.x, center.y, radius, marker.angle);
        return (
          <g key={`${threshold.label}-${index}`}>
            <line
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              stroke={threshold.color ?? "var(--chart-3)"}
              stroke-width={2}
            />
            <circle
              cx={point.x}
              cy={point.y}
              r={3.5}
              fill={threshold.color ?? "var(--chart-3)"}
              stroke="var(--background, white)"
              stroke-width={1.5}
              data-kamod-chart-gauge-threshold=""
              data-value={threshold.value}
              data-label={threshold.label}
            />
          </g>
        );
      })}
      {target != null ? (
        <line
          x1={
            polarPoint(
              center.x,
              center.y,
              radius - stroke / 2 - 3,
              valueAngle(target, min, max, START_ANGLE, END_ANGLE).angle,
            ).x
          }
          y1={
            polarPoint(
              center.x,
              center.y,
              radius - stroke / 2 - 3,
              valueAngle(target, min, max, START_ANGLE, END_ANGLE).angle,
            ).y
          }
          x2={
            polarPoint(
              center.x,
              center.y,
              radius + stroke / 2 + 3,
              valueAngle(target, min, max, START_ANGLE, END_ANGLE).angle,
            ).x
          }
          y2={
            polarPoint(
              center.x,
              center.y,
              radius + stroke / 2 + 3,
              valueAngle(target, min, max, START_ANGLE, END_ANGLE).angle,
            ).y
          }
          stroke="var(--foreground, currentColor)"
          stroke-width={2}
          data-kamod-chart-gauge-target=""
        />
      ) : null}
      {showPointer && placed ? (
        <line
          x1={center.x}
          y1={center.y}
          x2={polarPoint(center.x, center.y, Math.max(radius - stroke, 0), placed.angle).x}
          y2={polarPoint(center.x, center.y, Math.max(radius - stroke, 0), placed.angle).y}
          stroke="var(--foreground, currentColor)"
          stroke-width={1.5}
          data-kamod-chart-gauge-pointer=""
        />
      ) : null}
      {compact ? null : (
        <>
          <text
            x={minPoint.x}
            y={center.y + stroke / 2 + 12}
            text-anchor="middle"
            font-size={metaSize}
            data-kamod-chart-gauge-min=""
          >
            {formatGaugeValue(min, unit)}
          </text>
          <text
            x={maxPoint.x}
            y={center.y + stroke / 2 + 12}
            text-anchor="middle"
            font-size={metaSize}
            data-kamod-chart-gauge-max=""
          >
            {formatGaugeValue(max, unit)}
          </text>
        </>
      )}
      <text
        x={center.x}
        y={compact ? center.y - radius * 0.28 : center.y - radius * 0.38}
        text-anchor="middle"
        dominant-baseline="middle"
        font-size={valueSize}
        font-weight={650}
        data-kamod-chart-gauge-value-text=""
      >
        {text}
      </text>
      {compact ? null : (
        <text
          x={center.x}
          y={center.y - radius * 0.38 + valueSize * 0.85}
          text-anchor="middle"
          font-size={metaSize}
          data-kamod-chart-gauge-label=""
        >
          {label}
        </text>
      )}
      <text
        x={center.x}
        y={
          compact
            ? center.y - radius * 0.28 + valueSize * 0.72
            : center.y - radius * 0.38 + valueSize * 0.85 + metaSize + 4
        }
        text-anchor="middle"
        font-size={metaSize}
        data-kamod-chart-gauge-status=""
      >
        {compact ? label : statusText}
      </text>
    </g>
  );
};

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
  initialWidth,
  responsive = false,
  aspectRatio,
  showPointer = false,
}: GaugeChartProps) => {
  const invalidRange = !(max > min);
  const missing = value == null || !Number.isFinite(value);
  const placed =
    !invalidRange && !missing ? valueAngle(value, min, max, START_ANGLE, END_ANGLE) : null;
  const text = formatGaugeValue(missing ? null : value, unit);
  const statusText =
    status ??
    (missing
      ? "missing"
      : placed?.overflow === "above"
        ? "above range"
        : placed?.overflow === "below"
          ? "below range"
          : "in range");

  return (
    <div data-kamod-gauge="" data-responsive={responsive ? "true" : "false"}>
      <Chart
        data={[{ value }]}
        width={responsive ? undefined : width}
        height={height}
        initialWidth={initialWidth ?? width}
        responsive={responsive}
        aspectRatio={
          responsive ? (aspectRatio ?? (initialWidth ?? width) / Math.max(height, 1)) : aspectRatio
        }
        margin={gaugeMargin}
        role="img"
        title={label}
        description={statusText}
      >
        <GaugePlot
          value={value}
          min={min}
          max={max}
          unit={unit}
          target={target}
          thresholds={thresholds}
          label={label}
          statusText={statusText}
          invalidRange={invalidRange}
          missing={missing}
          placed={placed}
          showPointer={showPointer}
        />
      </Chart>
      <p
        data-kamod-gauge-status=""
        data-status={
          invalidRange ? "invalid-range" : missing ? "missing" : (placed?.overflow ?? "in-range")
        }
      >
        {invalidRange ? "Invalid range" : `${label} · ${text} · ${statusText}`}
      </p>
    </div>
  );
};
