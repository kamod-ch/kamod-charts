import { useEffect, useMemo, useState } from "preact/hooks";
import { CantonMap, type MapDatum } from "@kamod-ch/charts/map";
import {
  createDashboardFilterController,
  type DashboardFilterSnapshot,
} from "@kamod-ch/charts/dashboard";
import fixture from "../../data/canton-map.json";

const REGION_FILTER = [
  {
    id: "region",
    label: "Kanton",
    source: { panel: "map", field: "canton" },
    targets: [{ panel: "map", field: "canton" }],
  },
] as const;

const yearData = (year: number): MapDatum[] =>
  fixture.absolute
    .filter((row) => row.year === year)
    .map((row) => ({ id: row.canton, value: row.points }));

export const CantonMapDemo = () => {
  const controller = useMemo(() => createDashboardFilterController(REGION_FILTER), []);
  const [snapshot, setSnapshot] = useState<DashboardFilterSnapshot>(() => controller.getSnapshot());
  const [year, setYear] = useState(2026);
  const [empty, setEmpty] = useState(false);
  useEffect(() => controller.subscribe(() => setSnapshot(controller.getSnapshot())), [controller]);
  const selected =
    snapshot.filters[0]?.criteria.type === "eq" ? String(snapshot.filters[0].criteria.value) : null;

  return (
    <div data-canton-map-demo="">
      <p>Fiktive Testdaten · drei gemeldete Kantone auf 26 Gebieten.</p>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
        {[2024, 2025, 2026].map((value) => (
          <button key={value} type="button" data-map-year={value} onClick={() => setYear(value)}>
            {value}
          </button>
        ))}
        <button
          type="button"
          data-map-empty-toggle=""
          onClick={() => setEmpty((current) => !current)}
        >
          {empty ? "Daten laden" : "Ohne Daten"}
        </button>
      </div>
      <CantonMap
        data={empty ? [] : yearData(year)}
        dataStand={String(year)}
        selectedId={selected}
        onSelect={(id) => {
          if (id == null) {
            controller.clear();
            return;
          }
          controller.setFilter("region", { type: "eq", value: id });
        }}
        title="Fiktive Ladepunkte"
        unit="Ladepunkte"
      />
    </div>
  );
};
