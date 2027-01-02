import { useState } from "preact/hooks";
import { ScatterChart } from "@kamod-ch/charts";

const base = [
  { id: "a", x: 1, y: 2 },
  { id: "b", x: 2, y: 5 },
  { id: "c", x: 4, y: 3 },
  { id: "d", x: 5, y: 8 },
];

export const ScatterIdentityFixture = ({ stable }: { stable: boolean }) => {
  const [shift, setShift] = useState(0);
  const data = base.map((row) => ({ ...row, y: row.y + shift }));

  return (
    <div data-testid="scatter-identity-fixture">
      <button type="button" data-testid="shift-y" onClick={() => setShift((value) => value + 1)}>
        Shift Y
      </button>
      <ScatterChart
        data={data}
        xKey="x"
        yDomain={[0, 20]}
        series={[{ key: "y", id: "y", label: "Y" }]}
        width={640}
        height={320}
        tooltip
        title="Scatter point identity"
        {...(stable ? { pointIdKey: "id" as const } : {})}
      />
    </div>
  );
};
