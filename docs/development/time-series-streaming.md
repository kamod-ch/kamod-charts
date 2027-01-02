# Time-series streaming (Prompt 09)

Renderer-independent ingest lives in `TimeSeriesBuffer`; charts still receive ordinary `data` arrays.

## Buffer

```ts
const buffer = new TimeSeriesBuffer({
  capacity: 5_000,
  readTime: (row) => row.t.getTime(),
  retentionMs: 30 * 60_000,
  duplicatePolicy: "reject", // reject | replace | allow
  outOfOrderPolicy: "reorder-window", // reject | drop | reorder-window
  reorderWindowMs: 60_000,
});
buffer.append(batch);
const { items, domain, clippedStart } = buffer.viewTrailing(5 * 60_000);
```

Late points are never silently re-sorted globally: `reorder-window` only inserts within the configured span. `append` and `appendOne` both apply `capacity` and `retentionMs` before they return. `viewTrailing` keeps every sample inside the inclusive `[end - window, end]` range, including duplicate timestamps on either edge.

`clippedStart` is true when a sample older than that start is still buffered or was evicted. It is false for an empty buffer, after `clear()`, and when every evicted sample still sits inside the requested window.

## Sparkline preset

`Sparkline` is a thin `LineChart` wrapper (minimal margins, no grid/legend/tooltip) for KPI strips. Export: `@kamod-ch/charts` (`Sparkline`, `SparklineProps`). Example: [Monitoring demo](/examples/monitoring).

## Preact adapter

`useTimeSeriesBuffer` appends immediately into the bounded buffer. While **live**, visual updates share one pending job: the next animation frame when the fps interval has elapsed, otherwise a timer for the remaining interval. An early callback is scheduled again, so the last batch still appears without another append. Pass `scheduler` to drive that clock in tests. The hook does not read `window` during render; a server render that never reaches a browser simply skips the visual flush.

| Mode     | Ingest      | Chart updates                                                                                            |
| -------- | ----------- | -------------------------------------------------------------------------------------------------------- |
| `live`   | yes, capped | trailing window follows the newest timestamp, at most `maxUpdateFps` times per second                    |
| `paused` | yes, capped | snapshot frozen at the pause anchor; `historyTruncated` only after a discarded sample sat in that window |

`historyTruncated` stays false when the series simply starts inside the window and nothing from that window was evicted. `resumeLive()` cancels the pending job and shows the current trailing window immediately. `clear()` and unmount cancel the pending frame or timer. No WebSocket code in core — apps push batches from any transport.

## Long browser run (manual)

From `kamod-charts`:

```bash
pnpm --filter @kamod-ch/charts-browser-fixture build
pnpm --filter @kamod-ch/charts-browser-fixture preview
# open /?page=streaming, leave running, navigate away to confirm timers stop
```

Optional `performance.memory.usedJSHeapSize` is Chromium-specific and not a universal leak proof; use it only as an environment hint.
