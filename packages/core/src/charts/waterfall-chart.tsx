import { useState } from "preact/hooks";
import { DataTable } from "../accessibility/data-table";
import { Chart, useChartContext } from "../core";
import { createLinearScale } from "../scales";
import { buildWaterfall, type WaterfallInput } from "./waterfall-model";

export interface WaterfallChartProps {
  steps: readonly WaterfallInput[];
  width?: number;
  height?: number;
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  title?: string;
  description?: string;
}

const waterfallMargin = { top: 0, right: 0, bottom: 0, left: 0 };
const pad = { top: 24, right: 10, bottom: 40, left: 10 };

const signText = (delta: number | null): string => {
  if (delta == null) {
    return "";
  }
  if (delta > 0) {
    return `+${delta}`;
  }
  if (delta < 0) {
    return `−${Math.abs(delta)}`;
  }
  return "0";
};

const shortLabel = (label: string, slot: number): string => {
  const limit = Math.max(4, Math.floor(slot / 6.2));
  if (label.length <= limit) {
    return label;
  }
  if (limit <= 1) {
    return "…";
  }
  return `${label.slice(0, limit - 1)}…`;
};

const stepValue = (step: {
  kind: string;
  delta: number | null;
  running: number | null;
}): string => {
  if (step.kind === "delta") {
    return signText(step.delta);
  }
  return step.running == null ? "" : String(step.running);
};

const WaterfallPlot = ({
  model,
  active,
  onActive,
}: {
  model: ReturnType<typeof buildWaterfall>;
  active: number;
  onActive: (index: number) => void;
}) => {
  const { size } = useChartContext();
  const width = size.width;
  const height = size.height;
  const values = model.flatMap((step) => [step.from, step.to]);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const plotHeight = Math.max(1, height - pad.top - pad.bottom);
  const plotWidth = Math.max(1, width - pad.left - pad.right);
  const y = createLinearScale({
    domain: [min, max === min ? min + 1 : max],
    range: [plotHeight, 0],
  });
  const yPx = (value: number) => pad.top + y(value);
  const slot = model.length === 0 ? 0 : plotWidth / model.length;

  return (
    <>
      <line
        data-kamod-waterfall-baseline=""
        x1={pad.left}
        x2={width - pad.right}
        y1={yPx(0)}
        y2={yPx(0)}
      />
      {model.map((step, index) => {
        const barWidth = Math.max(1, slot * 0.56);
        const x = pad.left + index * slot + (slot - barWidth) / 2;
        const top = yPx(Math.max(step.from, step.to));
        const bottom = yPx(Math.min(step.from, step.to));
        const barHeight = step.zeroChange || step.gap ? 1 : Math.max(1, bottom - top);
        const fill =
          step.kind === "delta" && (step.delta ?? 0) < 0
            ? "var(--chart-negative)"
            : step.kind === "delta"
              ? "var(--chart-positive)"
              : "var(--chart-4)";
        const previous = model[index - 1];
        const value = stepValue(step);
        const negative = (step.delta ?? 0) < 0;
        const total = step.kind !== "delta";
        const insideValue = barHeight >= 22 && (negative || total);
        const valueY = insideValue
          ? negative
            ? bottom - 7
            : top + 16
          : negative
            ? Math.min(height - pad.bottom + 1, bottom + 15)
            : Math.max(12, top - 8);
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
            tabIndex={0}
            role="button"
            aria-pressed={active === index}
            aria-label={`${step.label}${value ? `, ${value}` : ""}${
              step.running == null ? "" : `, total ${step.running}`
            }`}
            onClick={() => onActive(index)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onActive(index);
              }
            }}
          >
            {previous && !previous.gap && !step.gap && !step.invalid && !previous.invalid ? (
              <line
                data-kamod-waterfall-connector=""
                x1={pad.left + (index - 1) * slot + slot / 2 + (slot * 0.56) / 2}
                x2={x}
                y1={yPx(previous.to)}
                y2={yPx(step.kind === "delta" ? step.from : step.to)}
              />
            ) : null}
            <rect
              data-kamod-waterfall-hit=""
              x={pad.left + index * slot}
              y={pad.top}
              width={slot}
              height={plotHeight}
            />
            <rect
              x={x}
              y={step.zeroChange || step.gap ? yPx(step.from) : top}
              width={barWidth}
              height={barHeight}
              rx={3}
              fill={fill}
            >
              <title>
                {step.label} {signText(step.delta)} total {step.running ?? "n/a"}
              </title>
            </rect>
            {value ? (
              <text
                data-kamod-waterfall-value=""
                data-inside={insideValue ? "true" : "false"}
                x={x + barWidth / 2}
                y={valueY}
                text-anchor="middle"
              >
                {value}
              </text>
            ) : null}
            <text
              data-kamod-waterfall-label=""
              x={x + barWidth / 2}
              y={height - 14}
              text-anchor="middle"
            >
              {shortLabel(step.label, slot)}
            </text>
          </g>
        );
      })}
    </>
  );
};

export const WaterfallChart = ({
  steps,
  width = 640,
  height = 320,
  initialWidth,
  responsive = false,
  aspectRatio,
  title = "Waterfall",
  description,
}: WaterfallChartProps) => {
  const [active, setActive] = useState(0);
  const model = buildWaterfall(steps);
  const focused = model[active] ?? null;

  return (
    <div
      data-kamod-waterfall=""
      data-responsive={responsive ? "true" : "false"}
      style={{
        position: "relative",
        display: "grid",
        gap: "0.55rem",
        width: responsive ? "100%" : undefined,
        maxWidth: "100%",
        minWidth: 0,
      }}
    >
      <Chart
        data={steps}
        width={responsive ? undefined : width}
        height={height}
        initialWidth={initialWidth ?? width}
        responsive={responsive}
        aspectRatio={
          responsive ? (aspectRatio ?? (initialWidth ?? width) / Math.max(height, 1)) : aspectRatio
        }
        margin={waterfallMargin}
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
        <WaterfallPlot model={model} active={active} onActive={setActive} />
      </Chart>
      {focused ? (
        <p data-kamod-waterfall-status="">
          {focused.label}
          {stepValue(focused) ? ` · ${stepValue(focused)}` : ""}
          {focused.running == null ? "" : ` · total ${focused.running}`}
        </p>
      ) : null}
      <DataTable
        data={model}
        visuallyHidden
        activeIndex={active}
        caption={title}
        columns={[
          { id: "step", header: "Step", accessor: (step) => step.label },
          {
            id: "sign",
            header: "Sign",
            accessor: (step) =>
              step.delta == null ? "" : step.delta < 0 ? "−" : step.delta > 0 ? "+" : "0",
          },
          { id: "delta", header: "Delta", accessor: (step) => step.delta ?? "" },
          { id: "total", header: "Total", accessor: (step) => step.running ?? "" },
        ]}
      />
    </div>
  );
};
