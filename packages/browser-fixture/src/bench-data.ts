export type BenchKind = "line" | "stacked-line" | "bar" | "scatter";

export interface BenchRow {
  t: number;
  a: number;
  b: number | null;
  c: number;
}

export {
  BENCH_INITIAL_SEED,
  BENCH_MARGIN,
  BENCH_PLOT,
  BENCH_RESIZE_WIDTH,
  benchBarRows,
  benchScenarioShape,
  benchYDomain,
  buildBenchSeries,
} from "../../../scripts/bench-series.mjs";
