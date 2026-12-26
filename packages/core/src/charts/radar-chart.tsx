import { useState } from "preact/hooks";
import { Chart, normalizeAccessor, type DataAccessor } from "../core";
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
  title?: string;
  description?: string;
}

export const RadarChart = <TDatum,>({
  data,
  categoryKey,
  series,
  startAngle = DEFAULT_POLAR_START,
  width = 420,
  height = 420,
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
  const center = Math.min(width, height) / 2 - 36;
  const origin = { x: width / 2 - 16, y: height / 2 - 16 };
  const enough = categories.length >= 3;

  return (
    <Chart
      data={data}
      width={width}
      height={height}
      title={title}
      description={description}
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
      <g data-kamod-chart-radar="" data-status={enough ? "ready" : "insufficient"}>
        {enough
          ? [0.25, 0.5, 0.75, 1].map((ring) => (
              <circle
                key={ring}
                cx={origin.x}
                cy={origin.y}
                r={center * ring}
                fill="none"
                stroke="var(--chart-grid)"
                data-kamod-chart-radar-ring=""
              />
            ))
          : null}
        {series.map((entry, seriesIndex) => {
          const seriesId = entry.id ?? `series-${seriesIndex}`;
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
              max === 0 ? 0 : (value / max) * center,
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
                  fill={entry.color ?? `var(--chart-${(seriesIndex % 4) + 1})`}
                  fill-opacity="0.2"
                  stroke={entry.color ?? `var(--chart-${(seriesIndex % 4) + 1})`}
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
                  max === 0 ? 0 : ((value as number) / max) * center,
                  categoryAngle(index, categories.length, startAngle),
                );
                return (
                  <circle
                    key={category}
                    cx={point.x}
                    cy={point.y}
                    r={activeIndex === index ? 5 : 3}
                    data-kamod-chart-radar-point=""
                    data-category={category}
                    data-index={index}
                    data-value={value ?? ""}
                    data-angle={categoryAngle(index, categories.length, startAngle)}
                    data-radius={max === 0 ? 0 : ((value as number) / max) * center}
                    data-kamod-chart-active={activeIndex === index ? "true" : "false"}
                  />
                );
              })}
            </g>
          );
        })}
        {categories.map((category, index) => {
          const point = polarPoint(
            origin.x,
            origin.y,
            center + 14,
            categoryAngle(index, Math.max(categories.length, 1), startAngle),
          );
          return (
            <text
              key={category}
              x={point.x}
              y={point.y}
              text-anchor="middle"
              data-kamod-chart-radar-label=""
            >
              {category}
            </text>
          );
        })}
      </g>
    </Chart>
  );
};
