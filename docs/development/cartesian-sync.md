# Cartesian X sync

`findNearestDatumIndexByX` resolves one shared X value to a row in each chart. The charts keep their own row indexes.

| `xScale`        | Match                                                                                                                                             | `maxDeltaMs`                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `point`, `band` | Exact category. Strings stay strings. Finite numbers use their decimal form, so `2025` and `"2025"` both match a `"2025"` label. No `Date.parse`. | ignored                             |
| `linear`        | Nearest finite number. Numeric strings use `Number`, not `Date.parse`. `NaN` and `Infinity` are skipped.                                          | ignored                             |
| `time`          | Nearest finite timestamp (`Date`, finite number, or a string `Date.parse` accepts).                                                               | rows farther than this return null  |
| omitted         | If the target parses as a timestamp, the same time comparison runs. Otherwise the value must be strictly equal.                                   | applies only to the time comparison |

Equal distances keep the earliest row. Duplicate categories keep the first exact row. An empty series, a null target, or no in-range row returns null rather than index 0.

Year labels `"2025"` and `"2027"` do not contain `"2026"` on `point` or `band`. Without `xScale`, `Date.parse("2026")` still treats those labels as years and snaps to the nearest one.

`useSynchronizedCartesianSelection` stores that X value. `setXValue` is the external update and does not count as a chart event. A chart reports a user change only through its own `onActiveChange`. The other chart receives `activeIndex` and does not emit back, so two sample rates cannot ping-pong. Leaving the chart sends `activeIndex: null` and clears the shared value.
