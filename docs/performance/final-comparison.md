# Final comparison status

This note does not replace the task-11 baseline and does not add new Recharts timings.

Published comparison data remains `docs/performance/baseline/pre-optimization.md` and `docs/performance/baseline/pre-optimization.raw.json`.

- Date of that run: 2026-12-16 session that recorded commit `13311f938364390b4fdfef08b9bfe92a04b75696` with a dirty worktree.
- Versions in that file: Kamod Charts 0.2.0, Recharts 3.11.3, React 19.2.0, React DOM 19.2.0.
- Samples: 30 after 1 warmup. Command: `pnpm bench:comparison`.
- Scenarios in that file: line, bar, and scatter as described there. Mixed series, live updates, and a dashboard were not part of that published table.

A new 30-sample run against the charts added after that baseline was not completed for this note. Those scenarios stay open. Do not cite a winner, a speedup, or a Recharts number that is not in the raw JSON.

Canvas is not part of the comparison. `docs/performance/canvas-decision.md` is OFFEN, and there is no public canvas entry.

## Size budgets to revisit after the next run

`pnpm size:report` writes `docs/bundle-size.md`. Treat the committed figure as the last reviewed budget and the dirty file as a local report. Do not turn a single local timing into a CI failure. Keep the existing deterministic tests for CSV row counts versus reduced geometry, scatter identity, and hover derivation.

Commands:

```sh
pnpm bench:comparison
pnpm consumer:report
pnpm size:report
```
