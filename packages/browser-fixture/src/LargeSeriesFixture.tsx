import { LineChart } from "@kamod-ch/charts";

const count = 4_000;
const rows = Array.from({ length: count }, (_, index) => ({
  t: index,
  y: index === 1_600 ? 50 : Math.sin(index / 30),
}));

export const LargeSeriesFixture = () => (
  <div data-testid="large-series">
    <LineChart
      data={rows}
      xKey="t"
      xScale="linear"
      series={[{ key: "y", id: "load", label: "Load" }]}
      width={640}
      height={320}
      downsample
      title="Load"
    />
  </div>
);
