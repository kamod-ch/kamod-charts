import { BarChart, LineSeries } from "@kamod-ch/charts";

const rows = Array.from({ length: 12 }, (_, index) => ({
  label: `c${index}`,
  a: index % 2 === 0 ? 8 : -3,
  b: 2,
}));

export const ProjectionFixture = () => (
  <div data-testid="projection-fixture">
    <BarChart
      data={rows}
      xKey="label"
      series={[
        { key: "a", id: "a", label: "A" },
        { key: "b", id: "b", label: "B" },
      ]}
      width={960}
      height={320}
      yDomain={[-10, 12]}
      grouped
      showGrid
      tooltip
      title="Shared band projection"
      description="Grouped bars, the line, ticks, and the crosshair share one band midpoint."
      plotForeground={<LineSeries dataKey="a" xScale="band" yDomain={[-10, 12]} showPoints />}
    />
  </div>
);
