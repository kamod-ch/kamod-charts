import { useState } from "preact/hooks";
import { Chart } from "../core";
import { createLinearScale } from "../scales";
import { buildWaterfall, type WaterfallInput } from "./waterfall-model";

export interface WaterfallChartProps {
  steps: readonly WaterfallInput[];
  width?: number;
  height?: number;
  title?: string;
  description?: string;
}

const signText = (delta: number | null): string => {
  if (delta == null) {
    return "";
  }
  if (delta > 0) {
    return `+${delta}`;
  }
  return String(delta);
};

export const WaterfallChart = ({
  steps,
  width = 640,
  height = 320,
  title = "Waterfall",
  description,
}: WaterfallChartProps) => {
  const [active, setActive] = useState(0);
  const model = buildWaterfall(steps);
  const values = model.flatMap((step) => [step.from, step.to]);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const y = createLinearScale({ domain: [min, max === min ? min + 1 : max], range: [height, 0] });
  const slot = model.length === 0 ? 0 : width / model.length;

  return (
    <div data-kamod-waterfall="">
      <Chart
        data={steps}
        width={width}
        height={height}
        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
        title={title}
        description={description}
        role="group"
        tabIndex={steps.length === 0 ? undefined : 0}
        aria-label={title}
        onKeyDown={(event) => {
          if (model.length === 0) {
            return;
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            setActive((index) => Math.min(model.length - 1, index + 1));
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            setActive((index) => Math.max(0, index - 1));
          }
        }}
      >
        {model.map((step, index) => {
          const barWidth = Math.max(1, slot * 0.62);
          const x = index * slot + (slot - barWidth) / 2;
          const top = y(Math.max(step.from, step.to));
          const bottom = y(Math.min(step.from, step.to));
          const barHeight = step.zeroChange || step.gap ? 1 : Math.max(1, bottom - top);
          const fill =
            step.kind === "delta" && (step.delta ?? 0) < 0
              ? "var(--chart-negative)"
              : step.kind === "delta"
                ? "var(--chart-positive)"
                : "var(--chart-4)";
          const previous = model[index - 1];
          return (
            <g
              key={step.id}
              data-kamod-waterfall-step=""
              data-id={step.id}
              data-kind={step.kind}
              data-running={step.running ?? ""}
              data-from={step.from}
              data-to={step.to}
              data-delta={step.delta ?? ""}
              data-invalid={step.invalid ? "true" : "false"}
              data-gap={step.gap ? "true" : "false"}
              data-zero-change={step.zeroChange ? "true" : "false"}
              data-bar-width={barWidth}
              data-active={active === index ? "true" : "false"}
            >
              {previous && !previous.gap && !step.gap && !step.invalid && !previous.invalid ? (
                <line
                  data-kamod-waterfall-connector=""
                  x1={(index - 1) * slot + slot / 2}
                  x2={x}
                  y1={y(previous.to)}
                  y2={y(step.kind === "delta" ? step.from : step.to)}
                  stroke="var(--chart-axis)"
                />
              ) : null}
              <rect
                x={x}
                y={step.zeroChange || step.gap ? y(step.from) : top}
                width={barWidth}
                height={barHeight}
                fill={fill}
              >
                <title>
                  {step.label} {signText(step.delta)} total {step.running ?? "n/a"}
                </title>
              </rect>
              <text x={x} y={12}>
                {signText(step.delta)}
              </text>
            </g>
          );
        })}
      </Chart>
      <table data-kamod-waterfall-table="">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Step</th>
            <th>Sign</th>
            <th>Delta</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {model.map((step) => (
            <tr key={step.id} data-invalid={step.invalid ? "true" : "false"}>
              <td>{step.label}</td>
              <td>{step.delta == null ? "" : step.delta < 0 ? "−" : step.delta > 0 ? "+" : "0"}</td>
              <td>{step.delta ?? ""}</td>
              <td>{step.running ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
