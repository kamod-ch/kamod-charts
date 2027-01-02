import { BarChart } from "@kamod-ch/charts";

const data = [{ category: "A", a: 5, b: -2, c: 3, d: -4 }];

export const StackFixture = () => (
  <div data-testid="stack-chart">
    <BarChart
      data={data}
      xKey="category"
      width={640}
      height={320}
      tooltip={{ mode: "axis" }}
      series={[
        { key: "a", id: "a", label: "A", stackId: "total" },
        { key: "b", id: "b", label: "B", stackId: "total" },
        { key: "c", id: "c", label: "C", stackId: "total" },
        { key: "d", id: "d", label: "D", stackId: "total" },
      ]}
    />
  </div>
);
