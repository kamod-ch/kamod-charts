import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { ScatterChart } from "@kamod-ch/charts/scatter-chart";
import { ChartMotionContext, defaultChartMotionContext } from "../../core/src/animation/slots";
import {
  ACTIVE_SCATTER_STROKE_WIDTH,
  DEFAULT_SCATTER_STROKE_WIDTH,
  renderedScatterRadius,
} from "../../core/src/charts/scatter-series-layout";
import {
  useScatterSeriesGeometry,
  type ScatterSeriesProps,
} from "../../core/src/series/scatter-series";
import { BENCH_MARGIN, BENCH_PLOT, buildBenchSeries, type BenchRow } from "./bench-data";
import {
  SCATTER_SEED,
  SCATTER_Y_DOMAIN,
  SCATTER_RADIUS,
  scatterXDomain,
  scatterSelectionIndex,
  scatterTooltipText,
} from "../../../scripts/scatter-comparison-scenario.mjs";
import type { CartesianTooltipOptions } from "@kamod-ch/charts";

/** PRIVATE experiment: the normal ScatterChart still owns axes, layout, candidates,
 * keyboard, tooltip and selection. Only mark painting is replaced. No export/SSR
 * or custom mark-slot contract is advertised by this probe. */
const CanvasScatterSeries = (props: ScatterSeriesProps<unknown>) => {
  const { layouts, plotArea } = useScatterSeriesGeometry(props);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const visibleCount = layouts.reduce((count, point) => count + Number(point.visible), 0);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || plotArea.width <= 0 || plotArea.height <= 0) return;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is not available for integrated scatter benchmark");
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(plotArea.width * dpr));
    canvas.height = Math.max(1, Math.round(plotArea.height * dpr));
    context.setTransform(
      canvas.width / plotArea.width,
      0,
      0,
      canvas.height / plotArea.height,
      0,
      0,
    );
    const style = getComputedStyle(canvas);
    const stroke = style.getPropertyValue("--chart-tooltip-background").trim() || "#fff";
    const resolved = new Map<string, string>();
    for (const point of layouts) {
      if (!point.visible || !Number.isFinite(point.cx) || !Number.isFinite(point.cy)) continue;
      const active = point.index === props.activeIndex;
      const color =
        resolved.get(point.fill) ??
        (point.fill.startsWith("var(")
          ? style.getPropertyValue(point.fill.slice(4, -1)).trim()
          : point.fill);
      resolved.set(point.fill, color);
      context.globalAlpha = point.opacity;
      context.beginPath();
      context.arc(
        point.cx,
        point.cy,
        renderedScatterRadius(point.baseRadius, active),
        0,
        Math.PI * 2,
      );
      context.fillStyle = color || "#2563eb";
      context.fill();
      context.strokeStyle = stroke;
      context.lineWidth = active ? ACTIVE_SCATTER_STROKE_WIDTH : DEFAULT_SCATTER_STROKE_WIDTH;
      context.stroke();
    }
    canvas.dataset.probePainted = String(visibleCount);
    canvas.dataset.probeActive = String(props.activeIndex ?? "none");
  }, [layouts, plotArea.width, plotArea.height, props.activeIndex, visibleCount]);
  return (
    <foreignObject
      x={0}
      y={0}
      width={plotArea.width}
      height={plotArea.height}
      pointer-events="none"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        style={{
          display: "block",
          width: `${plotArea.width}px`,
          height: `${plotArea.height}px`,
          pointerEvents: "none",
        }}
        data-probe-mark-count={visibleCount}
      />
    </foreignObject>
  );
};

const canvasContext = {
  ...defaultChartMotionContext,
  slots: { ScatterSeries: CanvasScatterSeries },
};
const series = [
  { key: "a", id: "a", label: "A", color: "#2563eb" },
  { key: "c", id: "c", label: "C", color: "#dc2626" },
] as const;
const domain = SCATTER_Y_DOMAIN as readonly [number, number];
const comparisonTooltip: CartesianTooltipOptions<BenchRow> = {
  mode: "nearest",
  render: ({ index, datum }) => (
    <span data-probe-tooltip-index={index}>{scatterTooltipText(index, datum.a)}</span>
  ),
};

export const IntegratedScatterFixture = ({
  renderer,
  points,
  comparison = false,
}: {
  renderer: "svg" | "canvas";
  points: number;
  comparison?: boolean;
}) => {
  const [seed, setSeed] = useState(SCATTER_SEED);
  const [data, setData] = useState<readonly BenchRow[]>(() =>
    buildBenchSeries(points, SCATTER_SEED),
  );
  const [selection, setSelection] = useState<number | null>(null);
  const xDomain = useMemo(
    () => scatterXDomain(points).map((value: number) => new Date(value)) as [Date, Date],
    [points],
  );
  return (
    <div
      data-probe-renderer={renderer}
      data-probe-seed={seed}
      data-probe-selection={selection ?? "none"}
      data-probe-points={points}
      data-probe-comparison={comparison ? "controlled" : undefined}
      style={
        comparison
          ? {
              "--chart-tooltip-background": "#fff",
              "--chart-axis": "#333",
              "--chart-tooltip-foreground": "#222",
              "--chart-tooltip-border": "#ccc",
            }
          : undefined
      }
    >
      <button
        data-testid="scatter-probe-update"
        onClick={() => {
          setSeed(seed + 1);
          setData(buildBenchSeries(points, seed + 1));
          if (comparison) setSelection(null);
        }}
      >
        Update data
      </button>
      {comparison && (
        <button
          data-testid="scatter-probe-select"
          onClick={() => setSelection(scatterSelectionIndex(seed, points))}
        >
          Select sample
        </button>
      )}
      <ChartMotionContext.Provider
        value={renderer === "canvas" ? canvasContext : defaultChartMotionContext}
      >
        <ScatterChart
          data={data}
          xKey="t"
          xScale="time"
          series={series}
          width={BENCH_PLOT.width}
          height={BENCH_PLOT.height}
          margin={BENCH_MARGIN}
          yDomain={domain}
          pointRadius={SCATTER_RADIUS}
          xDomain={comparison ? xDomain : undefined}
          activeIndex={comparison ? selection : undefined}
          tooltip={comparison ? comparisonTooltip : true}
          showLegend={!comparison}
          animate={false}
          clipPlotArea
          title="Integrated scatter benchmark"
          onActiveChange={comparison ? undefined : (event) => setSelection(event.activeIndex)}
        />
      </ChartMotionContext.Provider>
    </div>
  );
};
