# Large series geometry

Measured on 2026-12-16 with `pnpm exec vitest run tests/large-series.test.tsx` in `packages/core` (jsdom, Node 24). The series is deterministic: 100000 rows, one spike at 50, one valley at -40, a two-point gap, and a 100-point gap.

| Quantity                      | Value          |
| ----------------------------- | -------------- |
| Raw rows                      | 100000         |
| Visible rows                  | 100000         |
| Geometry points               | 1102           |
| Render                        | 184.7 ms       |
| Heap delta during that render | 54961776 bytes |

The heap delta is the allocation of the render, including the source array already held by the test. It is not a retained-size limit. Geometry uses min/max buckets from the 576 px plot (two points per pixel). The tooltip for the first row still shows the original value, and the path maximum stays 50.

A plot width of 0 draws no geometry and leaves the raw count unchanged. A window of 41 points returns every one of them. Stacked series with different nulls are not reduced.
