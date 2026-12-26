import { useState } from "preact/hooks";
import { ScatterChart } from "@kamod-ch/charts";

const points = [
  { id: "a", x: 10, y: 20 },
  { id: "b", x: 50, y: 60 },
  { id: "c", x: 90, y: 30 },
];

export const ScatterHitFixture = () => {
  const [data, setData] = useState(points);

  return (
    <div data-testid="scatter-hit-fixture">
      <button
        type="button"
        data-testid="drop-active"
        onClick={() => setData((rows) => rows.filter((row) => row.id !== "b"))}
      >
        Drop B
      </button>
      <ScatterChart
        data={data}
        xKey="x"
        xScale="linear"
        xDomain={[0, 100]}
        yDomain={[0, 100]}
        pointIdKey="id"
        series={[{ key: "y", id: "y", label: "Y" }]}
        width={640}
        height={320}
        tooltip
        title="Scatter hit testing"
      />
    </div>
  );
};
