import { useEffect, useMemo, useState } from "preact/hooks";
import { LineChart } from "@kamod-ch/charts/line";
import { evaluateChartCompleteness, type ChartCompletenessRow } from "@kamod-ch/charts/data";
import { EditorialChart, VisualTable, serializeEditorialCsv } from "@kamod-ch/charts/editorial";
import {
  createDashboardFilterController,
  parseDashboardSpec,
  prepareDashboardData,
  resolveDashboardFilterSelection,
  type DashboardFilterSnapshot,
} from "@kamod-ch/charts/dashboard";
import dashboardV1 from "../../data/journalism/dashboard.v1.json";
import rows from "../../data/journalism/journalism-rows.json";

const CANTONS = [
  { id: "ZH", name: "Zürich" },
  { id: "BE", name: "Bern" },
  { id: "TI", name: "Tessin" },
] as const;

const parsed = parseDashboardSpec(dashboardV1);
if (!parsed.ok) {
  throw new Error(parsed.issues.map((issue) => issue.message).join("; "));
}
const dashboard = parsed.spec;
const dashboardFilters = dashboard.filters ?? [];
const regionFilter = dashboardFilters[0];
if (!regionFilter) {
  throw new Error("Dashboard fixture is missing the region filter");
}
const activeRegionFilter = regionFilter;

const cantonName = (id: string) => CANTONS.find((canton) => canton.id === id)?.name ?? id;

export function ChargingInfrastructureDemo({ instanceId = "pilot" }: { instanceId?: string }) {
  const controller = useMemo(() => createDashboardFilterController(dashboardFilters), []);
  const [snapshot, setSnapshot] = useState<DashboardFilterSnapshot>(() => controller.getSnapshot());
  useEffect(() => controller.subscribe(() => setSnapshot(controller.getSnapshot())), [controller]);

  const prepared = prepareDashboardData(dashboard, { charging: rows }, undefined, snapshot.filters);
  if (!prepared.ok) {
    return <p role="alert">{prepared.message}</p>;
  }
  const ranking = prepared.panels[0];
  const trend = prepared.panels[1];
  if (!ranking || !trend) {
    return <p role="alert">Dashboard panels are missing</p>;
  }
  const selected =
    snapshot.filters[0]?.criteria.type === "eq" ? String(snapshot.filters[0].criteria.value) : null;
  const expectedKeys = selected ? [selected] : CANTONS.map((canton) => canton.id);
  const completeness = evaluateChartCompleteness(trend.rows, {
    periodField: "year",
    valueField: "total",
    validField: "valid",
    expectedField: "expected",
    keyField: "canton",
    expectedKeys,
    sourceRows: rows,
    sourceIndices: trend.sourceIndices,
  });
  const displayRows = trend.rows.map((row, index) => ({
    year: Number((row as { year: number }).year),
    total: completeness[index]?.value ?? null,
    valid: Number((row as { valid: number }).valid),
    expected: Number((row as { expected: number }).expected),
  }));
  const rankingRows = ranking.rows.map((row) => {
    const canton = String((row as { canton: string }).canton);
    const series = [2024, 2025, 2026].map((year) => {
      const source = rows.find((item) => item.year === year && item.canton === canton);
      return source?.points ?? null;
    });
    return {
      key: canton,
      name: cantonName(canton),
      value: (row as { points: number | null }).points,
      series,
    };
  });
  const incomplete = completeness.find((row) => row.status !== "complete");
  const takeaway = selected
    ? `${cantonName(selected)}: ${displayRows
        .map((row) => `${row.year} ${row.total ?? "Lücke"}`)
        .join(", ")}.`
    : "2026 liegt die Summe bei 160. Für 2025 fehlt eine Meldung.";
  const subtitle = selected
    ? `Auswahl ${cantonName(selected)}`
    : "Fiktive Testdaten · drei Kantone";

  const selectCanton = (canton: string | null) => {
    if (canton == null) {
      controller.clear();
      return;
    }
    controller.setFilter("region", { type: "eq", value: canton });
  };

  const selectFromTable = (key: string) => {
    const index = ranking.rows.findIndex((row) => (row as { canton: string }).canton === key);
    if (index < 0) {
      return;
    }
    controller.setFilter(
      "region",
      resolveDashboardFilterSelection(activeRegionFilter, ranking, rows, index),
    );
  };

  return (
    <article data-charging-article={instanceId} style={{ maxWidth: "100%" }}>
      <p data-fictional-note="">Fiktive Testdaten · drei Kantone</p>
      <h2>Wie entwickelt sich die Ladeinfrastruktur?</h2>
      <p>
        Alle drei Kantone: 2024 = 100, 2025 = Lücke (2 von 3 gemeldet), 2026 = 160. Zürich 60 / 75 /
        90, Bern 40 / keine Meldung / 60, Tessin 0 / 5 / 10.
      </p>
      <div role="group" aria-label="Kanton" data-canton-choice="">
        <button type="button" data-canton="all" onClick={() => selectCanton(null)}>
          Alle
        </button>
        {CANTONS.map((canton) => (
          <button
            key={canton.id}
            type="button"
            data-canton={canton.id}
            aria-pressed={selected === canton.id}
            onClick={() => selectCanton(canton.id)}
          >
            {canton.name}
          </button>
        ))}
        <button type="button" data-canton="reset" onClick={() => controller.clear()}>
          Reset
        </button>
      </div>
      <VisualTable
        rows={rankingRows}
        caption="Ladepunkte 2026"
        selectedKey={selected}
        onSelect={selectFromTable}
        valueHeader="Ladepunkte"
      />
      <p data-ranking-constant="">Die Rangliste bleibt bei der Auswahl unverändert.</p>
      <EditorialChart<ChartCompletenessRow>
        id={`${instanceId}-trend`}
        title="Wie entwickelt sich die Ladeinfrastruktur?"
        subtitle={subtitle}
        unit="Ladepunkte"
        takeaway={takeaway}
        sources={[
          { label: "Fiktive Kantonsmeldungen", href: "https://example.com/charging-points" },
        ]}
        dataStand="2026-12-31"
        methodology="Nur vollständige Summen. 0 bleibt ein Messwert. 2025 fehlt Bern."
        filterNote={selected ? cantonName(selected) : "Alle Kantone"}
        status="publication"
        table={{
          data: completeness,
          columns: [
            { id: "period", header: "Jahr", accessor: "period" },
            { id: "value", header: "Wert", accessor: "value" },
            { id: "status", header: "Status", accessor: "status" },
            { id: "message", header: "Hinweis", accessor: "message" },
          ],
        }}
        csv={{
          data: completeness,
          columns: [],
          completeness,
        }}
      >
        <LineChart
          data={displayRows}
          xKey="year"
          xScale="linear"
          format={{ locale: "de-CH", x: { kind: "year" } }}
          height={280}
          initialWidth={640}
          series={[{ id: "total", key: "total", label: selected ? cantonName(selected) : "Alle" }]}
          endLabels
          title="Ladepunkte"
        />
      </EditorialChart>
      {incomplete ? (
        <p data-completeness-note="" role="status">
          {String(incomplete.period)}: {incomplete.message}
        </p>
      ) : (
        <p data-completeness-note="" role="status">
          Alle Jahre vollständig.
        </p>
      )}
      <pre data-csv-preview="" hidden>
        {serializeEditorialCsv({
          data: completeness,
          columns: [],
          completeness,
        })}
      </pre>
    </article>
  );
}
