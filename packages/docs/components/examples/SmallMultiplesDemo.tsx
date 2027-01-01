import { useState } from "preact/hooks";
import { SmallMultiples, syntheticSmallMultiples } from "@kamod-ch/charts/small-multiples";
import rows from "../../data/journalism/journalism-rows.json";

const names: Record<string, string> = { ZH: "Zürich", BE: "Bern", TI: "Tessin" };

const cantonRows = rows.map((row) => ({
  year: row.year,
  key: row.canton,
  title: names[row.canton] ?? row.canton,
  value: row.points,
}));

const allRows = syntheticSmallMultiples(26).flatMap((panel) =>
  panel.rows.map((row) => ({
    year: row.year,
    key: panel.id,
    title: panel.title,
    value: row.value,
  })),
);

export const SmallMultiplesDemo = () => {
  const [columns, setColumns] = useState(1);
  const [independentY, setIndependentY] = useState(false);
  const [wide, setWide] = useState(false);
  return (
    <div data-small-multiples-demo="">
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
        <button type="button" data-columns-set="1" onClick={() => setColumns(1)}>
          1 column
        </button>
        <button type="button" data-columns-set="2" onClick={() => setColumns(2)}>
          2 columns
        </button>
        <button type="button" data-columns-set="3" onClick={() => setColumns(3)}>
          3 columns
        </button>
        <button
          type="button"
          data-independent-y=""
          onClick={() => setIndependentY((value) => !value)}
        >
          {independentY ? "Shared scale" : "Independent scales"}
        </button>
        <button
          type="button"
          data-panel-set={wide ? "3" : "26"}
          onClick={() => setWide((value) => !value)}
        >
          {wide ? "Three cantons" : "26 panels"}
        </button>
      </div>
      <SmallMultiples
        rows={wide ? allRows : cantonRows}
        columns={columns}
        independentY={independentY}
        initialYear={2024}
        title="Charging points by canton"
        seriesLabel="Ladepunkte"
        width={columns === 1 ? 520 : 260}
        height={150}
      />
    </div>
  );
};
