import { useState } from "preact/hooks";
import { Chart, normalizeAccessor, useChartContext, type DataAccessor } from "../core";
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
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  title?: string;
  description?: string;
}

const heatmapMargin = { top: 8, right: 8, bottom: 22, left: 36 };

const formatHeatmapValue = (value: number | null, missing: boolean, invalid: boolean): string => {
  if (missing) {
    return "missing";
  }
  if (invalid || value == null || !Number.isFinite(value)) {
    return "invalid";
  }
  return Number.isInteger(value) ? String(value) : (Math.round(value * 10) / 10).toFixed(1);
};

const cellInk = (
  value: number | null,
  min: number,
  max: number,
  scale: "sequential" | "diverging",
): string => {
  if (value == null || !Number.isFinite(value) || min === max) {
    return "var(--foreground, currentColor)";
  }
  if (scale === "diverging") {
    const peak = Math.max(Math.abs(min), Math.abs(max), 1);
    return Math.abs(value) / peak > 0.55
      ? "var(--background, white)"
      : "var(--foreground, currentColor)";
  }
  return (value - min) / (max - min) > 0.55
    ? "var(--background, white)"
    : "var(--foreground, currentColor)";
};

const HeatmapPlot = ({
  cells,
  xOrder,
  yOrder,
  min,
  max,
  colorScale,
  cursor,
  onCursor,
}: {
  cells: ReturnType<typeof buildHeatmapCells>;
  xOrder: readonly string[];
  yOrder: readonly string[];
  min: number;
  max: number;
  colorScale: "sequential" | "diverging";
  cursor: { x: number; y: number };
  onCursor: (cursor: { x: number; y: number }) => void;
}) => {
  const { plotArea } = useChartContext();
  const width = Math.max(plotArea.width, 1);
  const height = Math.max(plotArea.height, 1);
  const cellWidth = xOrder.length === 0 ? 0 : width / xOrder.length;
  const cellHeight = yOrder.length === 0 ? 0 : height / yOrder.length;
  const showValues = cellWidth >= 28 && cellHeight >= 18;

  return (
    <g data-kamod-chart-heatmap-plot="">
      {cells.map((cell) => {
        const column = xOrder.indexOf(cell.x);
        const row = yOrder.indexOf(cell.y);
        const active = cursor.x === column && cursor.y === row;
        const x = column * cellWidth;
        const y = row * cellHeight;
        const fill = cell.missing
          ? "var(--chart-grid)"
          : cell.invalid
            ? "transparent"
            : heatmapColor(cell.value, min, max, colorScale);
        return (
          <g
            key={`${cell.x}-${cell.y}`}
            onPointerEnter={() => onCursor({ x: column, y: row })}
            onClick={() => onCursor({ x: column, y: row })}
          >
            <rect
              x={x + 1}
              y={y + 1}
              width={Math.max(cellWidth - 2, 0)}
              height={Math.max(cellHeight - 2, 0)}
              rx={Math.min(3, cellWidth / 6, cellHeight / 6)}
              fill={fill}
              stroke={
                active ? "var(--foreground, currentColor)" : "var(--border, var(--chart-axis))"
              }
              stroke-width={active ? 1.75 : 1}
              data-kamod-chart-cell=""
              data-x={cell.x}
              data-y={cell.y}
              data-value={cell.missing || cell.invalid ? "" : String(cell.value)}
              data-missing={cell.missing ? "true" : "false"}
              data-invalid={cell.invalid ? "true" : "false"}
              data-duplicate={cell.duplicate ? "true" : "false"}
              data-kamod-chart-active={active ? "true" : "false"}
            />
            {showValues ? (
              <text
                x={x + cellWidth / 2}
                y={y + cellHeight / 2}
                text-anchor="middle"
                dominant-baseline="middle"
                font-size={Math.max(10, Math.min(13, cellHeight * 0.38))}
                data-kamod-chart-heatmap-value=""
                data-ink={
                  cell.missing || cell.invalid
                    ? "dark"
                    : cellInk(cell.value, min, max, colorScale) === "var(--background, white)"
                      ? "light"
                      : "dark"
                }
              >
                {cell.missing
                  ? "–"
                  : cell.invalid
                    ? "!"
                    : formatHeatmapValue(cell.value, false, false)}
              </text>
            ) : null}
          </g>
        );
      })}
      {xOrder.map((label, index) => (
        <text
          key={`x-${label}`}
          x={index * cellWidth + cellWidth / 2}
          y={height + 14}
          text-anchor="middle"
          font-size={11}
          data-kamod-chart-heatmap-x=""
        >
          {label}
        </text>
      ))}
      {yOrder.map((label, index) => (
        <text
          key={`y-${label}`}
          x={-8}
          y={index * cellHeight + cellHeight / 2}
          text-anchor="end"
          dominant-baseline="middle"
          font-size={11}
          data-kamod-chart-heatmap-y=""
        >
          {label}
        </text>
      ))}
    </g>
  );
};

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
  initialWidth,
  responsive = false,
  aspectRatio,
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
  const activeX = xOrder[cursor.x];
  const activeY = yOrder[cursor.y];
  const activeCell = cells.find((cell) => cell.x === activeX && cell.y === activeY);
  const status =
    activeX && activeY
      ? `${activeY} · ${activeX} · ${formatHeatmapValue(
          activeCell?.value ?? null,
          activeCell?.missing ?? true,
          activeCell?.invalid ?? false,
        )}`
      : "";

  return (
    <div
      data-kamod-chart-heatmap=""
      data-responsive={responsive ? "true" : "false"}
      style={{
        position: "relative",
        display: "grid",
        gap: "0.55rem",
        width: responsive ? "100%" : undefined,
        maxWidth: "100%",
        minWidth: 0,
      }}
    >
      <Chart
        data={data.length === 0 ? [] : data}
        width={responsive ? undefined : width}
        height={height}
        initialWidth={initialWidth ?? width}
        responsive={responsive}
        aspectRatio={
          responsive ? (aspectRatio ?? (initialWidth ?? width) / Math.max(height, 1)) : aspectRatio
        }
        margin={heatmapMargin}
        title={title}
        description={description ?? "Category grid. Missing pairs stay distinct from zero."}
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
        <HeatmapPlot
          cells={cells}
          xOrder={xOrder}
          yOrder={yOrder}
          min={min}
          max={max}
          colorScale={colorScale}
          cursor={cursor}
          onCursor={setCursor}
        />
      </Chart>
      {status ? (
        <p
          data-kamod-chart-heatmap-status=""
          style={{ margin: 0, fontSize: "0.75rem", lineHeight: 1.35 }}
        >
          {status}
        </p>
      ) : null}
      <div
        data-kamod-chart-legend=""
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.4rem",
          fontSize: "0.75rem",
        }}
      >
        <span>Missing</span>
        <span
          aria-hidden="true"
          style={{
            width: "0.7rem",
            height: "0.7rem",
            borderRadius: "2px",
            background: "var(--chart-grid)",
          }}
        />
        <span>{min}</span>
        <span
          aria-hidden="true"
          style={{
            width: "3.5rem",
            height: "0.55rem",
            borderRadius: "999px",
            background:
              colorScale === "diverging"
                ? "linear-gradient(90deg, var(--chart-1), var(--chart-neutral, var(--muted)), var(--chart-2))"
                : "linear-gradient(90deg, var(--chart-neutral, var(--muted)), var(--chart-2))",
          }}
        />
        <span>{max}</span>
        <span>{colorScale === "diverging" ? "Diverging" : "Sequential"}</span>
      </div>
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
    </div>
  );
};
