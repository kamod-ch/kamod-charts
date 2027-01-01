# Consumer bundle sizes

Each scenario is its own minified Vite production build of the published dist package, with tree-shaking on and source aliases off. Preact is bundled. Chart scenarios render into `#app` and import `@kamod-ch/charts/theme.css`; Vite extracts that file as a stylesheet. The empty app is the framework baseline. Deltas subtract it.

Gzip and Brotli are compressed per file (Brotli quality 11) and then summed. Dynamic `import()` bytes stay out of the initial totals. A previous line figure of 147 gzip bytes counted only the multi-entry shell (`line.js`) and left its chunks out. The line row below replaces that figure.

This report is not the dist inventory. See `docs/bundle-size.md`.

## Build configuration

| Setting        | Value                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------- |
| Bundler        | Vite 8.4.2                                                                                                           |
| Minify         | true                                                                                                                 |
| Tree-shaking   | true                                                                                                                 |
| Source aliases | off                                                                                                                  |
| Charts         | `packages/core/dist`                                                                                                 |
| Preact         | bundled 11.3.0                                                                                                       |
| CSS            | Chart scenarios import @kamod-ch/charts/theme.css. Vite extracts one stylesheet. The empty app imports no chart CSS. |
| Outputs        | independent dist/scenarios/<name>                                                                                    |

Reproduce: `pnpm consumer:report`

## Initial load

| Scenario    | JS bytes | JS gzip | JS brotli | CSS bytes | CSS gzip | CSS brotli | Total bytes | Total gzip | Total brotli | Delta bytes | Delta gzip | Delta brotli |
| ----------- | -------: | ------: | --------: | --------: | -------: | ---------: | ----------: | ---------: | -----------: | ----------: | ---------: | -----------: |
| empty       |    11640 |    4981 |      4514 |         0 |        0 |          0 |       11640 |       4981 |         4514 |           0 |          0 |            0 |
| line        |   155631 |   51448 |     45387 |      2180 |      759 |        637 |      157811 |      52207 |        46024 |      146171 |      47226 |        41510 |
| bar         |   108659 |   38473 |     34156 |      2180 |      759 |        637 |      110839 |      39232 |        34793 |       99199 |      34251 |        30279 |
| donut       |    61448 |   20344 |     18243 |      2180 |      759 |        637 |       63628 |      21103 |        18880 |       51988 |      16122 |        14366 |
| dashboard   |   172754 |   56444 |     49310 |      2180 |      759 |        637 |      174934 |      57203 |        49947 |      163294 |      52222 |        45433 |
| motion-line |   225255 |   72811 |     62243 |      2180 |      759 |        637 |      227435 |      73570 |        62880 |      215795 |      68589 |        58366 |
| editorial   |   276010 |   87241 |     75223 |      2180 |      759 |        637 |      278190 |      88000 |        75860 |      266550 |      83019 |        71346 |

## Dynamic imports

| Scenario    | JS bytes | JS gzip | JS brotli | CSS bytes | CSS gzip | CSS brotli |
| ----------- | -------: | ------: | --------: | --------: | -------: | ---------: |
| empty       |        0 |       0 |         0 |         0 |        0 |          0 |
| line        |        0 |       0 |         0 |         0 |        0 |          0 |
| bar         |        0 |       0 |         0 |         0 |        0 |          0 |
| donut       |        0 |       0 |         0 |         0 |        0 |          0 |
| dashboard   |        0 |       0 |         0 |         0 |        0 |          0 |
| motion-line |        0 |       0 |         0 |         0 |        0 |          0 |
| editorial   |     2472 |    1148 |       986 |         0 |        0 |          0 |

A zero means the production build had no dynamic import. It is a measurement, not a missing cell.

## Not measured

- Root import versus the /line subpath for the same chart.
- Comparison with Recharts or any other chart library.
- Gzip or Brotli of one concatenated payload. Reported gzip and Brotli are sums of per-file sizes.

Machine-readable values: `docs/performance/consumer-bundles.json`.
