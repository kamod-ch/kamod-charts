import { useState } from "preact/hooks";
import { Chart } from "../core";
import { createLinearScale } from "../scales";
import { boxStats, preparedBoxError, type BoxStats, type PreparedBoxStats } from "./box-stats";

export type BoxPlotInput =
  | { id: string; label: string; source: "raw"; values: readonly number[] }
  | { id: string; label: string; source: "prepared"; stats: PreparedBoxStats };

export interface BoxPlotChartProps {
  boxes: readonly BoxPlotInput[];
  width?: number;
  height?: number;
  title?: string;
  description?: string;
}

interface DrawnBox {
  id: string;
  label: string;
  stats: BoxStats | null;
  error: string | null;
}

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

export const BoxPlotChart = ({
  boxes,
  width = 640,
  height = 320,
  title = "Box plot",
  description,
}: BoxPlotChartProps) => {
  const [active, setActive] = useState(0);
  const drawn = boxes.map(drawBox);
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
  });
  const slot = drawn.length === 0 ? 0 : width / drawn.length;

  return (
    <div data-kamod-box-plot="">
      <Chart
        data={boxes}
        width={width}
        height={height}
        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
        title={title}
        description={description}
        role="group"
        tabIndex={boxes.length === 0 ? undefined : 0}
        aria-label={title}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            setActive((index) => Math.min(drawn.length - 1, index + 1));
          }
          if (event.key === "ArrowLeft") {
            setActive((index) => Math.max(0, index - 1));
          }
        }}
      >
        {drawn.map((box, index) => {
          const center = index * slot + slot / 2;
          const item = box.stats;
          if (!item) {
            return (
              <g key={box.id} data-kamod-box="" data-id={box.id} data-invalid="true">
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
              data-active={active === index ? "true" : "false"}
              data-invalid="false"
            >
              <line
                x1={center}
                x2={center}
                y1={y(item.whiskerLow)}
                y2={y(item.whiskerHigh)}
                stroke="var(--chart-axis)"
              />
              <rect
                x={center - slot * 0.2}
                y={y(item.q3)}
                width={slot * 0.4}
                height={Math.max(1, y(item.q1) - y(item.q3))}
                fill="var(--chart-2)"
              />
              <line
                x1={center - slot * 0.2}
                x2={center + slot * 0.2}
                y1={y(item.median)}
                y2={y(item.median)}
                stroke="var(--chart-negative)"
              />
              {item.outliers.map((outlier) => (
                <circle
                  key={outlier}
                  data-kamod-box-outlier=""
                  cx={center}
                  cy={y(outlier)}
                  r={3}
                  fill="var(--chart-negative)"
                />
              ))}
              <title>
                {`${box.label} n=${item.n} ${item.method} q1 ${item.q1} median ${item.median} q3 ${item.q3}`}
              </title>
            </g>
          );
        })}
      </Chart>
      <table>
        <caption>
          {title}. Quartiles use linear interpolation at rank (n−1)×p. Whiskers stop at the furthest
          observed value inside 1.5×IQR. Missing values are dropped. Samples smaller than 4 are
          marked.
        </caption>
        <tbody>
          {drawn.map((box) => (
            <tr key={box.id}>
              <td>{box.label}</td>
              <td>{box.stats?.n ?? ""}</td>
              <td>{box.stats?.median ?? box.error}</td>
              <td>{box.stats?.outliers.join(" ") ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
