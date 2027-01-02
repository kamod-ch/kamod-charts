import { useState } from "preact/hooks";
import { Chart, normalizeAccessor, useChartContext, type DataAccessor } from "../core";
import { buildFunnelStages, type FunnelStage } from "./funnel-model";

export interface FunnelChartProps<TDatum> {
  data: readonly TDatum[];
  labelKey: DataAccessor<TDatum, string | number | null | undefined>;
  valueKey: DataAccessor<TDatum, number | null | undefined>;
  width?: number;
  height?: number;
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  title?: string;
  description?: string;
  class?: string;
}

const funnelMargin = { top: 4, right: 4, bottom: 4, left: 4 };

const formatFunnelValue = (stage: FunnelStage): string => {
  if (stage.invalid) {
    return "invalid";
  }
  if (stage.value == null) {
    return "–";
  }
  return String(stage.value);
};

const formatFunnelShare = (share: number | null): string => {
  if (share == null) {
    return "";
  }
  const percent = share * 100;
  const rounded =
    Math.abs(percent - Math.round(percent)) < 0.05
      ? String(Math.round(percent))
      : percent.toFixed(1);
  return `${rounded}%`;
};

const stageAccessibleName = (stage: FunnelStage): string => {
  const parts = [stage.label, formatFunnelValue(stage)];
  const start = formatFunnelShare(stage.startShare);
  const previous = formatFunnelShare(stage.previousShare);
  if (start) {
    parts.push(`${start} of start`);
  }
  if (previous) {
    parts.push(`${previous} of previous`);
  }
  return parts.join(", ");
};

const stageMarkWidth = (ratio: number, funnelWidth: number): number => {
  if (ratio <= 0) {
    return 0;
  }
  return Math.max(4, ratio * funnelWidth);
};

const FunnelPlot = ({
  stages,
  activeIndex,
  engaged,
  onActiveIndex,
}: {
  stages: readonly FunnelStage[];
  activeIndex: number;
  engaged: boolean;
  onActiveIndex: (index: number) => void;
}) => {
  const { plotArea } = useChartContext();
  const width = Math.max(plotArea.width, 1);
  const height = Math.max(plotArea.height, 1);
  const labelCol = Math.min(104, Math.max(72, width * 0.26));
  const valueCol = Math.min(84, Math.max(64, width * 0.22));
  const gap = 8;
  const funnelWidth = Math.max(16, width - labelCol - valueCol - gap * 2);
  const funnelX = labelCol + gap;
  const band = stages.length === 0 ? 0 : height / stages.length;

  return (
    <g data-kamod-chart-funnel="">
      {stages.map((stage, index) => {
        const top = index * band;
        const center = funnelX + funnelWidth / 2;
        const topWidth = stageMarkWidth(stage.widthRatio, funnelWidth);
        const bottomWidth = stageMarkWidth(stage.nextWidthRatio, funnelWidth);
        const path = `M${center - topWidth / 2},${top} H${center + topWidth / 2} L${center + bottomWidth / 2},${top + band} H${center - bottomWidth / 2} Z`;
        const active = engaged && activeIndex === index;
        const valueText = formatFunnelValue(stage);
        const shareText = formatFunnelShare(stage.previousShare);
        const valueLine = shareText ? `${valueText} · ${shareText}` : valueText;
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
            aria-label={stageAccessibleName(stage)}
            onClick={() => onActiveIndex(index)}
          >
            <path
              d={path}
              fill={`var(--chart-${(index % 4) + 1})`}
              stroke={active ? "var(--foreground, currentColor)" : "none"}
              stroke-width={active ? 1.5 : 0}
            />
            <text
              x={0}
              y={top + band / 2}
              dominant-baseline="middle"
              font-size={12}
              font-weight={active ? 600 : 400}
              data-kamod-chart-funnel-label=""
            >
              {stage.label}
            </text>
            <text
              x={width}
              y={top + band / 2}
              text-anchor="end"
              dominant-baseline="middle"
              font-size={12}
              font-weight={active ? 600 : 400}
              data-kamod-chart-funnel-value=""
            >
              {valueLine}
            </text>
          </g>
        );
      })}
    </g>
  );
};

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
  initialWidth,
  responsive = false,
  aspectRatio,
  title = "Funnel",
  description,
  class: className,
}: FunnelChartProps<TDatum>) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const readLabel = normalizeAccessor(labelKey);
  const readValue = normalizeAccessor(valueKey);
  const activate = (index: number) => {
    setEngaged(true);
    setActiveIndex(index);
  };
  const stages = buildFunnelStages(
    data.map((datum, index) => ({
      label: String(readLabel(datum, index) ?? ""),
      value: readValue(datum, index) ?? null,
    })),
  );

  return (
    <Chart
      data={data}
      width={width}
      height={height}
      initialWidth={initialWidth}
      responsive={responsive}
      aspectRatio={aspectRatio}
      margin={funnelMargin}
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
          setEngaged(true);
          setActiveIndex((index) => Math.min(stages.length - 1, index + 1));
        }
        if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
          event.preventDefault();
          setEngaged(true);
          setActiveIndex((index) => Math.max(0, index - 1));
        }
        if (event.key === "Home") {
          setEngaged(true);
          setActiveIndex(0);
        }
        if (event.key === "End") {
          setEngaged(true);
          setActiveIndex(stages.length - 1);
        }
      }}
    >
      <FunnelPlot
        stages={stages}
        activeIndex={activeIndex}
        engaged={engaged}
        onActiveIndex={activate}
      />
    </Chart>
  );
};
