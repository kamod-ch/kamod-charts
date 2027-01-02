# Scatter point identity

A scatter circle is keyed by series and point. Without a stable id the key includes the Y value, so a Y-only update creates a new SVG node for every point. `pointIdKey` opts into a series-scoped id that does not include Y. The same id is used for the SVG node, motion, and interaction. Focus stays on the datum index, so the focused circle is the same node after the update.

Duplicate ids in one series are kept in encounter order. The second and later copies get a `#1`, `#2`, … suffix. A missing, empty, or non-finite id keeps the previous key, which still includes Y.

Hover and keyboard focus change the active radius and stroke on the existing circle. They do not rebuild point geometry. The visible series list is memoized, so a pointer move does not rebuild the Y domain or the interaction candidate list.

Line, area, and bar keys are unchanged.

## Measurement

jsdom, Vitest, chart 640×320, explicit `yDomain` `[0, 1000]`, one series. The update replaces the data array and adds 1 to every Y. Node identity is the circle element, not a mutation-observer count.

This is not the task 11 Chromium update median (10,000 points: 844 ms Kamod, 1,666 ms Recharts). That run is a different browser harness.

| Points | Id            | Circles kept | Replaced |    Update |
| -----: | ------------- | -----------: | -------: | --------: |
|  2,000 | none (before) |            0 |    2,000 |  125.3 ms |
| 10,000 | none (before) |            0 |   10,000 | 1811.9 ms |
|  2,000 | `pointIdKey`  |        2,000 |        0 |   17.9 ms |
| 10,000 | `pointIdKey`  |       10,000 |        0 |   55.9 ms |

Without `pointIdKey`, a Y change still replaces every circle. The regression covers that fallback at a small size, plus reorder, duplicate ids, duplicate X, radius changes, category hiding, series hiding, insert, and delete. With an id, the same node updates `cx`, `cy`, or `r`.

## API

```tsx
<ScatterChart data={points} xKey="x" pointIdKey="id" series={[{ key: "y" }]} />
```

A series can override the chart key with its own `pointIdKey`. The id is unique within the series, not across series.
