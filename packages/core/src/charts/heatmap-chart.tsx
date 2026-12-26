import { useState } from "preact/hooks";
import { Chart, normalizeAccessor, type DataAccessor } from "../core";
import { buildHeatmapCells, heatmapColor } from "./heatmap-model";

export interface HeatmapChartProps<TDatum> {
  data: readonly TDatum[];
  xKey: DataAccessor<TDatum, string | number | null | undefined>;
  yKey: DataAccessor<TDatum, string | number | null | undefined>;
  valueKey: DataAccessor<TDatum, number | null | undefined>;
  xOrder: readonly string[];
  yOrder: readonly string[];
  colorScale?: "sequential" | "diverging";
  width?: number;
  height?: number;
  title?: string;
  description?: string;
}

export const HeatmapChart = <TDatum,>({
  data,
  xKey,
  yKey,
  valueKey,
  xOrder,
  yOrder,
  colorScale = "sequential",
  width = 720,
  height = 360,
  title = "Heatmap",
  description,
}: HeatmapChartProps<TDatum>) => {
  const readX = normalizeAccessor(xKey);
  const readY = normalizeAccessor(yKey);
  const readValue = normalizeAccessor(valueKey);
  const cells = buildHeatmapCells({
    xOrder,
    yOrder,
    points: data.map((datum, index) => ({
      x: String(readX(datum, index) ?? ""),
      y: String(readY(datum, index) ?? ""),
      value: readValue(datum, index) ?? null,
    })),
  });
  const finite = cells.flatMap((cell) =>
    cell.value != null && Number.isFinite(cell.value) ? [cell.value] : [],
  );
  const min = finite.length === 0 ? 0 : Math.min(...finite);
  const max = finite.length === 0 ? 0 : Math.max(...finite);
  const [cursor, setCursor] = useState({ x: 0, y: 0 });
  const cellWidth = xOrder.length === 0 ? 0 : (width - 48) / xOrder.length;
  const cellHeight = yOrder.length === 0 ? 0 : (height - 48) / yOrder.length;

  return (
    <div data-kamod-chart-heatmap="">
      <Chart
        data={data.length === 0 ? [] : data}
        width={width}
        height={height}
        title={title}
        description={description}
        tabIndex={0}
        role="group"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            setCursor((current) => ({ ...current, x: Math.min(xOrder.length - 1, current.x + 1) }));
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            setCursor((current) => ({ ...current, x: Math.max(0, current.x - 1) }));
          }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setCursor((current) => ({ ...current, y: Math.min(yOrder.length - 1, current.y + 1) }));
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setCursor((current) => ({ ...current, y: Math.max(0, current.y - 1) }));
          }
        }}
      >
        <g>
          {cells.map((cell) => {
            const column = xOrder.indexOf(cell.x);
            const row = yOrder.indexOf(cell.y);
            const active = cursor.x === column && cursor.y === row;
            return (
              <rect
                key={`${cell.x}-${cell.y}`}
                x={column * cellWidth}
                y={row * cellHeight}
                width={Math.max(cellWidth - 1, 0)}
                height={Math.max(cellHeight - 1, 0)}
                fill={
                  cell.missing || cell.invalid
                    ? "transparent"
                    : heatmapColor(cell.value, min, max, colorScale)
                }
                stroke="var(--chart-axis)"
                data-kamod-chart-cell=""
                data-x={cell.x}
                data-y={cell.y}
                data-value={cell.missing || cell.invalid ? "" : String(cell.value)}
                data-missing={cell.missing ? "true" : "false"}
                data-invalid={cell.invalid ? "true" : "false"}
                data-duplicate={cell.duplicate ? "true" : "false"}
                data-kamod-chart-active={active ? "true" : "false"}
              />
            );
          })}
        </g>
      </Chart>
      <table data-kamod-chart-heatmap-table="">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th />
            {xOrder.map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {yOrder.map((y) => (
            <tr key={y}>
              <th>{y}</th>
              {xOrder.map((x) => {
                const cell = cells.find((entry) => entry.x === x && entry.y === y);
                return (
                  <td key={x}>{cell?.missing ? "" : cell?.invalid ? "invalid" : cell?.value}</td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div data-kamod-chart-legend="">
        {colorScale === "diverging" ? "Diverging" : "Sequential"} {min} to {max}
      </div>
    </div>
  );
};
