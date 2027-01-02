import { useState } from "preact/hooks";
import { SmallMultiples, syntheticSmallMultiples } from "@kamod-ch/charts/small-multiples";
import rows from "../../docs/data/journalism/journalism-rows.json";

const names: Record<string, string> = { ZH: "Zürich", BE: "Bern", TI: "Tessin" };

const cantonRows = rows.map((row) => ({
  year: row.year,
  key: row.canton,
  title: names[row.canton] ?? row.canton,
  value: row.points,
}));

const wideRows = syntheticSmallMultiples(26).flatMap((panel) =>
  panel.rows.map((row) => ({
    year: row.year,
    key: panel.id,
    title: panel.title,
    value: row.value,
  })),
);

export const SmallMultiplesFixture = () => {
  const [columns, setColumns] = useState(
    window.innerWidth < 480 ? 1 : window.innerWidth < 900 ? 2 : 3,
  );
  const [wide, setWide] = useState(false);
  const [independentY, setIndependentY] = useState(false);
  return (
    <main data-testid="small-multiples-fixture">
      <button type="button" data-columns-set="1" onClick={() => setColumns(1)}>
        1
      </button>
      <button type="button" data-columns-set="2" onClick={() => setColumns(2)}>
        2
      </button>
      <button type="button" data-columns-set="3" onClick={() => setColumns(3)}>
        3
      </button>
      <button type="button" data-panel-set="26" onClick={() => setWide(true)}>
        26
      </button>
      <button type="button" data-independent-y="" onClick={() => setIndependentY(true)}>
        Independent
      </button>
      <SmallMultiples
        rows={wide ? wideRows : cantonRows}
        columns={columns}
        independentY={independentY}
        initialYear={2024}
        title="Charging points by canton"
        seriesLabel="Ladepunkte"
        width={columns === 1 ? 300 : 220}
        height={140}
      />
    </main>
  );
};
