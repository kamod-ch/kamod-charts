# Phase 4: measured preparation reuse and renderer comparison

Baseline: `feat/recharts` at `04b66fc` (Phase 3). No new runtime dependencies or public renderer APIs.

| Work package              | Delivered                                                                                                                                | Remaining gate                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Dashboard CPU preparation | Per-call reuse of identical pipelines on identical immutable source arrays; preserve logical limits and row lineage                      | Profile a real dashboard in Chromium                                                     |
| Dense scatter comparison  | Four-way local artifact fixture, fixed data/plot dimensions, controlled selection, repeated contexts, raw reports and evidence evaluator | Execute smoke and full matrix on browser-capable machine                                 |
| Renderer decision         | Diagnostic missed-target + ≥25% p95 improvement twice; optional separate CDP traces                                                      | Mark-dominated cost attribution, visual/DPR, pointer/keyboard, a11y and export contracts |
| Package safety            | No new production or dev dependency; ECharts artifact lives outside repo; existing Recharts and pointer experiments unchanged            | Fresh packed consumer test and separately measured feature bundles                       |

[Measured Node preparation results](../performance/dashboard-preparation-phase-4.md) are available. The controlled workload shows sufficient CPU benefit to keep the bounded per-call reuse. Core and docs typechecks, 847 Vitest tests (95 files), four Node benchmark/evaluator test files, Oxlint/Oxfmt, core ESM/declaration build, browser-fixture build and PreactPress client/SSR build passed. The new actual-browser tests are included but not executed here. No persistent cache, cross-request sharing or speculative scatter index was added.

See [renderer comparison instructions](../performance/renderer-comparison.md) for the reproducible smoke, baseline and optional profiling runs. Chromium remains blocked in the development sandbox. **No browser/ECharts numbers have been obtained and no public Canvas API is approved.**

## Next phase: cross-filtering

This work is useful independently of a Canvas decision:

1. Define an optional, serializable dashboard filter model with safe scalar equality/set/range operations and explicit dataset field mappings. Keep application authorization and resource limits host-owned.
2. Add an independent dashboard filter controller with immutable snapshots, source identity, clear/reset, controlled host callbacks and multi-filter composition. No global registry.
3. Connect selection in bar/pie and selected Cartesian points to explicit filter actions; keep hover/zoom grouping separate. Preserve original row lineage after filtering and aggregation, and avoid feedback loops.
4. Add accessible active-filter summaries and clear controls; test different datasets, same dataset with distinct panels, aggregation drilldown, empty results, keyboard interaction, SSR and dataset replacement.
5. Add a PreactPress interactive cross-filter dashboard and a browser test. Do not add remote queries or expression evaluation to Chart Spec.

Continue with Dashboard Builder and the actual OpenUI host integration after this interaction contract is stable. Execute the browser, consumer and manual accessibility release gates before publishing.
