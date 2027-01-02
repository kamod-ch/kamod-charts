# ECharts-inspired development roadmap

Date: 2026-12-26. Baseline: local `feat/recharts` at `0869c4d`. The public `main` is older; do not re-implement improvements already in this branch. No publication or version bump is authorized by this plan.

## Delivery order and gates

| Track            | Scope                                                                                                                                                                                   | Acceptance gate                                                                                                                                                                                       |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0 stabilization | Revalidate streaming capacity/windows, final scheduled update, real consumer bundles, peer contract                                                                                     | Existing regressions pass; no duplicate implementation                                                                                                                                                |
| P1 runtime       | Framework-independent immutable controller, data/selection/viewport/legend actions, batched notifications and opt-in frame scheduler; Preact binding uses existing controlled props     | Atomic action tests, cleanup, data eviction, SSR and actual chart integration; no changes to existing chart API                                                                                       |
| P1 responsive    | Keep the last measurable width while hidden; coalesce observer updates and prevent stale callbacks                                                                                      | Hidden-to-visible and unmount tests, existing geometry/browser suite                                                                                                                                  |
| P1 data          | Serializable filter/sort/limit transformations, deterministic ordering and source-index tracking                                                                                        | Missing/non-finite, stable ordering, input immutability and validation tests                                                                                                                          |
| P1 spec          | Versioned JSON chart spec, runtime validation, Preact renderer for basic chart types; no executable callback in JSON                                                                    | Valid/invalid input tests, SSR, theme tokens and focused subpath build; schema and runtime contract agree                                                                                             |
| P2 performance   | Benchmark integrated scatter update and selection separately; compare with existing mark-only Canvas probe                                                                              | Two independent representative runs, same series count and visual workload. GO only when missed integrated target is mark-dominated and Canvas improves it >=25% twice (see existing Canvas decision) |
| P2 renderer      | Only after GO: experimental Canvas scatter using existing projected geometry, hit-testing and SVG axes; preserve keyboard, tooltip, size scales, explicit unsupported export/slot modes | SVG/Canvas parity, DPR, a11y, resize, export and performance suite. Line/Area only if their distinct workload warrants it                                                                             |
| P2 dashboard     | Generalize layout/projection for multiple panes and a synchronized chart group                                                                                                          | Separate design RFC; cross-chart state by X value, not row index; different domains and no event echo                                                                                                 |
| P3 adoption      | ECharts comparison (same data/pixel size/features), OpenUI adapter consuming validated spec, docs and release gates                                                                     | Real package consumer, local/live comparison, screen readers; no performance claims without results                                                                                                   |

## Already implemented in the baseline

`feat/recharts` contains the streaming fixes, true consumer bundle graph, controlled cartesian props, stable scatter identities and cached candidates, large-series sampling, ComposedChart with multiple Y axes, stacks, log scales, heatmaps, gauge, radar, radial bar, funnel, treemap, waterfall, candlestick, sankey, sunburst, box plot and calendar heatmap. It explicitly deferred a public Canvas renderer because mark-only measurements did not establish a real bottleneck. Linear scatter hit-testing remains intentional; replace it only if integrated traces justify the extra index.

## Architecture boundaries

- `runtime`: does not implement a second chart engine. The controller owns only controlled data, active row, series visibility and X viewport. Existing JSX and geometry are authoritative. Selection events include a series ID for observation; existing components only expose controlled row selection, not a controlled active series.
- `data`: pure transforms; no implicit conversion or mutation of user data. Maintain original row indices for drilldown/export. Do not use `eval` or execute configuration strings.
- `spec`: additive, versioned and intentionally smaller than ECharts Options. It renders existing components, never evaluates user-provided functions. Unsupported configuration is rejected rather than silently ignored. Keep raw dataset access and config validation separate.
- SVG is the default and must stay SSR-safe. A renderer choice cannot promise exact SVG export of raster marks unless that export contract has been implemented and tested.
- Stable public APIs, motion-free static entrypoints, and no React/compat dependencies. Add focused exports and build/type tests. No new runtime dependencies for this first delivery.

## Release sequence

1. Test the local baseline and land the independently useful runtime, responsive, data and spec changes.
2. Compare actual integrated scatter workloads; retain existing Canvas gate until the evidence meets it. Revisit multi-pane and renderer work behind opt-in flags.
3. Validate every addition against current typecheck, lint, format, tests, build, package exports and browser fixtures. Keep benchmarks informative and report environment limitations.
4. Review and version a release in a separate step, after the existing release-draft blockers and manual accessibility checks are addressed.

## First delivery: implementation and verification

- Implemented: optional `./runtime`, `./data`, `./spec` subpaths and root exports; responsive hidden-container fix; API documentation and package declaration fixture. Bounded controller appends copy arrays; for high-throughput/out-of-order streaming, continue using the existing time-series buffer. No new runtime dependency or renderer option.
- Private experiment: actual ScatterChart SVG versus Canvas marks, separate data-update and selection samples, two contexts; no measured result yet.
- Passed on the existing installed dependencies: core and docs TypeScript checks; Oxlint; Oxfmt; 803 Vitest tests (89 files); three Node benchmark/graph test files; core ESM/declaration build; browser fixture Vite build; PreactPress client and SSR build; dist subpath module/symbol checks; local consumer declaration fixture against the built workspace package.
- Restricted environment: Playwright Chromium cannot start (sandbox operation not permitted); the isolated consumer fixture's package/install subprocess was blocked. Repeat browser, fresh packed-consumer and manual screen-reader tests on a normal development workstation. Regenerated dist inventory is not a measured consumer bundle size or an approval to publish.
- Next: run the integrated experiment and capture browser traces before making a renderer decision; design multi-pane/group synchronization by X value; expand the JSON spec only against tested use cases; then add an OpenUI adapter, comparison documentation and release checks.

## Second delivery

[Phase 2: synchronized analytics and multi-pane charts](./echarts-roadmap-phase-2.md) records the new group controller, indexed selection, multi-pane chart, dataset aggregation/lineage and JSON pipeline, along with verified tests, measured Node lookup performance and the remaining browser, Dashboard Spec, Canvas and OpenUI gates.

## Third delivery

[Phase 3: declarative dashboards, time analytics and OpenUI bridge](./echarts-roadmap-phase-3.md) records the Dashboard Spec renderer, time-series pipeline, optional host bridge and release-blocking validation.

## Fourth delivery

[Phase 4: measured preparation reuse and renderer comparison](./echarts-roadmap-phase-4.md) records the local CPU result, new four-way benchmark and the remaining browser gates.
