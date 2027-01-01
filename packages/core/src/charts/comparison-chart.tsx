import { useMemo, useRef, useState } from "preact/hooks";
import { Chart } from "../core";
import { serializeChartDataCsv } from "../export/csv";
import { serializeChartSvg } from "../export/serialize";
import { createLinearScale } from "../scales";
import {
  comparisonDomain,
  formatComparisonDelta,
  formatComparisonRelative,
  prepareComparisonRows,
  type ComparisonInput,
  type ComparisonRow,
  type ComparisonSort,
} from "./comparison-model";

export type ComparisonVariant = "dumbbell" | "slope";

export interface ComparisonChartProps {
  data: readonly ComparisonInput[];
  variant?: ComparisonVariant;
  sort?: ComparisonSort;
  startLabel?: string;
  endLabel?: string;
  width?: number;
  height?: number;
  title?: string;
  description?: string;
  compact?: boolean;
}

export {
  comparisonDomain,
  comparisonFromPeriodRows,
  formatComparisonDelta,
  formatComparisonRelative,
  prepareComparisonRows,
} from "./comparison-model";
export type {
  ComparisonDomain,
  ComparisonInput,
  ComparisonPeriodRow,
  ComparisonRow,
  ComparisonSort,
  ComparisonStatus,
} from "./comparison-model";

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const placeLabel = (
  valueX: number,
  otherX: number,
  plotLeft: number,
  plotRight: number,
  prefer: "left" | "right",
) => {
  const side = prefer === "left" || valueX <= otherX ? "left" : "right";
  const x = side === "left" ? valueX - 8 : valueX + 8;
  return {
    x: clamp(x, plotLeft + 4, plotRight - 4),
    anchor: side === "left" ? "end" : "start",
  } as const;
};

export const serializeComparisonCsv = (
  data: readonly ComparisonInput[],
  options?: { sort?: ComparisonSort; startLabel?: string; endLabel?: string },
): string => {
  const rows = prepareComparisonRows(data, options?.sort ?? "input");
  return serializeChartDataCsv({
    data: rows,
    columns: [
      { key: "name", header: "name", value: (row) => row.name },
      { key: "start", header: options?.startLabel ?? "start", value: (row) => row.start },
      { key: "end", header: options?.endLabel ?? "end", value: (row) => row.end },
      { key: "delta", header: "delta", value: (row) => row.delta },
      { key: "relative", header: "relative", value: (row) => row.relative },
      { key: "status", header: "status", value: (row) => row.status },
    ],
  });
};

