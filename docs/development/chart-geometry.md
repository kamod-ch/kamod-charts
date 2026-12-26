# Chart geometry

`ChartRoot` measures the responsive width once and calculates one plot rect from that size, the aspect ratio, and the chart margin. The same rect is stored on the chart context and stamped on the surface (`data-kamod-plot-x`, `data-kamod-plot-y`, `data-kamod-plot-width`, `data-kamod-plot-height`).

Drawing, axes, crosshair, tooltip anchors, pointer hits, and viewport gestures read that rect. They do not build a second plot from `initialWidth` and the default margin. The X index used for line and area hits is stored in unit coordinates, so a resize does not leave a stale pixel index behind. The first server and client render both use `initialWidth` until a resize observation reports a different width. A repeated observation of the same pixel width does not render again.

A plot width of 0 (hidden or explicit) stays finite: the stamp is 0 and the SVG contains no `NaN`. Pointer math still divides the CSS box by the viewBox, so a CSS-scaled surface hits the same row as the unscaled plot.

Pointer hits keep one pending sample per animation frame. Leave, pointer cancel, Escape, unmount, a data change, a keyboard move, and the start of a pan all drop that sample, so a late frame cannot reopen the tooltip. A second move that resolves to the same row does not emit another selection callback. Cartesian charts set `touch-action: pan-y`. A touch starts a pan only after it moves farther horizontally than vertically, and only when viewport interaction is enabled. A vertical touch is not captured, so the page can scroll. Tooltip placement still clamps to the container on all four sides after the boundary changes size.
