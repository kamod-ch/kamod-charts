# Phase 3: declarative dashboards, time analytics and OpenUI bridge

Base: `feat/recharts`, commit `b2692e7` (Phase 2). Additive delivery; no new runtime dependency and no public Canvas renderer.

| Work package   | Implementation                                                                                        | Acceptance                                                                                                               |
| -------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Time analytics | Strict timestamp parsing, fixed UTC buckets, rolling sum/mean/count-valid                             | Source row indices, irregular sampling, causal windows, invalid data and numerical regression tests                      |
| Chart Spec     | Extended v1 pipeline and pure `prepareChartSpecData`                                                  | Validated config, aggregation lineage after sorting/limit, native SVG rendering                                          |
| Dashboard Spec | `./dashboard`, v1 JSON Schema/parser, host datasets, resource limits, responsive layout, chart groups | Named local datasets, duplicate/unknown reference rejection, SSR, synchronized keyboard zoom/reset, accessibility errors |
| OpenUI         | `./openui`, `parseOpenUIChartDocument`, `OpenUIChartHost`, optional host example                      | Explicit allowlist, document and resource budgets, invalid config checks, no runtime dependency on OpenUI                |
| Adoption       | PreactPress guides, live simulated monitoring example, package exports/type fixtures and browser test | Core/docs/fixture builds, unit and regression tests                                                                      |

## Design constraints

- Specs remain deliberately smaller than ECharts Options. JSX remains primary, SVG default; no remote loaders, executable expressions or embedded dataset rows. Extensions are optional and use existing chart primitives.
- Time buckets have fixed UTC duration; they are not local calendar/DST buckets. Empty buckets are not synthesized. Rolling follows ordered final rows; one rolling metric per spec. Floating-point results are approximate.
- Dashboard owns responsive width and group zoom. Each panel owns its Y axis and SVG. For exact pixel alignment of stacked plots use MultiPaneChart. No global registry, shared overlay, editing canvas or unified SVG export.
- Host applications must project allowed dataset columns and ensure authorization. The model cannot change the dataset registry, allowlist or resource limits. The ChartDashboard host example uses the locally installed Kamod UI OpenUI extension API; nested registration in Stack/Grid is not provided. OpenUI parser/rendering integration remains a separate host verification task.

## Verification

- Core and docs TypeScript; Oxlint and Oxfmt; 843 Vitest tests across 93 files (25 new tests), including dashboard SSR and keyboard zoom, local dataset allowlisting and temporal pipeline.
- Three Node benchmark/graph test files; core ESM and declaration output; browser fixture Vite; PreactPress client/SSR builds (existing large chunk warning).
- Package root and subpath runtime symbols; local consumer declaration fixture against built workspace package. The example is type-checked against locally installed OpenUI dependencies with third-party declaration checking skipped. No fresh isolated package installation or live OpenUI parser integration claim.
- Chromium cannot launch in this sandbox (operation not permitted); `e2e/dashboard.spec.ts` is included but unrun. Isolated packed consumer subprocess is also blocked. Dist size inventory is not a real integrated benchmark.

## Next work packages

1. **Release-blocking validation.** Run browser tests including `pnpm exec playwright test e2e/dashboard.spec.ts e2e/multi-pane.spec.ts`, touch/pointer and screen-reader checks, fresh packed consumer install and bundle graph. Run actual OpenUI parser/rendering in a Kamod UI host with generated valid and invalid JSON documents and verify per-user scopes.
2. **Measured renderer comparison.** Run existing integrated SVG/Canvas scatter benchmark in two independent contexts on a normal workstation. Apply the existing GO threshold (SVG marks dominate a missed target and ≥25% improvement twice). Compare with ECharts under equal data count, interactions, size and device scale; publish trace-backed numbers and retain SVG default. Public Canvas remains blocked until accessibility/export/DPR/interaction parity is established.
3. **Dashboard v1 usability.** Based on real host use, consider shared filter events and typed cross-filter criteria, explicit empty/loading states, dashboard snapshot/export with bounded render costs, and accessible layout editing. Keep model-supplied configuration deterministic. Do not add network, persistence or executable callbacks to the spec.
4. **Time analytics v2 proposal.** Calendar-aligned intervals with explicit timezone and DST semantics, opt-in gap filling, multiple rolling metrics, and incremental streaming analytics only after profiling. Preserve lineage and explicit missing-value semantics.
5. **OpenUI integration pull request.** Add a Kamod UI host integration with dependency/version/compat setup, parser tests, generated examples and a documented extension for nested charts if needed. Release separately after review; no publish or push implied by this patch.
