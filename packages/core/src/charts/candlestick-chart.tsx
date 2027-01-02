import { useState } from "preact/hooks";
import { DataTable } from "../accessibility/data-table";
import { getTicks } from "../axes";
import { Chart, useChartContext } from "../core";
import { createLinearScale } from "../scales";
import { candleBodyWidth, toCandle, type OhlcCandle, type OhlcInput } from "./candlestick-model";

export interface CandlestickChartProps {
  candles: readonly OhlcInput[];
  width?: number;
  height?: number;
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  /** Upper bound for a candle body, in pixels. Default: 18. */
  maxBodyWidth?: number;
  timeZone?: string;
  xDomain?: readonly [number, number];
  title?: string;
  description?: string;
}

const candleMargin = { top: 12, right: 14, bottom: 28, left: 36 };

const formatTime = (time: number, timeZone: string): string =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(time));

const formatAxisTime = (time: number, timeZone: string): string =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "numeric",
    month: "short",
  }).format(new Date(time));

const formatTick = (value: number): string =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

const formatStatus = (candle: OhlcCandle, timeZone: string): string => {
  if (!candle.valid) {
    return `${formatTime(candle.time, timeZone)} · ${candle.reason ?? "invalid OHLC"}`;
  }
  const direction =
    candle.close === candle.open ? "doji" : candle.close > candle.open ? "up" : "down";
  return `${formatAxisTime(candle.time, timeZone)} · ${direction} · open ${candle.open} · high ${candle.high} · low ${candle.low} · close ${candle.close}`;
};

const CandlePlot = ({
  visible,
  valid,
  timeCounts,
  active,
  engaged,
  maxBodyWidth,
  timeZone,
  onFocus,
}: {
  visible: readonly OhlcCandle[];
  valid: readonly OhlcCandle[];
  timeCounts: Map<number, number>;
  active: number;
  engaged: boolean;
  maxBodyWidth: number;
  timeZone: string;
  onFocus: (index: number) => void;
}) => {
  const { plotArea } = useChartContext();
  const width = Math.max(plotArea.width, 1);
  const height = Math.max(plotArea.height, 1);
  const xValues = valid.map((candle) => candle.time);
  const yValues = valid.flatMap((candle) => [candle.low, candle.high]);
  const xMin = xValues.length ? Math.min(...xValues) : 0;
  const xMax = xValues.length ? Math.max(...xValues) : 1;
  const yMin = yValues.length ? Math.min(...yValues) : 0;
  const yMax = yValues.length ? Math.max(...yValues) : 1;
  const xPad = xMax === xMin ? 43_200_000 : (xMax - xMin) * 0.08;
  const yPad = yMax === yMin ? 1 : (yMax - yMin) * 0.12;
  const inset = Math.min(width / 2 - 1, Math.max(10, maxBodyWidth / 2 + 4));
  const x = createLinearScale({
    domain: [xMin - xPad, xMax + xPad],
    range: [inset, Math.max(inset + 1, width - inset)],
  });
  const y = createLinearScale({
    domain: [yMin - yPad, yMax + yPad],
    range: [height, 0],
    nice: true,
  });
  const ticks = getTicks(y, height < 180 ? 4 : 5).filter(
    (tick): tick is number => typeof tick === "number",
  );
  const positions = valid.map((candle) => x(candle.time));
  const neighbor =
    positions.length < 2
      ? width
      : Math.min(
          ...positions.slice(1).map((position, index) => Math.abs(position - positions[index]!)),
        );
  const labelEvery = Math.max(1, Math.ceil(46 / Math.max(neighbor, 1)));
  const labeled = new Set<number>();
  valid.forEach((_, index) => {
    if (index === 0 || index === valid.length - 1 || index % labelEvery === 0) {
      labeled.add(index);
    }
  });
  if (valid.length > 1) {
    const last = valid.length - 1;
    const previous = [...labeled].filter((index) => index !== last).at(-1);
    if (previous != null && Math.abs(positions[last]! - positions[previous]!) < 46) {
      labeled.delete(previous);
    }
  }

  return (
    <g data-kamod-candlestick-plot="">
      {ticks.map((tick) => {
        const tickY = y(tick);
        return (
          <g key={`tick-${tick}`}>
            <line
              x1={0}
              x2={width}
              y1={tickY}
              y2={tickY}
              stroke="var(--chart-grid)"
              data-kamod-candle-grid=""
            />
            <text
              x={-8}
              y={tickY}
              text-anchor="end"
              dominant-baseline="middle"
              font-size={11}
              data-kamod-candle-tick=""
            >
              {formatTick(tick)}
            </text>
          </g>
        );
      })}
      {visible.map((candle, index) => {
        const validIndex = valid.indexOf(candle);
        const center = x(candle.time);
        const bodyWidth =
          validIndex >= 0 ? candleBodyWidth(validIndex, positions, maxBodyWidth) : 8;
        const openY = y(candle.open);
        const closeY = y(candle.close);
        const highY = y(candle.high);
        const lowY = y(candle.low);
        const rising = candle.close >= candle.open;
        const duplicate = (timeCounts.get(candle.time) ?? 0) > 1;
        const selected = engaged && active === index;
        const color = rising ? "var(--chart-positive)" : "var(--chart-negative)";
        const showLabel = validIndex >= 0 && labeled.has(validIndex);
        return (
          <g
            key={`${candle.time}-${index}`}
            data-kamod-candlestick-candle=""
            data-open={candle.open}
            data-high={candle.high}
            data-low={candle.low}
            data-close={candle.close}
            data-time={formatTime(candle.time, timeZone)}
            data-invalid={candle.valid ? "false" : "true"}
            data-doji={candle.open === candle.close ? "true" : "false"}
            data-direction={rising ? "up" : "down"}
            data-duplicate={duplicate ? "true" : "false"}
            data-active={selected ? "true" : "false"}
            onPointerEnter={() => onFocus(index)}
            onClick={() => onFocus(index)}
          >
            {candle.valid ? (
              <>
                <line
                  x1={center}
                  x2={center}
                  y1={highY}
                  y2={lowY}
                  stroke={color}
                  stroke-width={selected ? 2 : 1.5}
                />
                <rect
                  x={center - bodyWidth / 2}
                  y={Math.min(openY, closeY)}
                  width={bodyWidth}
                  height={candle.open === candle.close ? 2 : Math.max(2, Math.abs(closeY - openY))}
                  fill={color}
                  stroke={selected ? "var(--foreground, currentColor)" : color}
                  stroke-width={selected ? 1.5 : 0}
                >
                  <title>
                    {formatTime(candle.time, timeZone)} O {candle.open} H {candle.high} L{" "}
                    {candle.low} C {candle.close}
                  </title>
                </rect>
                {showLabel ? (
                  <text
                    x={center}
                    y={height + 16}
                    text-anchor="middle"
                    font-size={11}
                    data-kamod-candle-label=""
                  >
                    {formatAxisTime(candle.time, timeZone)}
                  </text>
                ) : null}
              </>
            ) : null}
          </g>
        );
      })}
    </g>
  );
};

