# Controlled cartesian props

Line, area, bar, and scatter charts share one contract. `undefined` means the chart keeps that state. `null` is a cleared selection. A user action proposes one change through the matching callback. When the prop is controlled, the parent decides whether the chart changes.

Series ids are taken from `series[].id`, otherwise from a string or number `key`, otherwise from `series-${index}` on the original series array. Filtering hidden series does not renumber function accessors. Scatter category visibility stays on `categoryKey` and is not the same list as `hiddenSeriesIds`.

`legend={{ interactive: false }}` still renders the legend and does not propose a visibility change.

## Matrix

| Prop                                       | Line                                                               | Area | Bar                                    | Scatter                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------ | ---- | -------------------------------------- | ----------------------------------------------------------------------------------------- |
| `activeIndex` / `onActiveChange`           | Controlled row. `null` clears. The parent can ignore the proposal. | Same | Same                                   | Same. The event also carries the series id. Category hits do not write `hiddenSeriesIds`. |
| `hiddenSeriesIds` / `onHiddenSeriesChange` | Controlled legend. One toggle proposes one list.                   | Same | Same, including function-accessor ids. | Series only. Category legend toggles do not call `onHiddenSeriesChange`.                  |
| `plotForeground`                           | Drawn in the foreground plot layer.                                | Same | Same                                   | Same                                                                                      |
| `xDomain`                                  | Applied for `linear` and `time`.                                   | Same | Not applied. The chart warns.          | Applied for `linear` and `time` on series, axes, grid, references, and hits.              |
| `yAutoscale`                               | `visible` infers Y from rows inside `xDomain`.                     | Same | Not applied. The chart warns.          | Same as line when the X scale is continuous.                                              |
| `xViewportInteraction`                     | Pan and wheel when the X scale is continuous.                      | Same | Not applied. The chart warns.          | Same as line when the X scale is continuous.                                              |

A `point` or `band` scale with `xDomain`, `yAutoscale="visible"`, or `xViewportInteraction` warns and does not apply those props. The message names the chart and the scale. `BarChart` always warns for those props because its categories stay on a band scale. Use line, area, or scatter with `xScale="linear"` or `xScale="time"` for a continuous window.

Callers that passed `hiddenSeriesIds`, `plotForeground`, or `xDomain` to area, bar, or scatter previously saw no effect. Those props are now consumed as the matrix describes, and an unsuitable viewport warns instead of failing silently.
