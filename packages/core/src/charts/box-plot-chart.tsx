import { useState } from "preact/hooks";
import { DataTable } from "../accessibility/data-table";
import { getTicks } from "../axes";
import { Chart, useChartContext } from "../core";
import { createLinearScale } from "../scales";
import { boxStats, preparedBoxError, type BoxStats, type PreparedBoxStats } from "./box-stats";

export type BoxPlotInput =
  | { id: string; label: string; source: "raw"; values: readonly number[] }
  | { id: string; label: string; source: "prepared"; stats: PreparedBoxStats };

export interface BoxPlotChartProps {
  boxes: readonly BoxPlotInput[];
  width?: number;
  height?: number;
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  title?: string;
  description?: string;
}

interface DrawnBox {
  id: string;
  label: string;
  stats: BoxStats | null;
  error: string | null;
}

const boxMargin = { top: 12, right: 12, bottom: 28, left: 40 };

const drawBox = (input: BoxPlotInput): DrawnBox => {
  if (input.source === "raw") {
    return { id: input.id, label: input.label, stats: boxStats(input.values), error: null };
  }
  const error = preparedBoxError(input.stats);
  if (error) {
    return { id: input.id, label: input.label, stats: null, error };
  }
  const stats = input.stats;
  return {
    id: input.id,
    label: input.label,
    error: null,
    stats: {
      n: stats.n ?? Number.NaN,
      q1: stats.q1,
      median: stats.median,
      q3: stats.q3,
      iqr: stats.q3 - stats.q1,
      whiskerLow: stats.whiskerLow,
      whiskerHigh: stats.whiskerHigh,
      outliers: [...(stats.outliers ?? [])],
      method: "linear-rank-(n-1)*p",
      smallSample: (stats.n ?? 0) > 0 && (stats.n ?? 0) < 4,
    },
  };
};

const formatTick = (value: number): string =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

const formatStatus = (box: DrawnBox): string => {
  if (!box.stats) {
    return `${box.label} · ${box.error ?? "no finite values"}`;
  }
  const item = box.stats;
  const parts = [
    box.label,
    Number.isFinite(item.n) ? `n=${item.n}` : null,
    `median ${formatTick(item.median)}`,
    `Q1 ${formatTick(item.q1)}`,
    `Q3 ${formatTick(item.q3)}`,
    item.outliers.length > 0 ? `outlier ${item.outliers.map(formatTick).join(", ")}` : null,
    item.smallSample ? "small sample" : null,
  ];
  return parts.filter((part) => part != null).join(" · ");
};

