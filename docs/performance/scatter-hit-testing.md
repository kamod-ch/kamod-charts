# Scatter hit testing

Pointer and keyboard selection share one candidate list. The list is built when data, scales, plot size, or visibility change. A pointer move does not build it again. Moves in the same frame keep the latest sample and run one search.

The search compares edge distance, then center distance, then visual z-order. Hidden categories and invalid sizes stay out of the list. Overlapping points and exact ties use that same order.

## Measurement

jsdom, Vitest, seed 15, chart 640×320, linear scales, domain `[0, 100]`, one series, `pointIdKey`, a hidden category, and varying radii. 9,413 visible candidates from 10,002 rows. 1,000 queries. A uniform grid of 32 px cells was checked against the same hits and was not adopted.

This is not the task 11 Chromium update median.

| Step           |      p50 |      p95 |    Once |
| -------------- | -------: | -------: | ------: |
| Candidate list |          |          | 46.0 ms |
| Linear search  | 0.170 ms | 0.238 ms |         |
| Grid build     |          |          |  1.6 ms |
| Grid search    | 0.015 ms | 0.030 ms |         |

The grid search is faster. At this size the linear search is still a small part of the visible update, so the chart keeps the linear search and does not add a spatial index. The grid is only the comparison in `packages/core/tests/scatter-hit-testing.test.tsx`.

Visible update, measured separately on 1,000 points and 40 pointer moves, from the event until the active circle or tooltip is in the document: p50 2.579 ms, p95 3.211 ms. That includes the Preact render. The search time above does not.

A pure pointer move after mount does not call `buildScatterInteractionCandidates`. A viewport change calls it once. With `pointIdKey`, removing the active row clears the selection even when another row slides into the same index.
