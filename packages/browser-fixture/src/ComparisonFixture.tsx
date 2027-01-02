import { useState } from "preact/hooks";
import {
  ComparisonChart,
  comparisonFromPeriodRows,
  type ComparisonVariant,
} from "@kamod-ch/charts/comparison";
import rows from "../../docs/data/journalism/journalism-rows.json";

const names: Record<string, string> = { ZH: "Zürich", BE: "Bern", TI: "Tessin" };

export const ComparisonFixture = () => {
  const [variant, setVariant] = useState<ComparisonVariant>("dumbbell");
  const [endYear, setEndYear] = useState(2026);
  const width = Math.min(640, Math.max(280, window.innerWidth - 32));
  const data = comparisonFromPeriodRows(
    rows.map((row) => ({
      period: row.year,
      key: row.canton,
      name: names[row.canton] ?? row.canton,
      value: row.points,
    })),
    2024,
    endYear,
  );

  return (
    <main data-testid="comparison-fixture">
      <button type="button" data-variant-toggle="dumbbell" onClick={() => setVariant("dumbbell")}>
        Dumbbell
      </button>
      <button type="button" data-variant-toggle="slope" onClick={() => setVariant("slope")}>
        Slope
      </button>
      <button type="button" data-end-year="2025" onClick={() => setEndYear(2025)}>
        2025
      </button>
      <ComparisonChart
        data={data}
        variant={variant}
        startLabel="2024"
        endLabel={String(endYear)}
        title="Charging points by canton"
        width={width}
        height={280}
        compact={width < 400}
      />
    </main>
  );
};
