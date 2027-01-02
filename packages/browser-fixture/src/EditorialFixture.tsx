import { useMemo, useState } from "preact/hooks";
import { LineChart } from "@kamod-ch/charts";
import { EditorialChart, serializeEditorialCsv } from "@kamod-ch/charts/editorial";

const source = [
  { year: 2024, canton: "ZH", points: 60 },
  { year: 2024, canton: "BE", points: 40 },
  { year: 2024, canton: "TI", points: 0 },
  { year: 2025, canton: "ZH", points: 75 },
  { year: 2025, canton: "BE", points: null },
  { year: 2025, canton: "TI", points: 5 },
  { year: 2026, canton: "ZH", points: 90 },
  { year: 2026, canton: "BE", points: 60 },
  { year: 2026, canton: "TI", points: 10 },
];

const sumYear = (canton: string) =>
  [2024, 2025, 2026].map((year) => {
    const rows = source.filter(
      (row) => row.year === year && (canton === "all" || row.canton === canton),
    );
    const values = rows.map((row) => row.points).filter((value): value is number => value != null);
    const complete = canton === "all" ? values.length === 3 : values.length === 1;
    return {
      year,
      points: complete ? values.reduce((sum, value) => sum + value, 0) : null,
    };
  });

export const EditorialFixture = () => {
  const [canton, setCanton] = useState("all");
  const [csv, setCsv] = useState("");
  const data = useMemo(() => sumYear(canton), [canton]);
  const width = Math.min(768, Math.max(320, window.innerWidth - 32));

  return (
    <main>
      <div>
        <button type="button" data-testid="canton-zh" onClick={() => setCanton("ZH")}>
          ZH
        </button>
        <button type="button" data-testid="canton-reset" onClick={() => setCanton("all")}>
          Reset
        </button>
        <button
          type="button"
          data-testid="export-csv"
          onClick={() =>
            setCsv(
              serializeEditorialCsv({
                data: source,
                columns: [
                  { key: "year", header: "year", value: (row) => row.year },
                  { key: "canton", header: "canton", value: (row) => row.canton },
                  { key: "points", header: "points", value: (row) => row.points },
                ],
                publishedKeys: ["year", "canton", "points"],
                visibleRowFilter: canton === "all" ? undefined : (row) => row.canton === canton,
              }),
            )
          }
        >
          CSV
        </button>
      </div>
      <EditorialChart
        id="fixture-one"
        title="Ladepunkte nach Jahr"
        takeaway="2025 fehlt eine Meldung"
        sources={[{ label: "Fixture", href: "https://example.com/fixture" }]}
        dataStand="2026-12-31"
        filterNote={canton === "all" ? "Alle Kantone" : canton}
        status="publication"
        table={{
          data,
          columns: [
            { id: "year", header: "Jahr", accessor: "year" },
            { id: "points", header: "Punkte", accessor: "points" },
          ],
        }}
        csv={{
          data: source,
          columns: [
            { key: "year", header: "year", value: (row) => row.year },
            { key: "canton", header: "canton", value: (row) => row.canton },
            { key: "points", header: "points", value: (row) => row.points },
          ],
          publishedKeys: ["year", "canton", "points"],
          visibleRowFilter: canton === "all" ? undefined : (row) => row.canton === canton,
        }}
      >
        <LineChart
          data={data}
          xKey="year"
          xScale="linear"
          format={{ x: { kind: "year" } }}
          width={width}
          height={260}
          series={[{ key: "points", id: "points", label: "Ladepunkte" }]}
          endLabels
          callouts={[
            {
              id: "missing-2025",
              x: 2025,
              y: canton === "all" ? 100 : 60,
              title: "2025",
              text: "2025 fehlt eine Meldung",
            },
          ]}
        />
      </EditorialChart>
      <EditorialChart
        id="fixture-two"
        title="Zweite unabhängige Grafik"
        sources={[{ label: "Fixture", href: "https://example.com/fixture" }]}
        dataStand="2026-12-31"
        status="publication"
      >
        <LineChart
          data={data}
          xKey="year"
          width={width}
          height={220}
          series={[{ key: "points", id: "points", label: "Ladepunkte" }]}
        />
      </EditorialChart>
      <pre data-testid="csv-output">{csv}</pre>
    </main>
  );
};
