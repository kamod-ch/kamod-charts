import { useState } from "preact/hooks";
import { LineChart } from "@kamod-ch/charts/line-chart";

const points = [
  { x: 0, y: 1 },
  { x: 1, y: 2 },
  { x: 2, y: 3 },
];

export const GeometryFixture = () => {
  const [width, setWidth] = useState(640);

  return (
    <div data-testid="geometry-fixture">
      <div class="fixture-controls">
        <button type="button" data-testid="geometry-640" onClick={() => setWidth(640)}>
          640
        </button>
        <button type="button" data-testid="geometry-320" onClick={() => setWidth(320)}>
          320
        </button>
        <button type="button" data-testid="geometry-960" onClick={() => setWidth(960)}>
          960
        </button>
      </div>
      <div data-testid="geometry-frame" style={{ width: `${width}px` }}>
        <LineChart
          data={points}
          xKey="x"
          xScale="linear"
          series={[{ key: "y", id: "y", label: "Y" }]}
          responsive
          initialWidth={640}
          height={240}
          tooltip
          title="Geometry resize"
          description="Three points at 0, 1 and 2."
        />
      </div>
    </div>
  );
};
