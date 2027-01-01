import { useEffect, useMemo, useState } from "preact/hooks";
import { CantonMap, type MapDatum } from "@kamod-ch/charts/map";
import {
  createDashboardFilterController,
  type DashboardFilterSnapshot,
} from "@kamod-ch/charts/dashboard";
import fixture from "../../docs/data/canton-map.json";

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

export const CantonMapFixture = () => {
  const controller = useMemo(() => createDashboardFilterController(REGION_FILTER), []);
  const [snapshot, setSnapshot] = useState<DashboardFilterSnapshot>(() => controller.getSnapshot());
  const [year, setYear] = useState(2026);
  const [empty, setEmpty] = useState(false);
  const [relative, setRelative] = useState(false);
  useEffect(() => controller.subscribe(() => setSnapshot(controller.getSnapshot())), [controller]);
  const selected =
    snapshot.filters[0]?.criteria.type === "eq" ? String(snapshot.filters[0].criteria.value) : null;

  return (
    <main data-testid="canton-map-fixture">
      <button type="button" data-map-year={2024} onClick={() => setYear(2024)}>
        2024
      </button>
      <button type="button" data-map-year={2025} onClick={() => setYear(2025)}>
        2025
      </button>
      <button type="button" data-map-year={2026} onClick={() => setYear(2026)}>
        2026
      </button>
      <button
        type="button"
        data-map-empty-toggle=""
        onClick={() => setEmpty((current) => !current)}
      >
        Ohne Daten
      </button>
      <button
        type="button"
        data-map-relative-toggle=""
        onClick={() => setRelative((current) => !current)}
      >
        Relativ
      </button>
      <p data-map-filter="">{selected ?? "Alle Kantone"}</p>
      {relative ? (
        <CantonMap
          data={fixture.relative}
          valueKind="relative"
          referenceLabel="Ladepunkte je dokumentierte Basis"
          selectedId={selected}
          onSelect={(id) => {
            if (id == null) {
              controller.clear();
              return;
            }
            controller.setFilter("region", { type: "eq", value: id });
          }}
          title="Fiktive Quoten"
        />
      ) : (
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
        />
      )}
    </main>
  );
};
