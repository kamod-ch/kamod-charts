import { useState } from "preact/hooks";
import { LineChart } from "@kamod-ch/charts/line-chart";

const rows = [
  { x: 0, revenue: 10, cost: 4 },
  { x: 1, revenue: 20, cost: 8 },
  { x: 2, revenue: 12, cost: 6 },
];

export const ControlledFixture = () => {
  const [hiddenSeriesIds, setHiddenSeriesIds] = useState<readonly string[]>([]);
  const [proposals, setProposals] = useState(0);
  const [activeIndex, setActiveIndex] = useState<number | null>(0);
  const [activeProposals, setActiveProposals] = useState(0);

  return (
    <div data-testid="controlled-fixture">
      <p data-testid="hidden-proposals">{proposals}</p>
      <p data-testid="active-proposals">{activeProposals}</p>
      <p data-testid="active-index">{activeIndex == null ? "none" : String(activeIndex)}</p>
      <button
        type="button"
        data-testid="apply-hide"
        onClick={() => setHiddenSeriesIds(["revenue"])}
      >
        Hide revenue
      </button>
      <button type="button" data-testid="external-index" onClick={() => setActiveIndex(2)}>
        External index
      </button>
      <LineChart
        data={rows}
        xKey="x"
        xScale="linear"
        series={[
          { key: "revenue", id: "revenue", label: "Revenue" },
          { key: "cost", id: "cost", label: "Cost" },
        ]}
        width={640}
        height={280}
        showLegend
        tooltip
        hiddenSeriesIds={hiddenSeriesIds}
        onHiddenSeriesChange={() => setProposals((current) => current + 1)}
        activeIndex={activeIndex}
        onActiveChange={(selection) => {
          setActiveProposals((current) => current + 1);
          setActiveIndex(selection.activeIndex);
        }}
      />
    </div>
  );
};
