import { useState } from "preact/hooks";
import { LineChart } from "@kamod-ch/charts";

const rows = [
  { month: "Jan", revenue: 10, cost: 4 },
  { month: "Feb", revenue: 30, cost: 8 },
  { month: "Mar", revenue: 20, cost: 6 },
];

export const A11yFixture = () => {
  const [active, setActive] = useState<number | null>(null);
  return (
    <div>
      <LineChart
        id="a11y-line"
        data={rows}
        xKey="month"
        xScale="point"
        series={[
          { key: "revenue", id: "revenue", label: "Revenue" },
          { key: "cost", id: "cost", label: "Cost" },
        ]}
        height={220}
        width={480}
        legend={{}}
        showLegend
        tooltip
        title="Monthly series"
        description="Revenue and cost for three months."
        onActiveChange={(selection) => setActive(selection.activeIndex)}
      />
      <p data-testid="a11y-active">{active ?? ""}</p>
      <table data-testid="a11y-table">
        <caption>Monthly series values</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.month}>
              <th>{row.month}</th>
              <td>{row.revenue}</td>
              <td>{row.cost}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button">Next section</button>
    </div>
  );
};
