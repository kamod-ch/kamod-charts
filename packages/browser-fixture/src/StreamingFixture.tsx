import { useEffect, useRef } from "preact/hooks";
import { LineChart, useTimeSeriesBuffer } from "@kamod-ch/charts";

export const StreamingFixture = ({ scripted = false }: { scripted?: boolean }) => {
  const stream = useTimeSeriesBuffer<{ t: Date; value: number }>({
    capacity: scripted ? 4 : 500,
    readTime: (row) => row.t.getTime(),
    windowMs: scripted ? 30 : 60_000,
    retentionMs: scripted ? 40 : 120_000,
    maxUpdateFps: scripted ? 60 : 20,
    now: scripted ? () => 100 : undefined,
    outOfOrderPolicy: "reorder-window",
    reorderWindowMs: scripted ? 1_000 : 5_000,
  });
  const tick = useRef(0);
  const streamRef = useRef(stream);
  streamRef.current = stream;

  useEffect(() => {
    if (scripted) {
      return;
    }
    const id = window.setInterval(() => {
      tick.current += 1;
      const now = Date.now();
      streamRef.current.append([
        {
          t: new Date(now),
          value: 40 + Math.sin(tick.current / 8) * 12,
        },
      ]);
    }, 50);
    return () => {
      window.clearInterval(id);
      streamRef.current.clear();
    };
  }, [scripted]);

  return (
    <div data-testid="streaming-fixture">
      <div class="fixture-controls">
        <button type="button" data-testid="stream-pause" onClick={() => stream.pause()}>
          Pause
        </button>
        <button type="button" data-testid="stream-live" onClick={() => stream.resumeLive()}>
          Live
        </button>
        {scripted ? (
          <button
            type="button"
            data-testid="stream-append"
            onClick={() => {
              const next = 70 + tick.current * 10;
              tick.current += 1;
              stream.append([{ t: new Date(next), value: next }]);
            }}
          >
            Append
          </button>
        ) : null}
      </div>
      <p data-testid="stream-count">{stream.view.data.length}</p>
      <p data-testid="stream-newest">{stream.view.data.at(-1)?.t.getTime() ?? ""}</p>
      {stream.historyTruncated ? (
        <p data-testid="stream-truncated">Paused window is no longer fully retained.</p>
      ) : null}
      <LineChart
        data={stream.view.data}
        xKey="t"
        xScale="time"
        xDomain={stream.view.xDomain}
        height={240}
        width={720}
        series={[{ key: "value", id: "value", label: "Value" }]}
        tooltip
        title="Streaming fixture"
        description={`Mode: ${stream.mode}`}
      />
    </div>
  );
};
