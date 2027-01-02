# Pre-optimization comparison baseline

This file is the baseline saved before later performance changes.

- React and Recharts are installed in a temporary project outside this repository.
- The repository does not depend on react, react-dom, or recharts.
- Both pages share scripts/bench-series.mjs, plot 960×320, margin 16/16/32/48, tooltip on, animation off, and the same y domain.
- Line charts draw series A and C as strokes. Recharts dots are off. Bars draw the shared stride subset and report raw and drawn counts. Scatter draws one circle per raw point.
- Axis tick strings are not compared. Kamod chart props have no public tick formatter, so the tick text may differ.
- Keyboard is compared only when ArrowRight changes both documents. An unchanged Recharts document is not-comparable, not a zero-duration sample.
- A sample ends at the first double requestAnimationFrame after the DOM signature changes. That is a commit observation, not GPU timing.
- Bundle rows use the task-10 method: independent minified Vite builds, tree-shaking, per-file gzip and brotli sums, delta against that library's empty app.

Commit `13311f938364390b4fdfef08b9bfe92a04b75696`. The working tree was dirty, so the fixture and package builds include those uncommitted files. chromium 159.0.8154.6. 13th Gen Intel(R) Core(TM) i7-13700H, 20 cores, 67142828032 bytes RAM, linux 7.0.0-113043-tuxedo.

Versions: kamod 0.2.0, recharts 3.11.3, react 19.2.0, react-dom 19.2.0.

Recharts 3.11.3 installed in a temporary project.

Samples requested: 30 after 1 warmup. Library order alternates each sample. Update seed is 1000 + sample index.

Reproduce the published baseline:

```sh
pnpm bench:comparison
```

Smoke:

```sh
KAMOD_BENCH_SMOKE=1 pnpm bench:comparison
```

Re-evaluate stored samples without browsing:

```sh
node -e "import { readFile } from 'node:fs/promises'; import { evaluateComparison } from './scripts/bench-evaluate.mjs'; const doc = JSON.parse(await readFile('/home/watzak/master/kamod/kamod-charts/docs/performance/baseline/pre-optimization.raw.json', 'utf8')); console.log(JSON.stringify(evaluateComparison(doc).rows, null, 2))"
```

## Compared phases

Median milliseconds. A dash is missing data, not zero. Keyboard is omitted when Recharts leaves the DOM unchanged.

