# Comparison smoke

This is a short smoke run. It is not the published baseline.

- React and Recharts are installed in a temporary project outside this repository.
- The repository does not depend on react, react-dom, or recharts.
- Both pages share scripts/bench-series.mjs, plot 960×320, margin 16/16/32/48, tooltip on, animation off, and the same y domain.
- Line charts draw series A and C as strokes. Recharts dots are off. Bars draw the shared stride subset and report raw and drawn counts. Scatter draws one circle per raw point.
- A sample ends at the first double requestAnimationFrame after the DOM signature changes. That is a commit observation, not GPU timing.
- Bundle rows use the task-10 method: independent minified Vite builds, tree-shaking, per-file gzip and brotli sums, delta against that library's empty app.

Commit `13311f938364390b4fdfef08b9bfe92a04b75696`. chromium 159.0.8154.6. 13th Gen Intel(R) Core(TM) i7-13700H, 20 cores, 67142828032 bytes RAM, linux 7.0.0-113043-tuxedo.

Versions: kamod 0.2.0, recharts 3.11.3, react 19.2.0, react-dom 19.2.0.

Recharts 3.11.3 installed in a temporary project.

Samples requested: 2 after 1 warmup. Library order alternates each sample. Update seed is 1000 + sample index.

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
node -e "import { readFile } from 'node:fs/promises'; import { evaluateComparison } from './scripts/bench-evaluate.mjs'; const doc = JSON.parse(await readFile('/home/watzak/master/kamod/kamod-charts/docs/performance/comparison-smoke.raw.json', 'utf8')); console.log(JSON.stringify(evaluateComparison(doc).rows, null, 2))"
```

## Compared phases

Median milliseconds. A dash is missing data, not zero. Keyboard is omitted when Recharts leaves the DOM unchanged.

| Case          |   Raw | Drawn | Phase      | Kamod median | Kamod p95 | Recharts median | Recharts p95 | Status         |
| ------------- | ----: | ----: | ---------- | -----------: | --------: | --------------: | -----------: | -------------- |
| line 100      |   100 |   100 | navigation |         52.2 |      52.2 |           112.1 |        112.1 | compared       |
| line 100      |   100 |   100 | mount      |         27.6 |      27.6 |            58.1 |         58.1 | compared       |
| line 100      |   100 |   100 | update     |         32.2 |      32.2 |            18.8 |         18.8 | compared       |
| line 100      |   100 |   100 | hover      |         29.9 |      29.9 |            28.9 |         28.9 | compared       |
| line 100      |   100 |   100 | keyboard   |         30.3 |      30.3 |               — |            — | not-comparable |
| line 100      |   100 |   100 | resize     |         28.9 |      28.9 |            30.1 |         30.1 | compared       |
| line 2000     |  2000 |  2000 | navigation |         33.1 |      33.1 |            15.2 |         15.2 | compared       |
| line 2000     |  2000 |  2000 | mount      |         17.1 |      17.1 |            63.9 |         63.9 | compared       |
| line 2000     |  2000 |  2000 | update     |         29.3 |      29.3 |            22.5 |         22.5 | compared       |
| line 2000     |  2000 |  2000 | hover      |         29.7 |      29.7 |            33.2 |         33.2 | compared       |
| line 2000     |  2000 |  2000 | keyboard   |         30.6 |      30.6 |               — |            — | not-comparable |
| line 2000     |  2000 |  2000 | resize     |         27.3 |      27.3 |            33.2 |         33.2 | compared       |
| line 10000    | 10000 | 10000 | navigation |         55.5 |      55.5 |            26.1 |         26.1 | compared       |
| line 10000    | 10000 | 10000 | mount      |         16.1 |      16.1 |           144.7 |        144.7 | compared       |
| line 10000    | 10000 | 10000 | update     |         29.4 |      29.4 |            57.3 |         57.3 | compared       |
| line 10000    | 10000 | 10000 | hover      |         26.2 |      26.2 |            22.1 |         22.1 | compared       |
| line 10000    | 10000 | 10000 | keyboard   |         29.7 |      29.7 |               — |            — | not-comparable |
| line 10000    | 10000 | 10000 | resize     |         43.3 |      43.3 |            56.0 |         56.0 | compared       |
| bar 100       |   100 |    25 | navigation |         14.4 |      14.4 |            25.9 |         25.9 | compared       |
| bar 100       |   100 |    25 | mount      |         19.2 |      19.2 |            45.7 |         45.7 | compared       |
| bar 100       |   100 |    25 | update     |         29.0 |      29.0 |            22.3 |         22.3 | compared       |
| bar 100       |   100 |    25 | hover      |         28.2 |      28.2 |            28.9 |         28.9 | compared       |
| bar 100       |   100 |    25 | keyboard   |         29.5 |      29.5 |               — |            — | not-comparable |
| bar 100       |   100 |    25 | resize     |         28.3 |      28.3 |            35.2 |         35.2 | compared       |
| bar 2000      |  2000 |    25 | navigation |         28.4 |      28.4 |            34.3 |         34.3 | compared       |
| bar 2000      |  2000 |    25 | mount      |         26.4 |      26.4 |           136.1 |        136.1 | compared       |
| bar 2000      |  2000 |    25 | update     |         18.5 |      18.5 |            27.7 |         27.7 | compared       |
| bar 2000      |  2000 |    25 | hover      |         29.0 |      29.0 |            29.1 |         29.1 | compared       |
| bar 2000      |  2000 |    25 | keyboard   |         29.0 |      29.0 |               — |            — | not-comparable |
| bar 2000      |  2000 |    25 | resize     |         28.1 |      28.1 |            44.1 |         44.1 | compared       |
| bar 10000     | 10000 |    25 | navigation |         29.2 |      29.2 |            59.8 |         59.8 | compared       |
| bar 10000     | 10000 |    25 | mount      |         19.3 |      19.3 |           112.8 |        112.8 | compared       |
| bar 10000     | 10000 |    25 | update     |         29.0 |      29.0 |            25.3 |         25.3 | compared       |
| bar 10000     | 10000 |    25 | hover      |         29.1 |      29.1 |            77.1 |         77.1 | compared       |
| bar 10000     | 10000 |    25 | keyboard   |         29.6 |      29.6 |               — |            — | not-comparable |
| bar 10000     | 10000 |    25 | resize     |         30.4 |      30.4 |            45.4 |         45.4 | compared       |
| scatter 100   |   100 |   100 | navigation |         20.9 |      20.9 |            58.0 |         58.0 | compared       |
| scatter 100   |   100 |   100 | mount      |         22.3 |      22.3 |            82.9 |         82.9 | compared       |
| scatter 100   |   100 |   100 | update     |         32.5 |      32.5 |            40.3 |         40.3 | compared       |
| scatter 100   |   100 |   100 | hover      |         28.6 |      28.6 |            20.8 |         20.8 | compared       |
| scatter 100   |   100 |   100 | keyboard   |         30.3 |      30.3 |               — |            — | not-comparable |
| scatter 100   |   100 |   100 | resize     |         30.7 |      30.7 |            52.4 |         52.4 | compared       |
| scatter 2000  |  2000 |  2000 | navigation |         47.4 |      47.4 |            49.8 |         49.8 | compared       |
| scatter 2000  |  2000 |  2000 | mount      |         17.1 |      17.1 |          1580.5 |       1580.5 | compared       |
| scatter 2000  |  2000 |  2000 | update     |         81.6 |      81.6 |           756.3 |        756.3 | compared       |
| scatter 2000  |  2000 |  2000 | hover      |         28.6 |      28.6 |            92.1 |         92.1 | compared       |
| scatter 2000  |  2000 |  2000 | keyboard   |         26.0 |      26.0 |               — |            — | not-comparable |
| scatter 2000  |  2000 |  2000 | resize     |         40.0 |      40.0 |           995.1 |        995.1 | compared       |
| scatter 10000 | 10000 | 10000 | navigation |        255.2 |     255.2 |           109.3 |        109.3 | compared       |
| scatter 10000 | 10000 | 10000 | mount      |         29.0 |      29.0 |          5768.4 |       5768.4 | compared       |
| scatter 10000 | 10000 | 10000 | update     |       1155.9 |    1155.9 |          3523.0 |       3523.0 | compared       |
| scatter 10000 | 10000 | 10000 | hover      |         54.5 |      54.5 |           271.8 |        271.8 | compared       |
| scatter 10000 | 10000 | 10000 | keyboard   |         35.9 |      35.9 |               — |            — | not-comparable |
| scatter 10000 | 10000 | 10000 | resize     |        158.6 |     158.6 |          2093.1 |       2093.1 | compared       |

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
