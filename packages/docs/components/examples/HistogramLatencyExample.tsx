import { useMemo } from "preact/hooks";
import type { JSX } from "preact";
import { BarChart, computeHistogramBins, histogramBinsToBarData } from "@kamod-ch/charts";

/** Synthetic API latency sample (milliseconds). */
const LATENCY_MS = [
  12,
  18,
  22,
  24,
  25,
  26,
  27,
  28,
  29,
  30,
  31,
  32,
  33,
  34,
  35,
  36,
  38,
  40,
  42,
  44,
  48,
  52,
  58,
  64,
  72,
  85,
  95,
  110,
  130,
  180,
  220,
  310,
  420,
  18,
  26,
  33,
  41,
  null,
  Number.NaN,
  29,
  31,
  150,
  240,
];

type HistogramBar = {
  bin: string;
  count: number;
  left: number;
  right: number;
  label: string;
};

export function HistogramLatencyExample({ compact = false }: { compact?: boolean }): JSX.Element {
  const histogram = useMemo(() => computeHistogramBins(LATENCY_MS, { binCount: 8 }), []);
  const barData = useMemo<HistogramBar[]>(
    () =>
      histogramBinsToBarData(histogram).map((row) => ({
        ...row,
        label: compact ? String(row.left) : row.bin,
      })),
    [compact, histogram],
  );

  return (
    <div
      class={compact ? "min-w-0 space-y-2" : "min-w-0 space-y-3"}
      data-kamod-histogram-recipe=""
      data-compact={compact ? "true" : undefined}
    >
      {compact ? null : (
        <p class="text-sm text-muted-foreground">
          Count-based histogram (not density). Tooltip shows the interval label and request count.
        </p>
      )}
      <BarChart
        data={barData}
        xKey="label"
        series={[{ key: "count", id: "count", label: "Requests" }]}
        height={compact ? 216 : 300}
        initialWidth={compact ? 320 : 640}
        responsive
        margin={
          compact
            ? { top: 12, right: 16, bottom: 50, left: 32 }
            : { top: 16, right: 20, bottom: 76, left: 44 }
        }
        showGrid
        tooltip={{
          render: (context) => {
            const row = barData[context.index];
            return (
              <div>
                {row?.bin ?? context.xLabel}: {row?.count ?? 0} requests
              </div>
            );
          },
        }}
        tickCollision="rotate"
        tickRotation={-40}
        title="API latency distribution"
        description="Synthetic response times in milliseconds"
      />
      <p class="text-xs text-muted-foreground">
        {compact
          ? `${histogram.assignedCount} samples · ${histogram.skippedCount} skipped · latency in ms`
          : `Assigned ${histogram.assignedCount} samples · skipped ${histogram.skippedCount} invalid values`}
      </p>
    </div>
  );
}
