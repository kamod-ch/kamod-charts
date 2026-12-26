import { useState } from "preact/hooks";
import { Chart } from "../core";
import { createLinearScale } from "../scales";
import { candleBodyWidth, toCandle, type OhlcInput } from "./candlestick-model";

export interface CandlestickChartProps {
  candles: readonly OhlcInput[];
  width?: number;
  height?: number;
  /** Upper bound for a candle body, in pixels. Default: 18. */
  maxBodyWidth?: number;
  timeZone?: string;
  xDomain?: readonly [number, number];
  title?: string;
  description?: string;
}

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

export const CandlestickChart = ({
  candles,
  width = 640,
  height = 320,
  maxBodyWidth = 18,
  timeZone = "UTC",
  xDomain,
  title = "Candlestick",
  description,
}: CandlestickChartProps) => {
  const [active, setActive] = useState(0);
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
  const xValues = valid.map((candle) => candle.time);
  const yValues = valid.flatMap((candle) => [candle.low, candle.high]);
  const xMin = xValues.length ? Math.min(...xValues) : 0;
  const xMax = xValues.length ? Math.max(...xValues) : 1;
  const yMin = yValues.length ? Math.min(...yValues) : 0;
  const yMax = yValues.length ? Math.max(...yValues) : 1;
  const x = createLinearScale({
    domain: [xMin, xMax === xMin ? xMin + 1 : xMax],
    range: [0, width],
  });
  const y = createLinearScale({
    domain: [yMin, yMax === yMin ? yMin + 1 : yMax],
    range: [height, 0],
  });
  const positions = valid.map((candle) => x(candle.time));

  return (
    <div data-kamod-candlestick="">
      <Chart
        data={candles}
        width={width}
        height={height}
        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
        title={title}
        description={description}
        role="group"
        tabIndex={candles.length === 0 ? undefined : 0}
        aria-label={title}
        onKeyDown={(event) => {
          if (visible.length === 0) {
            return;
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            setActive((index) => Math.min(visible.length - 1, index + 1));
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            setActive((index) => Math.max(0, index - 1));
          }
        }}
      >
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
              data-active={active === index ? "true" : "false"}
            >
              {candle.valid ? (
                <>
                  <line
                    x1={center}
                    x2={center}
                    y1={highY}
                    y2={lowY}
                    stroke={rising ? "var(--chart-positive)" : "var(--chart-negative)"}
                  />
                  <rect
                    x={center - bodyWidth / 2}
                    y={Math.min(openY, closeY)}
                    width={bodyWidth}
                    height={
                      candle.open === candle.close ? 1 : Math.max(1, Math.abs(closeY - openY))
                    }
                    fill={rising ? "var(--chart-positive)" : "var(--chart-negative)"}
                  >
                    <title>
                      {formatTime(candle.time, timeZone)} O {candle.open} H {candle.high} L{" "}
                      {candle.low} C {candle.close}
                    </title>
                  </rect>
                </>
              ) : null}
            </g>
          );
        })}
      </Chart>
      <p data-kamod-candlestick-tip="">
        {visible[active]
          ? `${visible[active].reason ?? formatTime(visible[active].time, timeZone)} open ${visible[active].open}`
          : ""}
      </p>
      <table>
        <caption>{title}</caption>
        <tbody>
          {visible.map((candle, index) => (
            <tr key={`${candle.time}-${index}`} data-invalid={candle.valid ? "false" : "true"}>
              <td>{formatTime(candle.time, timeZone)}</td>
              <td>{candle.open}</td>
              <td>{candle.high}</td>
              <td>{candle.low}</td>
              <td>{candle.close}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
