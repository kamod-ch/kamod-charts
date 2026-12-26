import { TreemapChart } from "@kamod-ch/charts/treemap";
import { WaterfallChart } from "@kamod-ch/charts/waterfall";
import { CandlestickChart } from "@kamod-ch/charts/candlestick";
import { SankeyChart } from "@kamod-ch/charts/sankey";
import { SunburstChart } from "@kamod-ch/charts/sunburst";
import { BoxPlotChart } from "@kamod-ch/charts/box-plot";
import { CalendarHeatmap } from "@kamod-ch/charts/calendar-heatmap";

const tree = [
  {
    id: "disk",
    label: "Disk",
    children: [
      { id: "logs", label: "Logs", value: 6 },
      { id: "cache", label: "Cache", value: 3 },
      { id: "tmp", label: "Temp", value: 1 },
    ],
  },
];

export const ExtendedChartsFixture = () => (
  <div data-testid="extended-charts">
    <TreemapChart nodes={tree} width={300} height={80} title="Storage" />
    <WaterfallChart
      steps={[
        { id: "start", label: "Start", kind: "start", value: 100 },
        { id: "up", label: "Gain", kind: "delta", value: 30 },
        { id: "down", label: "Loss", kind: "delta", value: -50 },
        { id: "mid", label: "Subtotal", kind: "subtotal" },
        { id: "again", label: "Rebound", kind: "delta", value: 20 },
        { id: "end", label: "End", kind: "end" },
      ]}
      width={420}
      height={160}
      title="Revenue bridge"
    />
    <CandlestickChart
      candles={[
        { time: 0, open: 10, high: 14, low: 9, close: 12 },
        { time: 86_400_000, open: 12, high: 15, low: 8, close: 11 },
      ]}
      width={280}
      height={140}
      title="Synthetic session"
    />
    <SankeyChart
      nodes={[
        { id: "A", label: "A" },
        { id: "B", label: "B" },
        { id: "C", label: "C" },
        { id: "D", label: "D" },
      ]}
      links={[
        { id: "ab", source: "A", target: "B", value: 6 },
        { id: "ac", source: "A", target: "C", value: 4 },
        { id: "bd", source: "B", target: "D", value: 6 },
        { id: "cd", source: "C", target: "D", value: 4 },
      ]}
      width={360}
      height={180}
      title="Flow"
    />
    <SunburstChart
      nodes={[
        {
          id: "root",
          label: "Root",
          children: [
            { id: "small", label: "Small", value: 1 },
            { id: "large", label: "Large", value: 3 },
          ],
        },
      ]}
      width={220}
      height={220}
      title="Storage sunburst"
    />
    <BoxPlotChart
      boxes={[{ id: "api", label: "API", source: "raw", values: [1, 2, 3, 4, 100] }]}
      width={240}
      height={140}
      title="Latency"
    />
    <CalendarHeatmap
      year={2024}
      timeZone="Europe/Vienna"
      events={[{ at: "2024-02-29T12:00:00Z", value: 4 }]}
      width={640}
      height={140}
      title="Activity"
    />
  </div>
);
