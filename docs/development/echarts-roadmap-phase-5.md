# Phase 5: explicit dashboard cross-filtering

Baseline: `feat/recharts` at `749d95a` (Phase 4). No new dependencies. Dashboard Spec remains version 1; filters are optional.

## Delivered

| Capability               | Implementation                                                                                                                                                                                             |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Declarative filter graph | Up to 12 rules, one optional source panel each, explicit raw-field target mappings, no self-targets, bounded validation and JSON Schema                                                                    |
| External store           | Immutable revisioned snapshots; strict equality, sets and ranges; toggle/replace/clear; synchronous subscriptions; host-controlled initial state and events                                                |
| Data semantics           | Filters before the existing transform/bucket/aggregate/post-transform/rolling pipeline; AND across rules, OR within sets; complete original row lineage; per-call cache isolation and raw resource budgets |
| Interaction              | Explicit bar/pie/donut mark activation by pointer or keyboard; line/area/scatter inspection followed by an Apply button; no filter updates on hover, zoom or synchronized inspection                       |
| UX                       | Active filter summaries, individual/all clear, errors, existing chart empty states; external state available through DashboardRenderer and OpenUIChartHost                                                 |
| Adoption                 | PreactPress demonstration and documentation, package exports and declaration fixture, browser regression fixture                                                                                           |

Selection from aggregate marks uses all original raw scalar values (maximum 64 distinct values); invalid/missing fields reject the selection rather than silently narrowing it. This does not grant dataset access: model-generated filter definitions may only act on host-provided/approved datasets. The host must project authorized columns and rows. No query execution, network, persistence, Canvas contract or drag-and-drop layout was added.

## Verification and remaining gates

- 876 Vitest tests across 96 files (29 new phase-specific tests), plus four Node benchmark/evaluator test files.
- Core/docs TypeScript checks, formatting, lint, ESM/declarations build, browser fixture build, PreactPress client/SSR build, runtime package exports and local declaration fixture passed.
- The fresh packed consumer subprocess failed with `spawnSync /bin/sh EPERM`; the isolated consumer gate is not passed. The Chromium launch fails with sandbox host `Operation not permitted`; the actual-browser regression is written but unexecuted. Run `pnpm exec playwright test e2e/dashboard-filters.spec.ts` and the project's normal package export and browser suites on a browser-capable machine before release. Manual assistive-technology checks remain required.
- Updated published-dist size inventory; this is not a consumer bundle measurement. Renderer comparison and public Canvas API gates from Phase 4 remain unchanged.

## Next phase: dashboard authoring and host integration

1. Build deterministic, pure dashboard authoring operations around the existing spec: add/remove/reorder panels, edit mapped fields, add/remove groups and filters. Validate every operation; reject dangling references or report explicit remediation without automatically changing unrelated configuration.
2. Provide a PreactPress dashboard editor prototype with an accessible panel list and move controls, editable chart fields and filter mappings, a live preview, JSON import/export and undo/redo. No dependency on a specific proprietary dashboard interface.
3. Separate editor state, runtime controller state and immutable datasets. Limit spec size and history, preserve host authorization, surface path-specific errors, and test repeatable round-trips.
4. Integrate the existing OpenUI host with a constrained demo that takes validated JSON and host-approved datasets. Do not let generated documents execute code or make network requests; do not introduce an LLM runtime dependency.
5. Execute actual browser and keyboard/assistive-technology tests, the isolated packed consumer gate and the Phase 4 ECharts matrix. Use measured evidence before adding any renderer API.

Acceptance: deterministic spec round-trip, undo/redo, no broken filter/group references, preserved authorized data boundary, responsive keyboard-accessible editing, no regressions in existing dashboard render/interaction behavior.