| Case          |   Raw | Drawn | Phase      | Kamod median | Kamod p95 | Recharts median | Recharts p95 | Status         |
| ------------- | ----: | ----: | ---------- | -----------: | --------: | --------------: | -----------: | -------------- |
| line 100      |   100 |   100 | navigation |         35.5 |      66.6 |            46.2 |         64.1 | compared       |
| line 100      |   100 |   100 | mount      |         22.7 |      33.7 |            41.5 |         67.7 | compared       |
| line 100      |   100 |   100 | update     |         21.7 |      28.7 |            22.4 |         33.4 | compared       |
| line 100      |   100 |   100 | hover      |         29.9 |      30.7 |            29.7 |         31.3 | compared       |
| line 100      |   100 |   100 | keyboard   |         29.4 |      30.8 |               — |            — | not-comparable |
| line 100      |   100 |   100 | resize     |         29.0 |      31.3 |            29.7 |         31.4 | compared       |
| line 2000     |  2000 |  2000 | navigation |         24.3 |      31.6 |            24.0 |         62.5 | compared       |
| line 2000     |  2000 |  2000 | mount      |         18.1 |      34.0 |            58.9 |         96.2 | compared       |
| line 2000     |  2000 |  2000 | update     |         23.4 |      32.4 |            24.3 |         32.5 | compared       |
| line 2000     |  2000 |  2000 | hover      |         29.7 |      31.1 |            29.4 |         30.9 | compared       |
| line 2000     |  2000 |  2000 | keyboard   |         30.2 |      31.0 |               — |            — | not-comparable |
| line 2000     |  2000 |  2000 | resize     |         28.9 |      30.6 |            30.0 |         40.5 | compared       |
| line 10000    | 10000 | 10000 | navigation |         44.4 |      58.9 |            17.7 |         57.3 | compared       |
| line 10000    | 10000 | 10000 | mount      |         13.7 |      22.6 |           100.6 |        162.0 | compared       |
| line 10000    | 10000 | 10000 | update     |         27.9 |      38.9 |            31.7 |         49.3 | compared       |
| line 10000    | 10000 | 10000 | hover      |         27.8 |      35.0 |            21.7 |         31.3 | compared       |
| line 10000    | 10000 | 10000 | keyboard   |         30.2 |      31.7 |               — |            — | not-comparable |
| line 10000    | 10000 | 10000 | resize     |         37.2 |      46.2 |            49.5 |         90.6 | compared       |
| bar 100       |   100 |    25 | navigation |         12.4 |      16.7 |            23.8 |         51.1 | compared       |
| bar 100       |   100 |    25 | mount      |         21.7 |      33.2 |            41.7 |         82.7 | compared       |
| bar 100       |   100 |    25 | update     |         26.4 |      32.0 |            21.6 |         29.1 | compared       |
| bar 100       |   100 |    25 | hover      |         29.2 |      30.3 |            29.8 |         31.1 | compared       |
| bar 100       |   100 |    25 | keyboard   |         29.7 |      31.2 |               — |            — | not-comparable |
| bar 100       |   100 |    25 | resize     |         29.2 |      30.9 |            29.1 |         30.7 | compared       |
| bar 2000      |  2000 |    25 | navigation |         17.5 |      23.4 |            15.6 |         21.8 | compared       |
| bar 2000      |  2000 |    25 | mount      |         20.2 |      24.8 |            44.7 |         70.0 | compared       |
| bar 2000      |  2000 |    25 | update     |         23.4 |      32.1 |            21.1 |         31.9 | compared       |
| bar 2000      |  2000 |    25 | hover      |         29.3 |      30.8 |            29.1 |         30.5 | compared       |
| bar 2000      |  2000 |    25 | keyboard   |         30.0 |      31.0 |               — |            — | not-comparable |
| bar 2000      |  2000 |    25 | resize     |         29.8 |      31.0 |            29.8 |         34.4 | compared       |
| bar 10000     | 10000 |    25 | navigation |         21.4 |      33.1 |            16.6 |         50.6 | compared       |
| bar 10000     | 10000 |    25 | mount      |         17.5 |      24.5 |            47.2 |         74.9 | compared       |
| bar 10000     | 10000 |    25 | update     |         24.9 |      31.9 |            23.5 |         32.2 | compared       |
| bar 10000     | 10000 |    25 | hover      |         29.5 |      30.7 |            29.3 |         30.4 | compared       |
| bar 10000     | 10000 |    25 | keyboard   |         30.1 |      31.2 |               — |            — | not-comparable |
| bar 10000     | 10000 |    25 | resize     |         29.6 |      31.0 |            28.2 |         30.8 | compared       |
| scatter 100   |   100 |   100 | navigation |         18.7 |      28.0 |            33.0 |         45.8 | compared       |
| scatter 100   |   100 |   100 | mount      |         19.1 |      32.6 |            71.7 |         95.2 | compared       |
| scatter 100   |   100 |   100 | update     |         23.3 |      31.9 |            29.9 |         42.6 | compared       |
| scatter 100   |   100 |   100 | hover      |         29.5 |      30.7 |            24.7 |         29.6 | compared       |
| scatter 100   |   100 |   100 | keyboard   |         29.7 |      30.5 |               — |            — | not-comparable |
| scatter 100   |   100 |   100 | resize     |         29.5 |      30.8 |            33.8 |         55.4 | compared       |
| scatter 2000  |  2000 |  2000 | navigation |         40.4 |      63.7 |            12.7 |         39.7 | compared       |
| scatter 2000  |  2000 |  2000 | mount      |         15.7 |      23.3 |           523.5 |        709.5 | compared       |
| scatter 2000  |  2000 |  2000 | update     |         60.1 |     155.4 |           362.7 |        456.1 | compared       |
| scatter 2000  |  2000 |  2000 | hover      |         21.0 |      27.2 |            42.5 |         48.9 | compared       |
| scatter 2000  |  2000 |  2000 | keyboard   |         27.4 |      28.8 |               — |            — | not-comparable |
| scatter 2000  |  2000 |  2000 | resize     |         30.4 |      42.7 |           335.8 |        442.9 | compared       |
| scatter 10000 | 10000 | 10000 | navigation |        113.9 |     147.0 |            38.9 |         69.0 | compared       |
| scatter 10000 | 10000 | 10000 | mount      |         21.7 |      33.0 |          2420.9 |       3025.7 | compared       |
| scatter 10000 | 10000 | 10000 | update     |        844.0 |    1000.9 |          1666.0 |       2098.8 | compared       |
| scatter 10000 | 10000 | 10000 | hover      |         43.4 |      55.8 |           118.5 |        152.6 | compared       |
| scatter 10000 | 10000 | 10000 | keyboard   |         31.3 |      36.9 |               — |            — | not-comparable |
| scatter 10000 | 10000 | 10000 | resize     |        116.5 |     142.8 |          1538.3 |       1824.6 | compared       |

## Bundles

Per-file gzip and brotli sums. Delta is against that library's empty app.

| Library  | Scenario | JS bytes | JS gzip | CSS bytes | Total bytes | Delta bytes |
| -------- | -------- | -------: | ------: | --------: | ----------: | ----------: |
| kamod    | empty    |    11513 |    4947 |         0 |       11513 |           0 |
| kamod    | line     |   128017 |   42581 |      2054 |      130071 |      118558 |
| kamod    | bar      |   100675 |   35638 |      2054 |      102729 |       91216 |
| kamod    | scatter  |   115790 |   40026 |      2054 |      117844 |      106331 |
| recharts | empty    |   189655 |   59093 |         0 |      189655 |           0 |
| recharts | line     |   645673 |  185084 |         0 |      645673 |      456018 |
| recharts | bar      |   645675 |  185084 |         0 |      645675 |      456020 |
| recharts | scatter  |   645679 |  185082 |         0 |      645679 |      456024 |
