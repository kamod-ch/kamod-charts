/** Node microbenchmark: row lookup only, not a browser or renderer benchmark.
 * Build the core package first. Run on a stable workstation for comparisons.
 */
import { performance } from "node:perf_hooks";
import { cpus, platform } from "node:os";
import { createChartGroupXIndex } from "../packages/core/dist/runtime/index.js";
import { findNearestDatumIndexByX } from "../packages/core/dist/index.js";
import { median } from "./bench-measurement.mjs";

const sampleCount = 500;
const rounds = 5;
const sizes = [1_000, 10_000, 50_000];
const makeRows = (size) => {
  const rows = Array.from({ length: size }, (_, i) => ({ x: i * 2 }));
  // Reproducible shuffle; both paths use the same unsorted rows.
  let seed = 2026;
  for (let i = size - 1; i > 0; i -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  return rows;
};
const timed = (fn) => {
  const started = performance.now();
  const result = fn();
  return { ms: performance.now() - started, result };
};

const results = [];
for (const size of sizes) {
  const rows = makeRows(size);
  const targets = Array.from({ length: sampleCount }, (_, i) => (i * 137) % (2 * size - 1));
  const legacy = () =>
    targets.map((x) => findNearestDatumIndexByX(rows, "x", x, { xScale: "linear" }));
  const lookup = (index) => targets.map((x) => index.find(x));
  const expected = legacy();
  const warmIndex = createChartGroupXIndex(rows, "x", "linear");
  if (lookup(warmIndex).some((index, i) => index !== expected[i]))
    throw new Error("Lookup parity failed");
  const buildTimes = [];
  const legacyTimes = [];
  const indexTimes = [];
  for (let pass = 0; pass < rounds; pass += 1) {
    const built = timed(() => createChartGroupXIndex(rows, "x", "linear"));
    buildTimes.push(built.ms);
    // Alternate the order to reduce systematic warm-cache bias.
    const paths = pass % 2 === 0 ? ["legacy", "indexed"] : ["indexed", "legacy"];
    for (const path of paths) {
      const result = timed(path === "legacy" ? legacy : () => lookup(built.result));
      if (result.result.some((index, i) => index !== expected[i]))
        throw new Error("Lookup parity failed");
      (path === "legacy" ? legacyTimes : indexTimes).push(result.ms);
    }
  }
  results.push({
    rows: size,
    queries: sampleCount,
    buildMedianMs: median(buildTimes),
    legacyLookupMedianMs: median(legacyTimes),
    indexedLookupMedianMs: median(indexTimes),
    parity: true,
  });
}
console.log(
  JSON.stringify(
    {
      description:
        "Node only: 500 in-domain lookups, median of 5 rounds, index construction separately; no browser or rendering",
      node: process.version,
      platform: platform(),
      cpu: cpus()[0]?.model,
      results,
    },
    null,
    2,
  ),
);
