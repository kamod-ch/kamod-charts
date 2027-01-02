import { FunnelChart, GaugeChart, LineChart } from "@kamod-ch/charts";

export const SpecialFixture = () => (
  <div>
    <div data-testid="special-charts">
      <FunnelChart
        data={[
          { label: "Impressions", value: 1000 },
          { label: "Clicks", value: 200 },
          { label: "Applications", value: 50 },
        ]}
        labelKey="label"
        valueKey="value"
        width={480}
        height={240}
      />
      <GaugeChart value={75} min={50} max={100} label="Syncding" status="in range" />
    </div>
    <div data-testid="log-chart">
      <LineChart
        data={[
          { x: 1, y: 1 },
          { x: 2, y: 10 },
          { x: 3, y: 100 },
          { x: 4, y: 1000 },
        ]}
        xKey="x"
        yScale="log"
        yDomain={[1, 1000]}
        series={[{ key: "y", id: "y" }]}
        width={640}
        height={320}
      />
    </div>
  </div>
);
