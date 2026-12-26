import { useState } from "preact/hooks";
import { Chart, normalizeAccessor, type DataAccessor } from "../core";
import { buildFunnelStages } from "./funnel-model";

export interface FunnelChartProps<TDatum> {
  data: readonly TDatum[];
  labelKey: DataAccessor<TDatum, string | number | null | undefined>;
  valueKey: DataAccessor<TDatum, number | null | undefined>;
  width?: number;
  height?: number;
  title?: string;
  description?: string;
  class?: string;
}

/**
 * The last stage is a rectangle of its own width. Earlier stages are trapezoids
 * to the next stage, which may become wider again.
 */
export const FunnelChart = <TDatum,>({
  data,
  labelKey,
  valueKey,
  width = 640,
  height = 360,
  title = "Funnel",
  description,
  class: className,
}: FunnelChartProps<TDatum>) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const readLabel = normalizeAccessor(labelKey);
  const readValue = normalizeAccessor(valueKey);
  const stages = buildFunnelStages(
    data.map((datum, index) => ({
      label: String(readLabel(datum, index) ?? ""),
      value: readValue(datum, index) ?? null,
    })),
  );
  const plotWidth = Math.max(width - 32, 1);
  const band = stages.length === 0 ? 0 : (height - 32) / stages.length;

  return (
    <Chart
      data={data}
      width={width}
      height={height}
      title={title}
      description={description}
      class={className}
      tabIndex={data.length === 0 ? undefined : 0}
      role="group"
      aria-label={title}
      onKeyDown={(event) => {
        if (stages.length === 0) {
          return;
        }
        if (event.key === "ArrowDown" || event.key === "ArrowRight") {
          event.preventDefault();
          setActiveIndex((index) => Math.min(stages.length - 1, index + 1));
        }
        if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
          event.preventDefault();
          setActiveIndex((index) => Math.max(0, index - 1));
        }
        if (event.key === "Home") {
          setActiveIndex(0);
        }
        if (event.key === "End") {
          setActiveIndex(stages.length - 1);
        }
      }}
    >
      <g data-kamod-chart-funnel="">
        {stages.map((stage, index) => {
          const top = index * band;
          const center = plotWidth / 2;
          const topWidth = stage.widthRatio * plotWidth;
          const bottomWidth = stage.nextWidthRatio * plotWidth;
          const path = `M${center - topWidth / 2},${top} H${center + topWidth / 2} L${center + bottomWidth / 2},${top + band} H${center - bottomWidth / 2} Z`;
          return (
            <g
              key={stage.id}
              data-kamod-chart-funnel-stage=""
              data-kamod-chart-series-id={stage.id}
              data-label={stage.label}
              data-value={stage.value ?? ""}
              data-invalid={stage.invalid ? "true" : "false"}
              data-start-share={stage.startShare ?? ""}
              data-previous-share={stage.previousShare ?? ""}
              data-kamod-chart-active={activeIndex === index ? "true" : "false"}
            >
              <path d={path} fill={`var(--chart-${(index % 4) + 1})`} />
              <text x={8} y={top + band / 2} data-kamod-chart-funnel-label="">
                {stage.label}
              </text>
            </g>
          );
        })}
      </g>
    </Chart>
  );
};