export const CandlestickChart = ({
  candles,
  width = 640,
  height = 280,
  initialWidth,
  responsive = false,
  aspectRatio,
  maxBodyWidth = 18,
  timeZone = "UTC",
  xDomain,
  title = "Candlestick",
  description,
}: CandlestickChartProps) => {
  const [active, setActive] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const prepared = candles.map(toCandle);
  const visible = prepared.filter((candle) => {
    if (!xDomain) {
      return true;
    }
    return candle.time >= xDomain[0] && candle.time <= xDomain[1];
  });
  const valid = visible.filter((candle) => candle.valid);
  const timeCounts = new Map<number, number>();
  for (const candle of valid) {
    timeCounts.set(candle.time, (timeCounts.get(candle.time) ?? 0) + 1);
  }
  const focused = visible[active];
  const moveFocus = (index: number) => {
    setEngaged(true);
    setActive(index);
  };

  return (
    <div
      data-kamod-candlestick=""
      style={{
        display: "grid",
        gap: "0.5rem",
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
      }}
    >
      <Chart
        data={candles}
        width={responsive ? undefined : width}
        height={height}
        initialWidth={initialWidth ?? width}
        responsive={responsive}
        aspectRatio={aspectRatio}
        margin={candleMargin}
        title={title}
        description={
          description ??
          "A candle is drawn only when low <= min(open, close) <= max(open, close) <= high."
        }
        role="group"
        tabIndex={candles.length === 0 ? undefined : 0}
        aria-label={title}
        onKeyDown={(event) => {
          if (visible.length === 0) {
            return;
          }
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            setEngaged(true);
            setActive((index) => Math.min(visible.length - 1, index + 1));
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            setEngaged(true);
            setActive((index) => Math.max(0, index - 1));
          }
        }}
      >
        <CandlePlot
          visible={visible}
          valid={valid}
          timeCounts={timeCounts}
          active={active}
          engaged={engaged}
          maxBodyWidth={maxBodyWidth}
          timeZone={timeZone}
          onFocus={moveFocus}
        />
      </Chart>
      <div
        data-kamod-candle-legend=""
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.75rem",
          fontSize: "0.75rem",
          lineHeight: 1.35,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
          <span
            aria-hidden="true"
            style={{
              width: "0.55rem",
              height: "0.55rem",
              borderRadius: "999px",
              background: "var(--chart-positive)",
            }}
          />
          Up
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
          <span
            aria-hidden="true"
            style={{
              width: "0.55rem",
              height: "0.55rem",
              borderRadius: "999px",
              background: "var(--chart-negative)",
            }}
          />
          Down
        </span>
      </div>
      {focused ? (
        <p
          data-kamod-candlestick-tip=""
          style={{ margin: 0, fontSize: "0.75rem", lineHeight: 1.35 }}
        >
          {formatStatus(focused, timeZone)}
        </p>
      ) : null}
      <DataTable
        data={visible}
        visuallyHidden
        activeIndex={engaged ? active : null}
        caption={`${title}. A candle is drawn only when low <= min(open, close) <= max(open, close) <= high. Invalid rows stay in the table and are not replaced.`}
        columns={[
          { id: "time", header: "Time", accessor: (candle) => formatTime(candle.time, timeZone) },
          { id: "open", header: "Open", accessor: (candle) => candle.open },
          { id: "high", header: "High", accessor: (candle) => candle.high },
          { id: "low", header: "Low", accessor: (candle) => candle.low },
          { id: "close", header: "Close", accessor: (candle) => candle.close },
          {
            id: "status",
            header: "Status",
            accessor: (candle) => (candle.valid ? "drawn" : (candle.reason ?? "invalid")),
          },
        ]}
      />
    </div>
  );
};