const BoxPlot = ({
  drawn,
  active,
  engaged,
  onFocus,
}: {
  drawn: readonly DrawnBox[];
  active: number;
  engaged: boolean;
  onFocus: (index: number) => void;
}) => {
  const { plotArea } = useChartContext();
  const width = Math.max(plotArea.width, 1);
  const height = Math.max(plotArea.height, 1);
  const stats = drawn.flatMap((box) => (box.stats ? [box.stats] : []));
  const samples = stats.flatMap((box) => [
    box.whiskerLow,
    box.whiskerHigh,
    box.q1,
    box.q3,
    ...box.outliers,
  ]);
  const min = samples.length ? Math.min(...samples) : 0;
  const max = samples.length ? Math.max(...samples) : 1;
  const y = createLinearScale({
    domain: [min, max === min ? min + 1 : max],
    range: [height, 0],
    nice: true,
  });
  const ticks = getTicks(y, height < 180 ? 4 : 5).filter(
    (tick): tick is number => typeof tick === "number",
  );
  const slot = drawn.length === 0 ? 0 : width / drawn.length;
  const boxWidth = Math.max(10, Math.min(44, slot * 0.42));
  const cap = Math.max(6, boxWidth * 0.45);

  return (
    <g data-kamod-box-plot-surface="">
      {ticks.map((tick) => {
        const tickY = y(tick);
        return (
          <g key={`tick-${tick}`}>
            <line
              x1={0}
              x2={width}
              y1={tickY}
              y2={tickY}
              stroke="var(--chart-grid)"
              data-kamod-box-grid=""
            />
            <text
              x={-8}
              y={tickY}
              text-anchor="end"
              dominant-baseline="middle"
              font-size={11}
              data-kamod-box-tick=""
            >
              {formatTick(tick)}
            </text>
          </g>
        );
      })}
      {drawn.map((box, index) => {
        const center = index * slot + slot / 2;
        const item = box.stats;
        const selected = engaged && active === index;
        if (!item) {
          return (
            <g
              key={box.id}
              data-kamod-box=""
              data-id={box.id}
              data-invalid="true"
              onPointerEnter={() => onFocus(index)}
              onClick={() => onFocus(index)}
            >
              <text
                x={center}
                y={height / 2}
                text-anchor="middle"
                font-size={12}
                data-kamod-box-label=""
              >
                {box.label}
              </text>
              <title>{box.error ?? "No finite values"}</title>
            </g>
          );
        }
        return (
          <g
            key={box.id}
            data-kamod-box=""
            data-id={box.id}
            data-n={Number.isFinite(item.n) ? item.n : ""}
            data-q1={item.q1}
            data-median={item.median}
            data-q3={item.q3}
            data-whisker-low={item.whiskerLow}
            data-whisker-high={item.whiskerHigh}
            data-outliers={item.outliers.join(",")}
            data-small-sample={item.smallSample ? "true" : "false"}
            data-active={selected ? "true" : "false"}
            data-invalid="false"
            onPointerEnter={() => onFocus(index)}
            onClick={() => onFocus(index)}
          >
            <line
              x1={center}
              x2={center}
              y1={y(item.whiskerLow)}
              y2={y(item.whiskerHigh)}
              stroke="var(--chart-axis)"
              stroke-width={1.25}
            />
            <line
              x1={center - cap}
              x2={center + cap}
              y1={y(item.whiskerLow)}
              y2={y(item.whiskerLow)}
              stroke="var(--chart-axis)"
              stroke-width={1.25}
            />
            <line
              x1={center - cap}
              x2={center + cap}
              y1={y(item.whiskerHigh)}
              y2={y(item.whiskerHigh)}
              stroke="var(--chart-axis)"
              stroke-width={1.25}
            />
            <rect
              x={center - boxWidth / 2}
              y={y(item.q3)}
              width={boxWidth}
              height={Math.max(1, y(item.q1) - y(item.q3))}
              fill="var(--chart-2)"
              stroke={selected ? "var(--foreground, currentColor)" : "none"}
              stroke-width={selected ? 1.25 : 0}
              rx={2}
            />
            <line
              x1={center - boxWidth / 2}
              x2={center + boxWidth / 2}
              y1={y(item.median)}
              y2={y(item.median)}
              stroke="var(--foreground, currentColor)"
              stroke-width={1.75}
            />
            {item.outliers.map((outlier) => (
              <circle
                key={`${box.id}-${outlier}`}
                data-kamod-box-outlier=""
                cx={center}
                cy={y(outlier)}
                r={3.5}
                fill="var(--background, white)"
                stroke="var(--chart-negative)"
                stroke-width={1.5}
              />
            ))}
            <text
              x={center}
              y={height + 18}
              text-anchor="middle"
              font-size={12}
              data-kamod-box-label=""
            >
              {box.label}
            </text>
            <title>
              {`${box.label} n=${item.n} ${item.method} q1 ${item.q1} median ${item.median} q3 ${item.q3}`}
            </title>
          </g>
        );
      })}
    </g>
  );
};

export const BoxPlotChart = ({
  boxes,
  width = 640,
  height = 280,
  initialWidth,
  responsive = false,
  aspectRatio,
  title = "Box plot",
  description,
}: BoxPlotChartProps) => {
  const [active, setActive] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const drawn = boxes.map(drawBox);
  const focused = drawn[active];
  const moveFocus = (index: number) => {
    setEngaged(true);
    setActive(index);
  };

  return (
    <div
      data-kamod-box-plot=""
      style={{
        display: "grid",
        gap: "0.5rem",
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
      }}
    >
      <Chart
        data={boxes}
        width={responsive ? undefined : width}
        height={height}
        initialWidth={initialWidth ?? width}
        responsive={responsive}
        aspectRatio={aspectRatio}
        margin={boxMargin}
        title={title}
        description={
          description ??
          "Quartiles use linear interpolation at rank (n−1)×p. Whiskers stop at the furthest observed value inside 1.5×IQR."
        }
        role="group"
        tabIndex={boxes.length === 0 ? undefined : 0}
        aria-label={title}
        onKeyDown={(event) => {
          if (drawn.length === 0) {
            return;
          }
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            setEngaged(true);
            setActive((index) => Math.min(drawn.length - 1, index + 1));
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            setEngaged(true);
            setActive((index) => Math.max(0, index - 1));
          }
        }}
      >
        <BoxPlot drawn={drawn} active={active} engaged={engaged} onFocus={moveFocus} />
      </Chart>
      {focused ? (
        <p data-kamod-box-status="" style={{ margin: 0, fontSize: "0.75rem", lineHeight: 1.35 }}>
          {formatStatus(focused)}
        </p>
      ) : null}
      <DataTable
        data={drawn}
        visuallyHidden
        activeIndex={engaged ? active : null}
        caption={`${title}. Quartiles use linear interpolation at rank (n−1)×p. Whiskers stop at the furthest observed value inside 1.5×IQR. Missing values are dropped. Samples smaller than 4 are marked.`}
        columns={[
          { id: "label", header: "Series", accessor: (box) => box.label },
          {
            id: "n",
            header: "n",
            accessor: (box) => (box.stats && Number.isFinite(box.stats.n) ? box.stats.n : null),
          },
          { id: "median", header: "Median", accessor: (box) => box.stats?.median ?? box.error },
          {
            id: "outliers",
            header: "Outliers",
            accessor: (box) => box.stats?.outliers.join(" ") ?? "",
          },
        ]}
      />
    </div>
  );
};
