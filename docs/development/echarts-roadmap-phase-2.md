# Phase 2: synchronized analytics and multi-pane charts

Date: 2026-12-26. Baseline: local `feat/recharts` commit `7c80a62` (first ECharts-inspired delivery). This is an additive development proposal for the next minor release, not an approved version bump or publication.

## Implemented

| Work package         | Outcome                                                                                                                                           | Acceptance                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Group state          | `createChartGroup` exposes a canonical X selection, source ownership, shared domain, programmatic zoom/reset and subscription; no global registry | Unequal sampling, categories, time, stale clears, reentrant publications and stable domain references       |
| Indexed selection    | `createChartGroupXIndex` uses exact category keys or sorted continuous keys with deterministic ties                                               | Same in-domain results as existing linear lookup; nearest only inside sampled range, optional gap tolerance |
| Preact binding       | `useChartGroup`, `useChartGroupSnapshot`, `useChartGroupProps` use existing controlled chart props                                                | Different row indices, independent datasets, no feedback on peer selection, cleanup                         |
| Multi-pane           | `@kamod-ch/charts/multi-pane` renders native line/area/scatter panes with a shared responsive width, continuous X domain and separate Y axes      | SSR, equal plot geometry, one resize observer, hidden-container recovery, keyboard zoom/reset, unique IDs   |
| Viewport hardening   | Optional shared gesture extents; correct clamp preserves span at range boundaries                                                                 | Cases entirely outside bounds and single-point extents; existing viewport tests                             |
| Aggregation          | `aggregateChartDataset` supports multi-field group-by, count/count-valid, sum/mean/min/max; records original row lineage                          | Stable group order, missing values, empty groups, strict numeric semantics, safe fields, no input mutation  |
| Declarative pipeline | Chart Spec v1 optionally adds aggregate and resultTransforms (pre-transform → aggregate → post-transform → existing chart)                        | Runtime validation, JSON Schema, field-reference checks, accessible errors and rendered top-N result        |
| Adoption             | PreactPress guide with native live demo, data and spec recipes, package export/type fixtures                                                      | Docs, declaration and browser-fixture builds                                                                |

Existing chart and runtime APIs are retained. No new runtime dependencies. Group state can work with separate charts and heterogeneous row shapes; the multi-pane convenience component uses a common TypeScript row type. It composes multiple SVGs, not an all-in-one SVG export or shared tooltip.

## Measured group lookup

Run `pnpm build` followed by `pnpm bench:chart-group`.

Local Node v24.18.0 on Linux, Intel i7-13700H. Unsorted linear data, 500 in-domain targets, five rounds, median total milliseconds. Exact row-index parity verified on all queries. The index build is measured separately.

| Data rows | Build index (ms) | Existing linear lookup (ms) | Indexed lookup (ms) |
| --------: | ---------------: | --------------------------: | ------------------: |
|     1,000 |             0.44 |                        2.51 |                0.09 |
|    10,000 |             4.62 |                       22.67 |                0.13 |
|    50,000 |            26.58 |                      105.39 |                0.21 |

This is a Node lookup microbenchmark, not a UI latency measurement, an ECharts comparison, or a performance guarantee. Rebuilding an index after frequent immutable data replacements has a cost. Use the existing time-series buffer and evaluate incremental index maintenance only if integrated streaming traces identify it as a bottleneck.

## Next work packages, in order

1. **Browser integration gate (before release).** Run the multi-pane Playwright fixture at narrow/wide widths, dark/light theme, pointer, keyboard, touch and actual resize. Verify tooltip/selection parity, independent legend state, plot clipping, and manual screen-reader interaction. Re-run a packed consumer install plus bundle analysis. Fix failures before shipping.
2. **Dashboard spec RFC.** Design a separate versioned JSON dashboard document that composes existing chart specs, named datasets, layout/panes, group IDs, matching policy and semantic theme; reject missing references, cycles and unsupported fields. Resolve all specs against local datasets only. Add deterministic SSR, validation, empty-state and roundtrip tests; keep the existing ChartSpec v1 shape compatible.
3. **Time analytics.** Add explicitly typed time-bucket (UTC or declared timezone), rolling metrics with window/missing policy, and post-aggregation lineage propagation. Avoid implicit timezone parsing, numeric coercion or expression evaluation. Test irregular intervals, empty buckets, DST and final rolling window.
4. **Canvas decision and fair ECharts benchmark.** Run the existing private integrated scatter benchmark in two independent browser contexts on a normal workstation; verify equivalent marks and selection, profile projection, candidate index, Preact, style/layout and paint. Respect the documented GO gate: missed target dominated by SVG marks and ≥25% improvement twice. Benchmark Apache ECharts and Kamod on identical data, sizes, series counts, interactivity, device scale, warmups and bundle protocol; report actual numbers rather than promises. Only introduce a public renderer after accessibility, DPR, interaction and export contracts are tested.
5. **OpenUI adapter.** Inspect the current Kamod UI OpenUI package contract, then implement a small adapter accepting the validated Chart/Dashboard Spec, with allowed dataset IDs, resource limits and accessible error/empty states. Keep the adapter separate and avoid coupling core charts to Kamod UI. Verify a real generated dashboard and malicious/unsupported config tests.
6. **Minor release review.** Review public names, changeset/version, tree-shaking, generated distribution inventory, package smoke tests, docs navigation and release instructions. Explicit approval before publish or push.

## Validation record

- Core and docs TypeScript; Oxlint, Oxfmt; 818 Vitest tests in 91 files; three Node script test files.
- Core ESM/d.ts build; Vite browser fixture; PreactPress client/SSR build (existing large-chunk warning); package subpath/runtime-symbol checks and local consumer declaration fixture against the built package.
- Chromium launch remains blocked by the sandbox (operation not permitted). New Playwright test is included but unrun. The isolated package consumer subprocess is likewise blocked; no fresh install claim. No integrated Canvas results, no public Canvas API.
