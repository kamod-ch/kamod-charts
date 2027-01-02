import { useMemo } from "preact/hooks";
import { LineChart } from "@kamod-ch/charts/line-chart";
import { useSynchronizedCartesianSelection } from "@kamod-ch/charts";

const hourly = Array.from({ length: 12 }, (_, hour) => ({
  t: Date.UTC(2024, 5, 1, hour),
  views: 40 + hour * 3,
}));

const clicks = [
  { t: Date.UTC(2024, 5, 1, 0, 30), clicks: 2 },
  { t: Date.UTC(2024, 5, 1, 2, 15), clicks: 5 },
  { t: Date.UTC(2024, 5, 1, 5, 45), clicks: 8 },
  { t: Date.UTC(2024, 5, 1, 9, 10), clicks: 3 },
];

export const SyncFixture = () => {
  const { xValue, setXValue, createChartHandlers } = useSynchronizedCartesianSelection({
    maxDeltaMs: 90 * 60 * 1000,
  });
  const trafficHandlers = useMemo(
    () => createChartHandlers({ data: hourly, xKey: "t", xScale: "time" }),
    [createChartHandlers, hourly],
  );
  const clickHandlers = useMemo(
    () => createChartHandlers({ data: clicks, xKey: "t", xScale: "time" }),
    [clicks, createChartHandlers],
  );

  return (
    <div data-testid="sync-fixture">
      <p data-testid="sync-x-value">{String(xValue ?? "")}</p>
      <p data-testid="sync-traffic-index">{String(trafficHandlers.activeIndex ?? "")}</p>
      <p data-testid="sync-clicks-index">{String(clickHandlers.activeIndex ?? "")}</p>
      <div class="fixture-controls">
        <button type="button" data-testid="sync-external" onClick={() => setXValue(hourly[2]!.t)}>
          External
        </button>
        <button
          type="button"
          data-testid="sync-user"
          onClick={() =>
            trafficHandlers.onActiveChange({
              activeIndex: 5,
              activeSeriesId: "views",
              source: "pointer",
            })
          }
        >
          User
        </button>
        <button
          type="button"
          data-testid="sync-miss"
          onClick={() => setXValue(Date.UTC(2020, 0, 1))}
        >
          Miss
        </button>
        <button
          type="button"
          data-testid="sync-leave"
          onClick={() =>
            trafficHandlers.onActiveChange({
              activeIndex: null,
              activeSeriesId: null,
              source: "keyboard",
            })
          }
        >
          Leave
        </button>
      </div>
      <LineChart
        data={hourly}
        xKey="t"
        xScale="time"
        height={200}
        width={480}
        tooltip
        title="Hourly traffic"
        series={[{ key: "views", label: "Views", color: "var(--chart-1)" }]}
        activeIndex={trafficHandlers.activeIndex}
        onActiveChange={trafficHandlers.onActiveChange}
      />
      <LineChart
        data={clicks}
        xKey="t"
        xScale="time"
        height={200}
        width={480}
        tooltip
        title="Application clicks"
        series={[{ key: "clicks", label: "Clicks", color: "var(--chart-2)" }]}
        activeIndex={clickHandlers.activeIndex}
        onActiveChange={clickHandlers.onActiveChange}
      />
    </div>
  );
};
