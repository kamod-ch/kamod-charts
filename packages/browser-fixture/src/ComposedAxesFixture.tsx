import { useState } from "preact/hooks";
import { ComposedChart } from "@kamod-ch/charts";

const rows = [
  { month: "Jan", views: 1800, conversion: 0.045 },
  { month: "Feb", views: 900, conversion: null },
];

export const ComposedAxesFixture = () => {
  const [width, setWidth] = useState(640);

  return (
    <div data-testid="composed-axes">
      <button type="button" data-testid="narrow" onClick={() => setWidth(160)}>
        Narrow
      </button>
      <ComposedChart
        data={rows}
        xKey="month"
        width={width}
        height={320}
        showLegend
        tooltip
        title="Views and conversion"
        yAxes={[
          {
            id: "count",
            label: "Views",
            format: {
              locale: "de-CH",
              number: { style: "currency", currency: "CHF", maximumFractionDigits: 0 },
            },
          },
          {
            id: "rate",
            orientation: "right",
            domain: [0, 0.045],
            ticks: [0, 0.045],
            format: {
              locale: "de-DE",
              number: { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 },
            },
          },
        ]}
        series={[
          { type: "bar", key: "views", id: "views", label: "Views", yAxisId: "count" },
          { type: "line", key: "conversion", id: "rate", label: "Rate", yAxisId: "rate" },
        ]}
      />
    </div>
  );
};
