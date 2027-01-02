import { useState } from "preact/hooks";
import { MultiPaneChart, type MultiPaneChartPane } from "@kamod-ch/charts";

type Row = { x: number; y: number };
const panes: readonly MultiPaneChartPane<Row>[] = [
  {
    id: "fine",
    type: "line",
    props: {
      title: "Fine samples",
      data: Array.from({ length: 11 }, (_, i) => ({ x: i, y: i * 2 })),
      xKey: "x",
      series: [{ key: "y", label: "Fine" }],
      height: 190,
      tooltip: true,
      animate: false,
    },
  },
  {
    id: "coarse",
    type: "scatter",
    props: {
      title: "Coarse samples",
      data: [2, 5, 8, 12].map((x) => ({ x, y: x * 3 })),
      xKey: "x",
      series: [{ key: "y", label: "Coarse" }],
      height: 190,
      tooltip: true,
      animate: false,
    },
  },
];
export const MultiPaneFixture = () => {
  const [width, setWidth] = useState(720);
  return (
    <div style={{ width: `${width}px`, maxWidth: "100%" }}>
      <button onClick={() => setWidth(480)}>Resize panels</button>
      <MultiPaneChart
        title="Two synchronized metrics"
        xScale="linear"
        panes={panes}
        initialWidth={720}
        margin={{ left: 64 }}
      />
    </div>
  );
};
