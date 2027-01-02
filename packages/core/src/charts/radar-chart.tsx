import { useState } from "preact/hooks";
import { Chart, normalizeAccessor, useChartContext, type DataAccessor } from "../core";
import { categoryAngle, DEFAULT_POLAR_START, polarPoint } from "../series/polar";

export interface RadarSeries<TDatum> {
  id?: string;
  label?: string;
  key: DataAccessor<TDatum, number | null | undefined>;
  color?: string;
}

export interface RadarChartProps<TDatum> {
  data: readonly TDatum[];
  categoryKey: DataAccessor<TDatum, string | number | null | undefined>;
  series: readonly RadarSeries<TDatum>[];
  startAngle?: number;
  width?: number;
  height?: number;
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  title?: string;
  description?: string;
}

const radarMargin = { top: 24, right: 40, bottom: 24, left: 40 };

const seriesIdOf = <TDatum,>(entry: RadarSeries<TDatum>, index: number): string =>
  entry.id ?? `series-${index}`;

const seriesColor = <TDatum,>(entry: RadarSeries<TDatum>, index: number): string =>
  entry.color ?? `var(--chart-${(index % 4) + 1})`;

const formatRadarValue = (value: number | null | undefined): string => {
  if (value == null || !Number.isFinite(value)) {
    return "–";
  }
  return Number.isInteger(value) ? String(value) : (Math.round(value * 10) / 10).toFixed(1);
};

const labelAnchor = (angle: number): "start" | "middle" | "end" => {
  const cosine = Math.cos(angle);
  if (cosine > 0.35) {
    return "start";
  }
  if (cosine < -0.35) {
    return "end";
  }
  return "middle";
};

const RadarPlot = <TDatum,>({
  categories,
  series,
  values,
  max,
  startAngle,
  enough,
  activeIndex,
  onActiveIndex,
}: {
  categories: readonly string[];
  series: readonly RadarSeries<TDatum>[];
  values: readonly (readonly (number | null)[])[];
  max: number;
  startAngle: number;
  enough: boolean;
  activeIndex: number;
  onActiveIndex: (index: number) => void;
}) => {
  const { plotArea } = useChartContext();
  const width = Math.max(plotArea.width, 1);
  const height = Math.max(plotArea.height, 1);
  const origin = { x: width / 2, y: height / 2 };
  const radius = Math.max(0, Math.min(width, height) / 2 - 8);
  const activeCategory = categories[activeIndex];

  return (
    <g data-kamod-chart-radar="" data-status={enough ? "ready" : "insufficient"}>
      {enough
        ? [0.25, 0.5, 0.75, 1].map((ring) => (
            <circle
              key={ring}
              cx={origin.x}
              cy={origin.y}
              r={radius * ring}
              fill="none"
              stroke="var(--chart-grid)"
              data-kamod-chart-radar-ring=""
            />
          ))
        : null}
      {enough
        ? categories.map((category, index) => {
            const angle = categoryAngle(index, categories.length, startAngle);
            const end = polarPoint(origin.x, origin.y, radius, angle);
            return (
              <line
                key={`spoke-${category}`}
                x1={origin.x}
                y1={origin.y}
                x2={end.x}
                y2={end.y}
                stroke="var(--chart-grid)"
                data-kamod-chart-radar-spoke=""
              />
            );
          })
        : null}
      {series.map((entry, seriesIndex) => {
        const seriesId = seriesIdOf(entry, seriesIndex);
        const color = seriesColor(entry, seriesIndex);
        const runs: string[] = [];
        let commands: string[] = [];
        values[seriesIndex]?.forEach((value, index) => {
          const defined = typeof value === "number" && Number.isFinite(value);
          if (!defined || !enough) {
            if (commands.length > 0) {
              runs.push(commands.join(" "));
              commands = [];
            }
            return;
          }
          const point = polarPoint(
            origin.x,
            origin.y,
            max === 0 ? 0 : (value / max) * radius,
            categoryAngle(index, categories.length, startAngle),
          );
          commands.push(`${commands.length === 0 ? "M" : "L"}${point.x},${point.y}`);
        });
        if (commands.length > 0) {
          const closed = values[seriesIndex]?.every(
            (value) => typeof value === "number" && Number.isFinite(value),
          );
          runs.push(`${commands.join(" ")}${closed && enough ? " Z" : ""}`);
        }
        return (
          <g key={seriesId} data-kamod-chart-series-id={seriesId}>
            {runs.map((path, pathIndex) => (
              <path
                key={pathIndex}
                d={path}
                fill={color}
                fill-opacity="0.2"
                stroke={color}
                stroke-width={1.75}
                data-kamod-chart-radar-series=""
              />
            ))}
            {categories.map((category, index) => {
              const value = values[seriesIndex]?.[index];
              const defined = typeof value === "number" && Number.isFinite(value);
              if (!defined) {
                return null;
              }
              const point = polarPoint(
                origin.x,
                origin.y,
                max === 0 ? 0 : ((value as number) / max) * radius,
                categoryAngle(index, categories.length, startAngle),
              );
              return (
                <circle
                  key={category}
                  cx={point.x}
                  cy={point.y}
                  r={activeIndex === index ? 5 : 3.5}
                  fill={color}
                  stroke="var(--background, white)"
                  stroke-width={1.5}
                  data-kamod-chart-radar-point=""
                  data-category={category}
                  data-index={index}
                  data-value={value ?? ""}
                  data-angle={categoryAngle(index, categories.length, startAngle)}
                  data-radius={max === 0 ? 0 : ((value as number) / max) * radius}
                  data-kamod-chart-active={activeIndex === index ? "true" : "false"}
                  onPointerEnter={() => onActiveIndex(index)}
                  onClick={() => onActiveIndex(index)}
                />
              );
            })}
          </g>
        );
      })}
      {categories.map((category, index) => {
        const angle = categoryAngle(index, Math.max(categories.length, 1), startAngle);
        const point = polarPoint(origin.x, origin.y, radius + 16, angle);
        const active = activeIndex === index;
        return (
          <text
            key={category}
            x={point.x}
            y={point.y}
            text-anchor={labelAnchor(angle)}
            dominant-baseline="middle"
            font-size={11}
            font-weight={active ? 650 : 500}
            data-kamod-chart-radar-label=""
            data-category={category}
            data-active={active ? "true" : "false"}
            onPointerEnter={() => onActiveIndex(index)}
            onClick={() => onActiveIndex(index)}
          >
            {category}
          </text>
        );
      })}
      {activeCategory && enough ? (
        <circle
          cx={origin.x}
          cy={origin.y}
          r={2}
          fill="var(--foreground, currentColor)"
          data-kamod-chart-radar-origin=""
        />
      ) : null}
    </g>
  );
};