const ComparisonTable = ({
  rows,
  title,
  startLabel,
  endLabel,
}: {
  rows: readonly ComparisonRow[];
  title: string;
  startLabel: string;
  endLabel: string;
}) => (
  <table data-kamod-comparison-table="">
    <caption>{title}</caption>
    <thead>
      <tr>
        <th scope="col">Name</th>
        <th scope="col">{startLabel}</th>
        <th scope="col">{endLabel}</th>
        <th scope="col">Change</th>
        <th scope="col">Relative</th>
        <th scope="col">Status</th>
      </tr>
    </thead>
    <tbody>
      {rows.map((row) => (
        <tr key={row.key} data-comparison-key={row.key} data-status={row.status}>
          <td>{row.name}</td>
          <td>{row.start ?? ""}</td>
          <td>{row.end ?? row.missingLabel ?? ""}</td>
          <td>{formatComparisonDelta(row.delta)}</td>
          <td>{formatComparisonRelative(row)}</td>
          <td>
            {row.status === "complete" ? "vollständig" : (row.missingLabel ?? "unvollständig")}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);

export const ComparisonChart = ({
  data,
  variant = "dumbbell",
  sort = "input",
  startLabel = "Start",
  endLabel = "End",
  width = 640,
  height = 320,
  title = "Comparison",
  description,
  compact = false,
}: ComparisonChartProps) => {
  const rows = useMemo(() => prepareComparisonRows(data, sort), [data, sort]);
  const domain = useMemo(() => comparisonDomain(rows), [rows]);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const margin = { top: 28, right: compact ? 36 : 64, bottom: 28, left: compact ? 72 : 96 };
  const plotWidth = Math.max(1, width - margin.left - margin.right);
  const plotHeight = Math.max(1, height - margin.top - margin.bottom);
  const rowHeight = rows.length === 0 ? plotHeight : plotHeight / rows.length;
  const csv = serializeComparisonCsv(data, { sort, startLabel, endLabel });
  const activeRow = rows[active];

  const downloadFile = (contents: string, filename: string, type: string) => {
    const blob = new Blob([contents], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      ref={rootRef}
      data-kamod-comparison=""
      data-variant={variant}
      data-domain-min={domain.min}
      data-domain-max={domain.max}
      style={{ maxWidth: "100%" }}
    >
      <Chart
        data={rows}
        width={width}
        height={height}
        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
        title={title}
        description={description}
        role="group"
        tabIndex={rows.length === 0 ? undefined : 0}
        aria-label={title}
        onKeyDown={(event) => {
          if (rows.length === 0) {
            return;
          }
          if (event.key === "ArrowDown" || event.key === "ArrowRight") {
            event.preventDefault();
            setActive((index) => Math.min(rows.length - 1, index + 1));
          }
          if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
            event.preventDefault();
            setActive((index) => Math.max(0, index - 1));
          }
        }}
      >
        {variant === "dumbbell" ? (
          <DumbbellMarks
            rows={rows}
            domain={domain}
            margin={margin}
            plotWidth={plotWidth}
            rowHeight={rowHeight}
            active={active}
            compact={compact}
          />
        ) : (
          <SlopeMarks
            rows={rows}
            domain={domain}
            margin={margin}
            plotWidth={plotWidth}
            plotHeight={plotHeight}
            startLabel={startLabel}
            endLabel={endLabel}
            active={active}
            compact={compact}
          />
        )}
      </Chart>
      <p data-comparison-active="" aria-live="polite">
        {activeRow
          ? `${activeRow.name}: ${activeRow.start ?? "—"} → ${activeRow.end ?? activeRow.missingLabel}`
          : ""}
      </p>
      <ComparisonTable rows={rows} title={title} startLabel={startLabel} endLabel={endLabel} />
      <div data-kamod-comparison-export="">
        <button
          type="button"
          onClick={() => {
            const svg = rootRef.current?.querySelector<SVGSVGElement>("[data-kamod-chart-surface]");
            if (!svg) {
              return;
            }
            downloadFile(serializeChartSvg(svg), "comparison.svg", "image/svg+xml");
          }}
        >
          Download SVG
        </button>
        <button type="button" onClick={() => downloadFile(csv, "comparison.csv", "text/csv")}>
          Download CSV
        </button>
      </div>
      <pre data-comparison-csv="" hidden>
        {csv}
      </pre>
    </div>
  );
};

const DumbbellMarks = ({
  rows,
  domain,
  margin,
  plotWidth,
  rowHeight,
  active,
  compact,
}: {
  rows: readonly ComparisonRow[];
  domain: { min: number; max: number };
  margin: { top: number; right: number; bottom: number; left: number };
  plotWidth: number;
  rowHeight: number;
  active: number;
  compact: boolean;
}) => {
  const plotLeft = margin.left;
  const plotRight = margin.left + plotWidth;
  const x = createLinearScale({
    domain: [domain.min, domain.max],
    range: [plotLeft, plotRight],
  });
  return (
    <g data-kamod-comparison-dumbbell="">
      <line
        data-comparison-axis=""
        x1={plotLeft}
        x2={plotRight}
        y1={margin.top - 8}
        y2={margin.top - 8}
        stroke="var(--chart-axis, #94a3b8)"
      />
      {rows.map((row, index) => {
        const y = margin.top + index * rowHeight + rowHeight / 2;
        const startX = row.start == null ? null : clamp(x(row.start), plotLeft, plotRight);
        const endX = row.end == null ? null : clamp(x(row.end), plotLeft, plotRight);
        const startLabel =
          startX == null || endX == null
            ? null
            : placeLabel(startX, endX, plotLeft, plotRight, "left");
        const endLabel =
          startX == null || endX == null
            ? null
            : placeLabel(endX, startX, plotLeft, plotRight, "right");
        return (
          <g
            key={row.key}
            data-comparison-key={row.key}
            data-status={row.status}
            data-delta={row.delta ?? ""}
            data-active={active === index ? "true" : "false"}
          >
            <text x={8} y={y} dominant-baseline="middle" font-size={compact ? 11 : 12}>
              {row.name}
            </text>
            {startX != null && endX != null ? (
              <line
                data-comparison-connector=""
                x1={startX}
                x2={endX}
                y1={y}
                y2={y}
                stroke="var(--chart-axis, #64748b)"
                stroke-width={2}
              />
            ) : null}
            {startX != null ? (
              <circle
                data-comparison-start=""
                cx={startX}
                cy={y}
                r={5}
                fill="var(--chart-2, #64748b)"
              />
            ) : null}
            {endX != null ? (
              <circle
                data-comparison-end=""
                cx={endX}
                cy={y}
                r={5}
                fill="var(--chart-1, #2563eb)"
              />
            ) : null}
            {!compact && startLabel && row.start != null ? (
              <text
                data-comparison-start-label=""
                x={startLabel.x}
                y={y - 10}
                text-anchor={startLabel.anchor}
                font-size={11}
              >
                {row.start}
              </text>
            ) : null}
            {!compact && endLabel && row.end != null ? (
              <text
                data-comparison-end-label=""
                x={endLabel.x}
                y={y + 16}
                text-anchor={endLabel.anchor}
                font-size={11}
              >
                {row.end}
              </text>
            ) : null}
            {row.status !== "complete" ? (
              <text x={plotLeft} y={y} dominant-baseline="middle" font-size={11}>
                {row.missingLabel}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
};

const SlopeMarks = ({
  rows,
  domain,
  margin,
  plotWidth,
  plotHeight,
  startLabel,
  endLabel,
  active,
  compact,
}: {
  rows: readonly ComparisonRow[];
  domain: { min: number; max: number };
  margin: { top: number; right: number; bottom: number; left: number };
  plotWidth: number;
  plotHeight: number;
  startLabel: string;
  endLabel: string;
  active: number;
  compact: boolean;
}) => {
  const plotTop = margin.top;
  const plotBottom = margin.top + plotHeight;
  const y = createLinearScale({
    domain: [domain.min, domain.max],
    range: [plotBottom, plotTop],
  });
  const startX = margin.left + plotWidth * 0.22;
  const endX = margin.left + plotWidth * 0.78;
  const placed = rows
    .map((row) => ({
      row,
      endY: row.end == null ? null : clamp(y(row.end), plotTop, plotBottom),
    }))
    .sort((left, right) => (left.endY ?? 0) - (right.endY ?? 0));
  const nudged = new Map<string, number>();
  let last = Number.NEGATIVE_INFINITY;
  for (const item of placed) {
    if (item.endY == null) {
      continue;
    }
    const next = item.endY < last + 12 ? last + 12 : item.endY;
    nudged.set(item.row.key, clamp(next, plotTop, plotBottom));
    last = next;
  }

  return (
    <g data-kamod-comparison-slope="">
      <text x={startX} y={16} text-anchor="middle" font-size={12}>
        {startLabel}
      </text>
      <text x={endX} y={16} text-anchor="middle" font-size={12}>
        {endLabel}
      </text>
      {rows.map((row, index) => {
        const startY = row.start == null ? null : clamp(y(row.start), plotTop, plotBottom);
        const endY = row.end == null ? null : clamp(y(row.end), plotTop, plotBottom);
        return (
          <g
            key={row.key}
            data-comparison-key={row.key}
            data-status={row.status}
            data-delta={row.delta ?? ""}
            data-active={active === index ? "true" : "false"}
          >
            {startY != null && endY != null ? (
              <line
                data-comparison-connector=""
                x1={startX}
                x2={endX}
                y1={startY}
                y2={endY}
                stroke="var(--chart-1, #2563eb)"
                stroke-width={active === index ? 2.5 : 1.5}
              />
            ) : null}
            {startY != null ? (
              <circle cx={startX} cy={startY} r={4} fill="var(--chart-2, #64748b)" />
            ) : null}
            {endY != null ? (
              <circle cx={endX} cy={endY} r={4} fill="var(--chart-1, #2563eb)" />
            ) : null}
            {!compact && startY != null && row.start != null ? (
              <text
                x={startX - 8}
                y={startY}
                text-anchor="end"
                dominant-baseline="middle"
                font-size={11}
              >
                {row.name} {row.start}
              </text>
            ) : (
              <text x={8} y={startY ?? plotTop} font-size={11}>
                {row.name}
              </text>
            )}
            {!compact && endY != null && row.end != null ? (
              <text
                data-comparison-end-label=""
                x={endX + 8}
                y={nudged.get(row.key) ?? endY}
                dominant-baseline="middle"
                font-size={11}
              >
                {row.end}
              </text>
            ) : null}
            {row.status !== "complete" ? (
              <text x={endX + 8} y={startY ?? plotTop} font-size={11}>
                {row.missingLabel}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
};

export const DumbbellChart = (props: Omit<ComparisonChartProps, "variant">) => (
  <ComparisonChart {...props} variant="dumbbell" />
);

export const SlopeChart = (props: Omit<ComparisonChartProps, "variant">) => (
  <ComparisonChart {...props} variant="slope" />
);
