/** Node microbenchmark, not browser or renderer performance. Core must be built first. */
import { cpus, platform } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { prepareDashboardData } from "../packages/core/dist/dashboard/index.js";
import { median, p95 } from "./bench-measurement.mjs";

const rounds = 9;
const results = [];
for (const size of [2_000, 10_000, 20_000]) {
  const rows = Array.from({ length: size }, (_, i) => ({ t: i * 1_000, v: i % 97 }));
  const chart = {
    version: 1,
    type: "line",
    title: "Analytics",
    dataset: "source0",
    x: { field: "bucket", scale: "time" },
    series: [{ id: "trend", field: "trend" }],
    transforms: [{ type: "filter", field: "v", operator: "gt", value: 0 }],
    timeBucket: { field: "t", as: "bucket", intervalMs: 5_000 },
    aggregate: { groupBy: ["bucket"], metrics: [{ op: "mean", field: "v", as: "mean" }] },
    resultTransforms: [{ type: "sort", field: "bucket", direction: "asc" }],
    rolling: { field: "mean", as: "trend", op: "mean", window: { type: "rows", size: 3 } },
  };
  const spec = {
    version: 1,
    title: "Four views",
    panels: Array.from({ length: 4 }, (_, i) => ({
      id: `panel${i}`,
      chart: { ...chart, dataset: `source${i}` },
    })),
  };
  const shared = Object.fromEntries(spec.panels.map(({ chart }) => [chart.dataset, rows]));
  const separate = Object.fromEntries(spec.panels.map(({ chart }) => [chart.dataset, [...rows]]));
  const timings = { shared: [], separate: [] };
  const process = (datasets) => {
    const start = performance.now();
    const result = prepareDashboardData(spec, datasets);
    const ms = performance.now() - start;
    if (!result.ok) throw new Error(result.message);
    return { ms, result };
  };
  const reference = process(separate).result;
  // Warm both paths and alternate measurement order. Allocation of source arrays is outside timing.
  process(shared);
  for (let i = 0; i < rounds; i++) {
    for (const name of i % 2 === 0 ? ["shared", "separate"] : ["separate", "shared"]) {
      const { ms, result } = process(name === "shared" ? shared : separate);
      if (!isDeepStrictEqual(result, reference))
        throw new Error("Preparation/lineage parity failed");
      timings[name].push(ms);
    }
  }
  const sharedMedian = median(timings.shared);
  const separateMedian = median(timings.separate);
  results.push({
    rowsPerPanel: size,
    panels: 4,
    samples: rounds,
    parity: true,
    sharedMedianMs: sharedMedian,
    separateMedianMs: separateMedian,
    sharedP95Ms: p95(timings.shared),
    separateP95Ms: p95(timings.separate),
    speedup: separateMedian / sharedMedian,
    samplesMs: timings,
  });
}
console.log(
  JSON.stringify(
    {
      protocol:
        "Four identical validated data pipelines with same row values; shared array identity vs four separate arrays; per-call preparation only; no DOM or rendering",
      node: process.version,
      platform: platform(),
      cpu: cpus()[0]?.model,
      results,
    },
    null,
    2,
  ),
);
