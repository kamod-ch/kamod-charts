import { useState } from "preact/hooks";
import {
  ComparisonChart,
  comparisonFromPeriodRows,
  type ComparisonVariant,
} from "@kamod-ch/charts/comparison";
import rows from "../../data/journalism/journalism-rows.json";

const names: Record<string, string> = { ZH: "Zürich", BE: "Bern", TI: "Tessin" };

const periodRows = rows.map((row) => ({
  period: row.year,
  key: row.canton,
  name: names[row.canton] ?? row.canton,
  value: row.points,
}));

export const ComparisonDemo = () => {
  const [variant, setVariant] = useState<ComparisonVariant>("dumbbell");
  const [endYear, setEndYear] = useState(2026);
  const data = comparisonFromPeriodRows(periodRows, 2024, endYear);

  return (
    <div data-comparison-demo="">
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
        <button type="button" data-variant-toggle="dumbbell" onClick={() => setVariant("dumbbell")}>
          Dumbbell
        </button>
        <button type="button" data-variant-toggle="slope" onClick={() => setVariant("slope")}>
          Slope
        </button>
        <button type="button" data-end-year="2026" onClick={() => setEndYear(2026)}>
          2024 → 2026
        </button>
        <button type="button" data-end-year="2025" onClick={() => setEndYear(2025)}>
          2024 → 2025
        </button>
      </div>
      <ComparisonChart
        data={data}
        variant={variant}
        startLabel="2024"
        endLabel={String(endYear)}
        title="Charging points by canton"
        description="Fictional test data for three cantons."
        width={640}
        height={280}
      />
    </div>
  );
};
