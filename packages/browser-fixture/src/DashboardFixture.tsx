import { useState } from "preact/hooks";
import { DashboardRenderer, type DashboardSpec } from "@kamod-ch/charts";

const chart = {
  version: 1,
  type: "line",
  title: "Fine samples",
  dataset: "fine",
  x: { field: "x", scale: "linear" },
  series: [{ id: "y", field: "y" }],
  layout: { height: 220 },
  interaction: { tooltip: true },
} as const;
const spec = {
  version: 1,
  title: "Synchronized dashboard",
  layout: { columns: 2, minColumnWidth: 300, gap: 16 },
  groups: [{ id: "samples", xScale: "linear", zoom: true }],
  panels: [
    { id: "fine", group: "samples", chart },
    {
      id: "coarse",
      group: "samples",
      chart: { ...chart, title: "Coarse samples", type: "area", dataset: "coarse" },
    },
  ],
} satisfies DashboardSpec;
const datasets = {
  fine: Array.from({ length: 11 }, (_, x) => ({ x, y: x * 2 })),
  coarse: [2, 5, 8, 12].map((x) => ({ x, y: x * 3 })),
};

export const DashboardFixture = () => {
  const [width, setWidth] = useState(720);
  return (
    <div style={{ width: `${width}px`, maxWidth: "100%" }}>
      <button onClick={() => setWidth(480)}>Resize dashboard</button>
      <DashboardRenderer spec={spec} datasets={datasets} />
    </div>
  );
};
