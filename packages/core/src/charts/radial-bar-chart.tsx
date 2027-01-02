import { useRef, useState } from "preact/hooks";
import { Chart, useChartContext, type DataAccessor } from "../core";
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
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  title?: string;
}

const radialMargin = { top: 10, right: 10, bottom: 10, left: 10 };

const seriesColor = (entry: RadialBarSeries, index: number): string =>
  entry.color ?? `var(--chart-${(index % 4) + 1})`;

const formatRadialValue = (value: number | null): string => {
  if (value == null || !Number.isFinite(value)) {
    return "–";
  }
  return Number.isInteger(value) ? String(value) : (Math.round(value * 10) / 10).toFixed(1);
};

const formatShare = (value: number | null, min: number, max: number): string => {
  if (value == null || !Number.isFinite(value) || !(max > min)) {
    return "";
  }
  return `${Math.round(((value - min) / (max - min)) * 100)}%`;
};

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

const RadialPlot = ({
  visible,
  hidden,
  min,
  max,
  startAngle,
  endAngle,
  innerRadius,
  outerRadius,
  gap,
  showBackground,
  focus,
  engaged,
  onFocus,
}: {
  visible: readonly RadialBarSeries[];
  hidden: readonly string[];
  min: number;
  max: number;
  startAngle: number;
  endAngle: number;
  innerRadius: number;
  outerRadius?: number;
  gap: number;
  showBackground: boolean;
  focus: number;
  engaged: boolean;
  onFocus: (index: number) => void;
}) => {
  const { plotArea } = useChartContext();
  const width = Math.max(plotArea.width, 1);
  const height = Math.max(plotArea.height, 1);
  const cx = width / 2;
  const cy = height / 2;
  const room = Math.min(width, height) / 2 - 8;
  const outer = nonNegativeRadius(outerRadius ?? room);
  const track = nonNegativeRadius(Math.min(innerRadius, outer));
  const band = visible.length === 0 ? 0 : nonNegativeRadius((outer - track) / visible.length - gap);
  const closed = Math.abs(endAngle - startAngle) >= Math.PI * 2 - 1e-6;
  const focused = visible[focus];

  return (
    <g data-kamod-chart-radial-bars="">
      {visible.map((entry, index) => {
        const radius = nonNegativeRadius(track + band * index + band / 2);
        const angle =
          entry.value == null || !Number.isFinite(entry.value)
            ? null
            : valueAngle(entry.value, min, max, startAngle, endAngle);
        const full = angle != null && entry.value === max && angle.overflow == null;
        const active = engaged && focus === index;
        const color = seriesColor(entry, index);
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
            data-active={active ? "true" : "false"}
            opacity={engaged && !active ? 0.42 : 1}
            onPointerEnter={() => onFocus(index)}
            onClick={() => onFocus(index)}
          >
            {showBackground ? (
              closed ? (
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke="var(--chart-neutral)"
                  stroke-width={Math.max(band, 0)}
                  data-kamod-chart-radial-background=""
                />
              ) : (
                <path
                  d={arc(cx, cy, radius, startAngle, endAngle)}
                  fill="none"
                  stroke="var(--chart-neutral)"
                  stroke-width={Math.max(band, 0)}
                  data-kamod-chart-radial-background=""
                />
              )
            ) : null}
            {angle && full ? (
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={color}
                stroke-width={Math.max(band, 0)}
                data-kamod-chart-radial-bar=""
              />
            ) : angle ? (
              <path
                d={arc(cx, cy, radius, startAngle, angle.angle)}
                fill="none"
                stroke={color}
                stroke-width={Math.max(band, 0)}
                stroke-linecap="butt"
                data-kamod-chart-radial-bar=""
              />
            ) : null}
            {active && angle ? (
              full ? (
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke="var(--foreground, currentColor)"
                  stroke-width={1.5}
                  pointer-events="none"
                />
              ) : (
                <path
                  d={arc(cx, cy, radius, startAngle, angle.angle)}
                  fill="none"
                  stroke="var(--foreground, currentColor)"
                  stroke-width={1.5}
                  pointer-events="none"
                />
              )
            ) : null}
            {angle?.overflow ? (
              <circle
                cx={polarPoint(cx, cy, radius, angle.angle).x}
                cy={polarPoint(cx, cy, radius, angle.angle).y}
                r={3}
                fill="var(--foreground, currentColor)"
                data-kamod-chart-overflow=""
              />
            ) : null}
          </g>
        );
      })}
      {focused ? (
        <>
          <text
            x={cx}
            y={cy}
            text-anchor="middle"
            dominant-baseline="middle"
            font-size={Math.max(14, Math.min(26, Math.max(track, 28) * 0.62))}
            font-weight={650}
            data-kamod-chart-radial-center-value=""
          >
            {formatRadialValue(focused.value)}
          </text>
        </>
      ) : null}
      {hidden.length > 0 && visible.length === 0 ? (
        <text x={cx} y={cy} text-anchor="middle" data-kamod-chart-radial-empty="">
          No visible series
        </text>
      ) : null}
    </g>
  );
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
  initialWidth,
  responsive = false,
  aspectRatio,
  title = "Radial bars",
}: RadialBarChartProps) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [focus, setFocus] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const visible = series.filter((entry) => !hidden.includes(entry.id));
  const focused = visible[Math.min(focus, Math.max(visible.length - 1, 0))];

  const moveFocus = (index: number) => {
    setEngaged(true);
    setFocus(index);
  };

  return (
    <div
      data-kamod-chart-radial=""
      data-responsive={responsive ? "true" : "false"}
      style={{
        display: "grid",
        gap: "0.55rem",
        width: responsive ? "100%" : undefined,
        maxWidth: responsive ? "26rem" : undefined,
        minWidth: 0,
        marginInline: responsive ? "auto" : undefined,
      }}
    >
      <Chart
        data={series}
        width={responsive ? undefined : width}
        height={height}
        initialWidth={initialWidth ?? width}
        responsive={responsive}
        aspectRatio={responsive ? (aspectRatio ?? 1) : aspectRatio}
        margin={radialMargin}
        title={title}
        description="Each ring is one series. Arc length is the share of the shared domain."
        role="group"
        tabIndex={series.length === 0 ? undefined : 0}
        svgRef={svgRef}
        onKeyDown={(event) => {
          if (visible.length === 0) {
            return;
          }
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            setEngaged(true);
            setFocus((index) => Math.min(visible.length - 1, index + 1));
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            setEngaged(true);
            setFocus((index) => Math.max(0, index - 1));
          }
        }}
      >
        <RadialPlot
          visible={visible}
          hidden={hidden}
          min={min}
          max={max}
          startAngle={startAngle}
          endAngle={endAngle}
          innerRadius={innerRadius}
          outerRadius={outerRadius}
          gap={gap}
          showBackground={showBackground}
          focus={Math.min(focus, Math.max(visible.length - 1, 0))}
          engaged={engaged}
          onFocus={moveFocus}
        />
      </Chart>
      {focused ? (
        <p
          data-kamod-chart-radial-status=""
          style={{ margin: 0, fontSize: "0.75rem", lineHeight: 1.35 }}
        >
          {`${focused.label} · ${
            formatShare(focused.value, min, max) || formatRadialValue(focused.value)
          }`}
        </p>
      ) : null}
      <Legend
        items={series.map((entry, index) => ({
          id: entry.id,
          label: `${entry.label} · ${formatRadialValue(entry.value)}`,
          color: seriesColor(entry, index),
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
