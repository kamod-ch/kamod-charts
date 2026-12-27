# Dashboard preparation reuse — Phase 4

Node v24.18.0 on Linux, Intel Core i7-13700H. Four panels, each with the same row values and filter → UTC bucket → aggregate → sort → rolling mean pipeline. Compare four distinct source-array identities (no reuse) with one shared source identity (reuse). Source arrays are allocated before timing; immutable rows and lineage are verified for deep equality against the separate-array result. The new cache is scoped to a single preparation call; all logical per-panel budgets still count independently. No browser, chart geometry, or rendering is measured.

Two separate Node process runs, each with 9 timed samples per condition at each size, warmed both paths and alternated order. The table reports milliseconds for the entire four-panel preparation; p95 is the maximum at this small sample count and is informative only.

| Run | Rows/panel | Separate median | Shared median | Separate p95 | Shared p95 | Median ratio |
| --- | ---------: | --------------: | ------------: | -----------: | ---------: | -----------: |
| 1   |      2,000 |            5.22 |          0.92 |         8.25 |       1.96 |        5.70× |
| 1   |     10,000 |           21.02 |          4.46 |        26.38 |       8.20 |        4.72× |
| 1   |     20,000 |           35.27 |          8.57 |        54.13 |      13.01 |        4.11× |
| 2   |      2,000 |            4.89 |          1.34 |         8.68 |       3.92 |        3.66× |
| 2   |     10,000 |           22.10 |          3.98 |        25.96 |       5.66 |        5.56× |
| 2   |     20,000 |           34.61 |          7.36 |        57.50 |      11.68 |        4.71× |

See [raw samples](./dashboard-preparation-phase-4.raw.json). Reproduce with:

```bash
pnpm --filter @kamod-ch/charts build
pnpm bench:dashboard-preparation
```

Reuse requires the same source array and identically serialized declarative pipeline options. Presentation differences do not prevent reuse. Different arrays or transform configurations are prepared independently. Do not mutate shared readonly results; new calls always prepare fresh results. The measurements are a scoped CPU comparison of cache hits and misses, not an end-to-end speedup against ECharts or an assertion about every dashboard.