export const RadarChart = <TDatum,>({
  data,
  categoryKey,
  series,
  startAngle = DEFAULT_POLAR_START,
  width = 420,
  height = 420,
  initialWidth,
  responsive = false,
  aspectRatio,
  title = "Radar",
  description,
}: RadarChartProps<TDatum>) => {
  const readCategory = normalizeAccessor(categoryKey);
  const categories = data.map((datum, index) => String(readCategory(datum, index) ?? index));
  const values = series.map((entry) =>
    data.map((datum, index) => normalizeAccessor(entry.key)(datum, index) ?? null),
  );
  const finite = values
    .flat()
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const max = finite.length === 0 ? 1 : Math.max(...finite, 0);
  const [activeIndex, setActiveIndex] = useState(0);
  const enough = categories.length >= 3;
  const activeCategory = categories[activeIndex];
  const status = activeCategory
    ? [
        activeCategory,
        ...series.map((entry, index) => {
          const label = entry.label ?? seriesIdOf(entry, index);
          return `${label} ${formatRadarValue(values[index]?.[activeIndex])}`;
        }),
      ].join(" · ")
    : "";

  return (
    <div
      data-kamod-chart-radar-wrap=""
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
        data={data}
        width={responsive ? undefined : width}
        height={height}
        initialWidth={initialWidth ?? width}
        responsive={responsive}
        aspectRatio={responsive ? (aspectRatio ?? 1) : aspectRatio}
        margin={radarMargin}
        title={title}
        description={description ?? "Each axis is one category on a shared numeric scale."}
        tabIndex={data.length === 0 ? undefined : 0}
        role="group"
        onKeyDown={(event) => {
          if (categories.length === 0) {
            return;
          }
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((index) => (index + 1) % categories.length);
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((index) => (index - 1 + categories.length) % categories.length);
          }
        }}
      >
        <RadarPlot
          categories={categories}
          series={series}
          values={values}
          max={max}
          startAngle={startAngle}
          enough={enough}
          activeIndex={Math.min(activeIndex, Math.max(categories.length - 1, 0))}
          onActiveIndex={setActiveIndex}
        />
      </Chart>
      {status ? (
        <p
          data-kamod-chart-radar-status=""
          style={{ margin: 0, fontSize: "0.75rem", lineHeight: 1.35 }}
        >
          {status}
        </p>
      ) : null}
      {categories.length > 0 ? (
        <ol
          data-kamod-chart-radar-list=""
          style={{
            display: "grid",
            gap: "0.3rem",
            margin: 0,
            padding: 0,
            listStyle: "none",
            fontSize: "0.75rem",
          }}
        >
          {categories.map((category, index) => (
            <li
              key={category}
              style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem" }}
            >
              <button
                type="button"
                onClick={() => setActiveIndex(index)}
                style={{
                  border: 0,
                  background: "transparent",
                  color: "inherit",
                  padding: 0,
                  font: "inherit",
                  fontWeight: activeIndex === index ? 650 : 400,
                  cursor: "pointer",
                }}
              >
                {category}
              </button>
              <span>
                {series
                  .map((entry, seriesIndex) => formatRadarValue(values[seriesIndex]?.[index]))
                  .join(" · ")}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
};
