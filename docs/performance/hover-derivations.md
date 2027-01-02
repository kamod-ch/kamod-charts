# Hover derivations

Measured in jsdom with Vitest, before and after separating geometry from pointer state. The scenario is the same on both sides: 200 rows, tooltip on, chart 640×320, 100 pointer moves across the plot, then one new data array. Line and area charts use two series and a grid. The bar chart in the before run uses two series. The after bar run uses one series so a pointer move does not also switch the active series.

`createCartesianScales` counts only callers outside `cartesian.ts`. `createLinearScale` counts every scale built, including scales inside that module. Each `buildCartesianXIndex` call sorts once.

## Before

| Chart        |       Phase | Layout | X index | Domain | Points or bars | Path | Stack values | Linear scales |
| ------------ | ----------: | -----: | ------: | -----: | -------------: | ---: | -----------: | ------------: |
| Line         |   100 moves |    100 |     100 |    100 |            200 |  200 |            0 |          1400 |
| Line         | data change |      1 |       1 |      1 |              2 |    2 |            0 |            14 |
| Stacked line |   100 moves |    100 |     100 |    100 |              0 |  200 |          500 |          1200 |
| Stacked line | data change |      1 |       1 |      1 |              0 |    2 |            5 |            12 |
| Area         |   100 moves |    100 |     100 |    100 |            200 |  200 |            0 |          1400 |
| Bar          |   100 moves |      0 |       0 |     42 |            220 |    0 |            0 |           262 |
| Bar          | data change |      0 |       0 |      1 |              1 |    0 |            0 |             2 |

A direct call, not a chart render, on 10,000 rows took 3.901 ms for a sorted X index and 3.510 ms for an unsorted one. A combined domain of two accessors took 2.922 ms. Projecting the points took 2.486 ms. The sort and the intermediate domain array are not the hover cost. Both stay as they are: unsorted X still sorts, and ties still break by datum index.

## After

Pointer moves no longer build a new X index, domain, path, stack, or bar geometry.

| Chart        |       Phase | Layout | X index | Domain | Points or bars | Path | Stack values |         Linear scales |
| ------------ | ----------: | -----: | ------: | -----: | -------------: | ---: | -----------: | --------------------: |
| Line         |   100 moves |      0 |       0 |      0 |              0 |    0 |            0 |                     0 |
| Line         | data change |      1 |       1 |      1 |              2 |    2 |            0 | rebuilt with the data |
| Stacked line |   100 moves |      0 |       0 |      0 |              0 |    0 |            0 |                     0 |
| Stacked line | data change |      1 |       1 |      1 |              0 |    2 |            3 | rebuilt with the data |
| Area         |   100 moves |      0 |       0 |      0 |              0 |    0 |            0 |                     0 |
| Bar          |   100 moves |      0 |       0 |      0 |              0 |    0 |            0 |                     0 |
| Bar          | data change |      0 |       0 |      1 |              1 |    0 |            0 | rebuilt with the data |

A new data array, a new series array, a hidden series, and a new linear `xDomain` each rebuild the index. The same references do not. A null X is still left out of the index. The regression is `packages/core/tests/hover-derivation-profile.test.tsx`.
