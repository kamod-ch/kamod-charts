# Consumer bundle sizes

Each scenario is its own minified Vite production build of the published dist package, with tree-shaking on and source aliases off. Preact is bundled. Chart scenarios render into `#app` and import `@kamod-ch/charts/theme.css`; Vite extracts that file as a stylesheet. The empty app is the framework baseline. Deltas subtract it.

Gzip and Brotli are compressed per file (Brotli quality 11) and then summed. Dynamic `import()` bytes stay out of the initial totals. A previous line figure of 147 gzip bytes counted only the multi-entry shell (`line.js`) and left its chunks out. The line row below replaces that figure.

This report is not the dist inventory. See `docs/bundle-size.md`.

## Build configuration

| Setting        | Value                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------- |
| Bundler        | Vite 8.4.0                                                                                                           |
| Minify         | true                                                                                                                 |
| Tree-shaking   | true                                                                                                                 |
| Source aliases | off                                                                                                                  |
| Charts         | `packages/core/dist`                                                                                                 |
| Preact         | bundled 11.2.0                                                                                                       |
| CSS            | Chart scenarios import @kamod-ch/charts/theme.css. Vite extracts one stylesheet. The empty app imports no chart CSS. |
| Outputs        | independent dist/scenarios/<name>                                                                                    |

Reproduce: `pnpm consumer:report`

## Initial load

| Scenario    | JS bytes | JS gzip | JS brotli | CSS bytes | CSS gzip | CSS brotli | Total bytes | Total gzip | Total brotli | Delta bytes | Delta gzip | Delta brotli |
| ----------- | -------: | ------: | --------: | --------: | -------: | ---------: | ----------: | ---------: | -----------: | ----------: | ---------: | -----------: |
| empty       |    11547 |    4964 |      4509 |         0 |        0 |          0 |       11547 |       4964 |         4509 |           0 |          0 |            0 |
| line        |   126687 |   42003 |     37041 |      2054 |      715 |        593 |      128741 |      42718 |        37634 |      117194 |      37754 |        33125 |
| bar         |    99348 |   35082 |     31080 |      2054 |      715 |        593 |      101402 |      35797 |        31673 |       89855 |      30833 |        27164 |
| donut       |    61170 |   20240 |     18162 |      2054 |      715 |        593 |       63224 |      20955 |        18755 |       51677 |      15991 |        14246 |
| dashboard   |   140103 |   45479 |     40214 |      2054 |      715 |        593 |      142157 |      46194 |        40807 |      130610 |      41230 |        36298 |
| motion-line |   192241 |   61942 |     53202 |      2054 |      715 |        593 |      194295 |      62657 |        53795 |      182748 |      57693 |        49286 |

## Dynamic imports

| Scenario    | JS bytes | JS gzip | JS brotli | CSS bytes | CSS gzip | CSS brotli |
| ----------- | -------: | ------: | --------: | --------: | -------: | ---------: |
| empty       |        0 |       0 |         0 |         0 |        0 |          0 |
| line        |        0 |       0 |         0 |         0 |        0 |          0 |
| bar         |        0 |       0 |         0 |         0 |        0 |          0 |
| donut       |        0 |       0 |         0 |         0 |        0 |          0 |
| dashboard   |        0 |       0 |         0 |         0 |        0 |          0 |
| motion-line |        0 |       0 |         0 |         0 |        0 |          0 |

A zero means the production build had no dynamic import. It is a measurement, not a missing cell.

## Not measured

- Root import versus the /line subpath for the same chart.
- Comparison with Recharts or any other chart library.
- Gzip or Brotli of one concatenated payload. Reported gzip and Brotli are sums of per-file sizes.

Machine-readable values: `docs/performance/consumer-bundles.json`.
