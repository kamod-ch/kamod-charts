# Canvas decision

Date: 2026-12-16. Browser: Playwright Chromium. Machine: local Linux workstation. The probe is private (`/?page=canvas-probe`) and is not a public API.

## Rule, fixed before the runs

Targets, marked as goals rather than current guarantees:

- p95 under 50 ms until a selection is visible
- under 100 ms for a 10 000 point data update

GO only if SVG marks dominate a missed target and a canvas drawing of the same points improves that missed number by at least 25 percent in two independent runs. Otherwise there is no public canvas entry.

## What was measured

The probe appends circles to an off-screen SVG, or fills the same count of arcs on a canvas, then waits for two animation frames. It does not include scale projection, the hit-test index, Preact updates, layout, or pointer handling. Those phases stay in the existing SVG scatter path.

| Run | 2 000 SVG | 2 000 canvas | 10 000 SVG | 10 000 canvas | 50 000 SVG | 50 000 canvas |
| --- | --------: | -----------: | ---------: | ------------: | ---------: | ------------: |
| 1   |   31.0 ms |      32.9 ms |    33.3 ms |       31.9 ms |   138.3 ms |       44.9 ms |
| 2   |   27.1 ms |      26.6 ms |    49.8 ms |       31.6 ms |   119.0 ms |       39.9 ms |

## Decision: OFFEN

At 2 000 and 10 000 points, SVG paint is already under 100 ms. Canvas is not at least 25 percent faster in both runs at 10 000 points (run 1 is about 4 percent). At 50 000 points canvas paint is faster in both runs, but that size is outside the 10 000 point goal and this probe never timed selection.

The integrated scatter update is therefore not shown to be blocked on SVG marks. A public canvas layer is not opened. Auftrag 30 stays blocked until a later measurement separates projection, index, Preact, layout, paint, and pointer on the real scatter chart.

## Integrated experiment (2026-12-26)

A private browser fixture now uses the actual ScatterChart and its shared projected geometry, with an SVG or Canvas marks slot. Both variants render the same chart, axes, series, data, tooltip and selection behavior. Run:

```sh
pnpm bench:scatter-integrated
```

The benchmark collects update and selection timings separately (double-animation-frame observation, not an exact paint timestamp). Review two independent runs and use browser traces to attribute any missed budget to projection, candidates, Preact, layout or rasterization. The private Canvas slot is intentionally not an export, SSR, custom mark or public accessibility contract. Browser launch was blocked in the development sandbox, so no integrated measurement has been recorded and the decision remains open.
