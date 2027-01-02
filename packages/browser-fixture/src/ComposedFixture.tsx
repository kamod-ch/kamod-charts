import { useState } from "preact/hooks";
import { ComposedChart } from "@kamod-ch/charts";

const rows = [
  { month: "Jan", calls: 42, applications: 18 },
  { month: "Feb", calls: 36, applications: 22 },
  { month: "Mar", calls: 51, applications: 28 },
];

type Row = { month: string; calls: number; applications: number };

const series = [
  { type: "area" as const, key: "applications" as const, label: "Applications" },
  { type: "bar" as const, key: "calls" as const, label: "Calls" },
  { type: "line" as const, key: () => 30, id: "target", label: "Target" },
];

export const ComposedFixture = () => {
  const [width, setWidth] = useState(640);

  return (
    <div data-testid="composed-fixture">
      <button type="button" data-testid="widen" onClick={() => setWidth(800)}>
        Widen
      </button>
      <div data-testid="primary">
        <ComposedChart
          data={rows}
          xKey="month"
          series={series}
          width={width}
          height={320}
          tooltip
          showLegend
          title="Recruiting"
        />
      </div>
      <div data-testid="secondary">
        <ComposedChart
          data={rows}
          xKey="month"
          series={series}
          width={480}
          height={240}
          tooltip
          title="Second"
        />
      </div>
      <div data-testid="empty">
        <ComposedChart<Row>
          data={[]}
          xKey="month"
          series={series}
          width={320}
          height={160}
          title="Empty"
        />
      </div>
    </div>
  );
};
