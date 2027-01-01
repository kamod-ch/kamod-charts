import { render } from "@testing-library/preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { CantonMap, serializeCantonMapCsv } from "../src/charts/canton-map";
import {
  SCHEMATIC_MAP_SOURCE,
  SWISS_CANTONS,
  schematicCantonTerritories,
} from "../src/charts/map-geometry";
import { joinMapData } from "../src/charts/map-model";
import fixture from "./fixtures/canton-map.json";

const territories = schematicCantonTerritories();

const yearRows = (year: number) =>
  fixture.absolute
    .filter((row) => row.year === year)
    .map((row) => ({ id: row.canton, value: row.points }));

describe("canton map model", () => {
  it("joins three reported values onto 26 territories and leaves 23 missing", () => {
    const joined = joinMapData({
      territories,
      data: yearRows(2026),
      geometry: SCHEMATIC_MAP_SOURCE,
      dataStand: "2026",
    });
    expect(SWISS_CANTONS).toHaveLength(26);
    expect(joined.expected).toBe(26);
    expect(joined.reported).toBe(3);
    expect(joined.missingIds).toHaveLength(23);
    expect(joined.regions.find((region) => region.id === "ZH")?.value).toBe(90);
    expect(joined.regions.find((region) => region.id === "BE")?.value).toBe(60);
    expect(joined.regions.find((region) => region.id === "TI")?.value).toBe(10);
    expect(joined.unknownIds).toEqual(["XX"]);
    expect(joined.national).toMatchObject({ value: 160, method: "sum" });
  });

  it("keeps 0 distinct from a missing report and diagnoses duplicates and stand mismatch", () => {
    const joined = joinMapData({
      territories,
      data: [
        { id: "TI", value: 0 },
        { id: "BE", value: null },
        { id: "ZH", value: 60 },
        { id: "ZH", value: 61 },
      ],
      geometry: {
        kind: "host",
        stand: "2024-01-01",
        label: "Host geometry",
        attribution: "Host",
      },
      dataStand: "2026-01-01",
    });
    expect(joined.regions.find((region) => region.id === "TI")).toMatchObject({
      status: "zero",
      value: 0,
    });
    expect(joined.regions.find((region) => region.id === "BE")).toMatchObject({
      status: "missing",
      value: null,
    });
    expect(joined.duplicates).toEqual(["ZH"]);
    expect(joined.historicalMismatch).toBe(true);
    expect(joined.regions.find((region) => region.id === "TI")?.fill).not.toBe(
      joined.regions.find((region) => region.id === "BE")?.fill,
    );
  });

  it("computes a relative national value from sums, not from the mean of canton rates", () => {
    const joined = joinMapData({
      territories,
      data: fixture.relative,
      geometry: SCHEMATIC_MAP_SOURCE,
      valueKind: "relative",
      referenceLabel: "Ladepunkte je dokumentierte Basis",
    });
    const mean = (0.45 + 0.6 + 0.2) / 3;
    expect(joined.national.method).toBe("ratio");
    expect(joined.national.numerator).toBe(160);
    expect(joined.national.denominator).toBe(350);
    expect(joined.national.value).toBeCloseTo(160 / 350);
    expect(joined.national.value).not.toBeCloseTo(mean);
  });

  it("leaves every territory missing when no data are supplied", () => {
    const joined = joinMapData({
      territories,
      data: [],
      geometry: SCHEMATIC_MAP_SOURCE,
    });
    expect(joined.empty).toBe(true);
    expect(joined.reported).toBe(0);
    expect(joined.missingIds).toHaveLength(26);
    expect(joined.national.value).toBeNull();
  });
});

describe("canton map chart", () => {
  it("renders a labeled schematic view, original values, and attribution in CSV", () => {
    const html = renderToString(
      <CantonMap data={yearRows(2026)} dataStand="2026" title="Ladepunkte" />,
    );
    expect(html).toContain("Schematische Testansicht");
    expect(html).toContain("keine Schweizer Kantonsgrenzen");
    expect(html).toContain("Unbekannte IDs: XX");
    expect(html).toContain("23 fehlende Gebiete");
    expect(html).toContain('data-map-status="missing"');
    const csv = serializeCantonMapCsv(
      joinMapData({
        territories,
        data: yearRows(2026),
        geometry: SCHEMATIC_MAP_SOURCE,
      }),
      SCHEMATIC_MAP_SOURCE,
    );
    expect(csv).toContain("ZH,Zürich,90");
    expect(csv).toContain("Schematische Testgeometrie");
  });

  it("shows Ticino 0 and Bern as a missing report in 2025", () => {
    const { container } = render(
      <CantonMap data={yearRows(2024)} title="2024" width={700} height={400} />,
    );
    expect(container.querySelector('[data-map-region="TI"]')?.getAttribute("data-map-status")).toBe(
      "zero",
    );
    const missing = render(
      <CantonMap data={yearRows(2025)} title="2025" width={700} height={400} />,
    );
    expect(
      missing.container.querySelector('[data-map-row="BE"]')?.getAttribute("data-map-status"),
    ).toBe("missing");
    expect(missing.container.textContent).toContain("fehlende Meldung");
  });

  it("renders the empty state and a relative denominator", () => {
    const empty = renderToString(<CantonMap data={[]} title="Leer" />);
    expect(empty).toContain("Keine Daten.");
    const relative = renderToString(
      <CantonMap
        data={fixture.relative}
        valueKind="relative"
        referenceLabel="Ladepunkte je Basis"
        title="Quoten"
      />,
    );
    expect(relative).toContain("Bezugsgrösse: Ladepunkte je Basis");
    expect(relative).toContain("Nenner 350");
    expect(relative).toContain("Kantonsquoten werden nicht gemittelt");
  });
});
