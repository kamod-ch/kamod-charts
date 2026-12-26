# Release draft for a future 1.0

This document is a draft. It is not a release, not a version bump, and not approval to publish. The package version remains `0.2.0`.

## Recommendation

**Eingeschränkt.** The local implementation covers the planned chart entries and the export rules, with these blockers:

1. Auftrag 30 stays blocked. `docs/performance/canvas-decision.md` is OFFEN because the private probe did not measure the integrated scatter path and did not show a repeated 25% gain at 10,000 points.
2. NVDA/Firefox and VoiceOver/Safari were not run. See `packages/docs/foundations/accessibility-audit.mdx`.
3. The task-11 comparison was not repeated for mixed, live, and dashboard scenarios. See `docs/performance/final-comparison.md`.
4. `docs/bundle-size.md` is a generated local report and must stay uncommitted until a release owner accepts the new size.

Smallest next step: repeat `pnpm bench:comparison` on a clean tree, then decide canvas only from an integrated scatter trace.

## Public entries

| Entry                                                                                                        | Stability in this draft                                         |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `@kamod-ch/charts`                                                                                           | 0.2.x, includes the high-level charts                           |
| `@kamod-ch/charts/line` `/area` `/bar` `/scatter` `/pie` `/donut` `/composed`                                | 0.2.x                                                           |
| `@kamod-ch/charts/funnel` `/heatmap` `/radar` `/radial-bar` `/gauge`                                         | 0.2.x additions                                                 |
| `@kamod-ch/charts/treemap` `/waterfall` `/candlestick` `/sankey` `/sunburst` `/box-plot` `/calendar-heatmap` | new 0.2.x subpaths, not yet tagged                              |
| `@kamod-ch/charts/export` and `@kamod-ch/charts/export/png`                                                  | separate entries; PNG is not loaded by the static export import |
| `@kamod-ch/charts/motion`                                                                                    | optional peer `@kamod-ch/motion` `^0.2.0`                       |
| `@kamod-ch/charts/theme.css`                                                                                 | required stylesheet                                             |

Peers: `preact` `^11.0.1`. Optional `motion` `^14.4.0`.

## Migration from 0.2.x

See `packages/docs/getting-started/migration.mdx`. There is no drop-in Recharts compatibility. Shipping the new subpaths is additive. Do not claim a breaking removal in this draft because no public symbol was deleted in this working tree review.

## Risks and rollback

- Large-series downsampling can omit later segments when the budget is exceeded. CSV still exports source rows.
- Stacked `stackId` areas are not a filled stack on every composed path.
- Log axes reject zero and negative domains.
- If a release build pulls sankey into the line entry, stop and split the entry again. The line source must not import sankey.

Rollback is the previous git revision of `packages/core`. Do not publish from a dirty bundle-size report.

## Checks still required before any tag

`pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build`, `pnpm test:exports`, `pnpm test:browser`, `pnpm docs:build`, `pnpm test:docs`, `pnpm smoke:consumer`, `pnpm size:report`. No commit, tag, push, or publish is part of this draft.
