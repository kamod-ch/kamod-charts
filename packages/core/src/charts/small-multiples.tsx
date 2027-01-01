import { useEffect, useMemo, useState } from "preact/hooks";
import { LineChart } from "./line-chart";
import {
  panelSmallMultipleDomain,
  prepareSmallMultiplePanels,
  sharedSmallMultipleDomain,
  smallMultipleYearStatus,
  smallMultipleYears,
  type SmallMultipleDomain,
  type SmallMultipleLongRow,
  type SmallMultiplePanel,
  type SmallMultipleYearStatus,
} from "./small-multiples-model";
import type { ChartGroupController } from "../runtime/group";
import { useChartGroup, useChartGroupProps, useChartGroupSnapshot } from "../runtime/group-preact";

export interface SmallMultiplesProps {
  rows: readonly SmallMultipleLongRow[];
  columns?: number;
  independentY?: boolean;
  title?: string;
  seriesLabel?: string;
  width?: number;
  height?: number;
  initialYear?: number | null;
}

export {
  panelSmallMultipleDomain,
  prepareSmallMultiplePanels,
  sharedSmallMultipleDomain,
  smallMultipleYearStatus,
  smallMultipleYears,
  syntheticSmallMultiples,
} from "./small-multiples-model";
export type {
  SmallMultipleDomain,
  SmallMultipleLongRow,
  SmallMultiplePanel,
  SmallMultipleRow,
  SmallMultipleYearStatus,
} from "./small-multiples-model";

const statusText = (status: SmallMultipleYearStatus, value: number | null): string => {
  if (status === "value") {
    return String(value);
  }
  return "fehlende Meldung";
};

const PanelView = ({
  panel,
  group,
  yDomain,
  independentY,
  width,
  height,
  seriesLabel,
  selectedYear,
}: {
  panel: SmallMultiplePanel;
  group: ChartGroupController;
  yDomain: SmallMultipleDomain;
  independentY: boolean;
  width: number;
  height: number;
  seriesLabel: string;
  selectedYear: number | null;
}) => {
  const binding = useChartGroupProps(group, {
    id: panel.id,
    data: panel.rows,
    xKey: "year",
    maxDistance: 0,
  });
  const reading = smallMultipleYearStatus(panel, selectedYear);
  return (
    <article
      data-small-multiple={panel.id}
      data-year-status={reading.status}
      data-year-index={reading.index ?? ""}
      data-y-min={yDomain.min}
      data-y-max={yDomain.max}
      data-y-scale={independentY ? "independent" : "shared"}
      style={{ minWidth: 0 }}
    >
      <h3
        data-small-multiple-title=""
        style={{
          margin: "0 0 0.25rem",
          fontSize: "0.95rem",
          lineHeight: 1.35,
          overflowWrap: "anywhere",
        }}
      >
        {panel.title}
      </h3>
      <p data-scale-label="" style={{ margin: "0 0 0.25rem", fontSize: "0.75rem" }}>
        {independentY ? "Independent scale" : "Shared scale"}
      </p>
      <p data-year-note="" style={{ margin: "0 0 0.25rem" }}>
        {selectedYear == null
          ? ""
          : `${selectedYear}: ${statusText(reading.status, reading.value)}`}
      </p>
      <LineChart
        {...binding}
        title={panel.title}
        series={[{ key: "value", id: "value", label: seriesLabel, color: "var(--chart-1)" }]}
        yDomain={[yDomain.min, yDomain.max]}
        showLegend={false}
        showPoints
        connectNulls={false}
        format={{ x: { kind: "year" } }}
        width={width}
        height={height}
        margin={{ top: 8, right: 22, bottom: 24, left: 32 }}
      />
    </article>
  );
};

export const SmallMultiples = ({
  rows,
  columns = 1,
  independentY = false,
  title = "Small multiples",
  seriesLabel = "Value",
  width = 280,
  height = 140,
  initialYear = null,
}: SmallMultiplesProps) => {
  const panels = useMemo(() => prepareSmallMultiplePanels(rows), [rows]);
  const years = useMemo(() => smallMultipleYears(panels), [panels]);
  const shared = useMemo(() => sharedSmallMultipleDomain(panels), [panels]);
  const fullDomain =
    years.length === 0 ? undefined : ([years[0]!, years[years.length - 1]!] as const);
  const group = useChartGroup({
    xScale: "linear",
    fullDomain,
    initialX: initialYear,
  });
  const snapshot = useChartGroupSnapshot(group);
  const [interactionMs, setInteractionMs] = useState<number | null>(null);
  useEffect(() => {
    if (fullDomain) {
      group.setFullDomain(fullDomain);
    }
  }, [group, fullDomain]);

  const selectedYear = typeof snapshot.activeX === "number" ? snapshot.activeX : null;
  const columnCount = Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : 1;
  const selectYear = (year: number) => {
    const started = performance.now();
    group.select(year);
    setInteractionMs(performance.now() - started);
  };

  return (
    <section
      data-small-multiples=""
      data-columns={columnCount}
      data-independent-y={independentY ? "true" : "false"}
      data-selected-year={selectedYear ?? ""}
      data-panel-count={panels.length}
      data-interaction-ms={interactionMs ?? ""}
      aria-label={title}
    >
      <div data-small-multiples-legend="" role="list">
        <span role="listitem">
          <span
            aria-hidden="true"
            style={{
              display: "inline-block",
              width: "0.75rem",
              height: "0.75rem",
              marginRight: "0.35rem",
              background: "var(--chart-1, #2563eb)",
            }}
          />
          {seriesLabel}
        </span>
      </div>
      <div role="group" aria-label="Year" data-small-multiples-years="">
        {years.map((year) => (
          <button
            key={year}
            type="button"
            data-year={year}
            aria-pressed={selectedYear === year}
            onClick={() => selectYear(year)}
          >
            {year}
          </button>
        ))}
      </div>
      <div
        data-small-multiples-grid=""
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
          gap: "0.75rem",
          minWidth: 0,
        }}
      >
        {panels.map((panel) => (
          <PanelView
            key={panel.id}
            panel={panel}
            group={group}
            yDomain={independentY ? panelSmallMultipleDomain(panel) : shared}
            independentY={independentY}
            width={width}
            height={height}
            seriesLabel={seriesLabel}
            selectedYear={selectedYear}
          />
        ))}
      </div>
      <table data-small-multiples-table="">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Name</th>
            {years.map((year) => (
              <th key={year} scope="col">
                {year}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {panels.map((panel) => (
            <tr key={panel.id} data-small-multiple-row={panel.id}>
              <th scope="row">{panel.title}</th>
              {years.map((year) => {
                const reading = smallMultipleYearStatus(panel, year);
                return <td key={year}>{statusText(reading.status, reading.value)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};
