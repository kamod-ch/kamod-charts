import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { BarChart } from "@kamod-ch/charts/bar-chart";
import { LineChart } from "@kamod-ch/charts/line-chart";
import { ScatterChart } from "@kamod-ch/charts/scatter-chart";
import {
  BENCH_MARGIN,
  BENCH_PLOT,
  BENCH_RESIZE_WIDTH,
  benchScenarioShape,
  buildBenchSeries,
  type BenchKind,
  type BenchRow,
} from "./bench-data";
import {
  BENCH_PROTOCOL_VERSION,
  createEmptySnapshot,
  nextRunId,
  type BenchPhase,
  type BenchSnapshot,
} from "./bench-protocol";

declare global {
  interface Window {
    __KAMOD_BENCH__?: {
      protocolVersion: number;
      getSnapshot: () => BenchSnapshot;
      triggerUpdate: (seed: number) => string;
      hoverPoint?: () => { x: number; y: number } | null;
      triggerHover: () => string;
      triggerKeyboard: () => string;
      triggerResize: () => string;
    };
  }
}

const parseKind = (value: string | null): BenchKind => {
  if (value === "stacked-line" || value === "bar" || value === "scatter") {
    return value;
  }
  return "line";
};

const compact = (value: string) => `${value.length}:${value.slice(0, 24)}:${value.slice(-24)}`;

const digest = (value: string) => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
};

const readGeometry = (kind: BenchKind) => {
  const surface = document.querySelector("[data-kamod-chart-surface]");
  if (!surface) {
    return "missing";
  }
  if (kind === "bar") {
    const bars = [...surface.querySelectorAll("[data-kamod-chart-bar]")];
    return digest(bars.map((bar) => bar.getAttribute("d") ?? "").join("|"));
  }
  if (kind === "scatter") {
    const circles = [...surface.querySelectorAll("circle")];
    return digest(
      circles
        .map((circle) => `${circle.getAttribute("cx")},${circle.getAttribute("cy")}`)
        .join("|"),
    );
  }
  const paths = [...surface.querySelectorAll("path")].map((path) => path.getAttribute("d") ?? "");
  return digest(paths.join("|"));
};

const readHover = () =>
  compact(document.querySelector("[data-kamod-chart-tooltip-label]")?.textContent ?? "");

const readResize = () =>
  compact(
    document.querySelector("[data-kamod-chart-surface]")?.getAttribute("data-kamod-plot-width") ??
      "",
  );

const tallest = (nodes: Element[]) =>
  nodes.reduce<Element | null>((best, node) => {
    if (!best) {
      return node;
    }
    return node.getBoundingClientRect().height > best.getBoundingClientRect().height ? node : best;
  }, null);

const hoverClientPoint = (kind: BenchKind) => {
  const surface = document.querySelector("[data-kamod-chart-surface]");
  if (!(surface instanceof SVGSVGElement)) {
    return null;
  }
  const mark =
    kind === "bar"
      ? tallest([...surface.querySelectorAll("[data-kamod-chart-bar]")])
      : kind === "scatter"
        ? surface.querySelector("circle")
        : null;
  const rect = surface.getBoundingClientRect();
  const viewBox = surface.viewBox.baseVal;
  const plotX = Number(surface.getAttribute("data-kamod-plot-x") ?? 0);
  const plotY = Number(surface.getAttribute("data-kamod-plot-y") ?? 0);
  const plotWidth = Number(surface.getAttribute("data-kamod-plot-width") ?? viewBox.width);
  const plotHeight = Number(surface.getAttribute("data-kamod-plot-height") ?? viewBox.height);
  const scaleX = viewBox.width > 0 ? rect.width / viewBox.width : 1;
  const scaleY = viewBox.height > 0 ? rect.height / viewBox.height : 1;
  const markRect = mark?.getBoundingClientRect();
  return {
    x: markRect ? markRect.left + markRect.width / 2 : rect.left + (plotX + plotWidth / 2) * scaleX,
    y: markRect ? markRect.top + markRect.height / 2 : rect.top + (plotY + plotHeight / 2) * scaleY,
  };
};

const dispatchPlotPointer = (kind: BenchKind) => {
  const surface = document.querySelector("[data-kamod-chart-surface]");
  const point = hoverClientPoint(kind);
  if (!(surface instanceof SVGSVGElement) || !point) {
    return;
  }
  surface.dispatchEvent(
    new PointerEvent("pointermove", {
      bubbles: true,
      clientX: point.x,
      clientY: point.y,
      pointerId: 1,
      pointerType: "mouse",
    }),
  );
};

export const BenchmarkFixture = ({ kind, pointCount }: { kind: BenchKind; pointCount: number }) => {
  const [data, setData] = useState<BenchRow[]>(() => buildBenchSeries(pointCount));
  const [width, setWidth] = useState(BENCH_PLOT.width);
  const runCounter = useRef(0);
  const snapshotRef = useRef<BenchSnapshot | null>(null);
  const shape = useMemo(
    () => benchScenarioShape(kind === "stacked-line" ? "line" : kind, pointCount),
    [kind, pointCount],
  );
  const drawn = useMemo(() => {
    if (kind !== "bar") {
      return data;
    }
    const stride = Math.max(1, Math.floor(pointCount / 24));
    return data.filter((_, index) => index % stride === 0);
  }, [data, kind, pointCount]);

  const meta = useMemo(
    () => ({
      kind,
      rawPoints: pointCount,
      drawnPoints: kind === "bar" ? drawn.length : pointCount,
      visiblePoints: kind === "bar" ? drawn.length : data.length,
      visibleMarks:
        kind === "line" || kind === "stacked-line" ? 2 : kind === "bar" ? drawn.length : pointCount,
      seriesCount: kind === "line" || kind === "stacked-line" ? 2 : 1,
      seriesLabels: kind === "line" || kind === "stacked-line" ? ["A", "C"] : ["A"],
      yDomain: shape.yDomain as [number, number],
      plotWidth: BENCH_PLOT.width,
      plotHeight: BENCH_PLOT.height,
      tooltip: true as const,
      downsampling: kind === "bar" ? ("shared-bar-stride" as const) : ("none" as const),
      animation: "off" as const,
    }),
    [data.length, drawn.length, kind, pointCount, shape.yDomain],
  );

  useEffect(() => {
    const snapshot = createEmptySnapshot(meta);
    snapshot.mountStartAt = performance.now();
    snapshot.navigationStart =
      performance.getEntriesByType("navigation")[0]?.fetchStart ?? performance.now();
    snapshotRef.current = snapshot;

    const begin = (phase: BenchPhase, read: () => string, mutate: () => void) => {
      const current = snapshotRef.current ?? snapshot;
      if (current.pendingRunId) {
        throw new Error(`benchmark phase already pending (${current.pendingRunId})`);
      }
      if (current.initialReadyAt == null) {
        throw new Error("benchmark initial-ready not recorded yet");
      }
      runCounter.current += 1;
      const runId = nextRunId(runCounter.current);
      const before = read();
      current.pendingRunId = runId;
      current.runs[runId] = {
        runId,
        phase,
        updateStartAt: performance.now(),
        updateCompleteAt: null,
        signatureBefore: before,
        signatureAfter: null,
      };
      mutate();
      const started = performance.now();
      const tick = () => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const run = current.runs[runId];
            if (!run || current.pendingRunId !== runId) {
              return;
            }
            const after = read();
            if (after !== before) {
              run.signatureAfter = after;
              run.updateCompleteAt = performance.now();
              current.pendingRunId = null;
              return;
            }
            if (performance.now() - started > 3000) {
              run.signatureAfter = after;
              run.error = "DOM unchanged";
              current.pendingRunId = null;
              return;
            }
            tick();
          });
        });
      };
      tick();
      return runId;
    };

    window.__KAMOD_BENCH__ = {
      protocolVersion: BENCH_PROTOCOL_VERSION,
      getSnapshot: () => snapshotRef.current ?? snapshot,
      triggerUpdate: (seed: number) =>
        begin(
          "update",
          () => readGeometry(kind),
          () => {
            setData(buildBenchSeries(pointCount, seed));
          },
        ),
      hoverPoint: () => hoverClientPoint(kind),
      triggerHover: () => begin("hover", readHover, () => dispatchPlotPointer(kind)),
      triggerKeyboard: () =>
        begin("keyboard", readHover, () => {
          const surface = document.querySelector("[data-kamod-chart-surface]");
          if (surface instanceof SVGElement) {
            surface.focus();
            surface.dispatchEvent(
              new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
            );
          }
        }),
      triggerResize: () =>
        begin("resize", readResize, () => {
          setWidth((current) =>
            current === BENCH_PLOT.width ? BENCH_RESIZE_WIDTH : BENCH_PLOT.width,
          );
        }),
    };

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const current = snapshotRef.current ?? snapshot;
        current.initialReadyAt = performance.now();
      });
    });

    return () => {
      delete window.__KAMOD_BENCH__;
      snapshotRef.current = null;
    };
  }, [kind, meta, pointCount]);

  const common = {
    data: kind === "bar" ? drawn : data,
    xKey: "t" as const,
    xScale: "time" as const,
    width,
    height: BENCH_PLOT.height,
    margin: BENCH_MARGIN,
    yDomain: shape.yDomain as [number, number],
    tooltip: true,
    showLegend: true,
    showGrid: false,
    animate: false,
    title: `Benchmark ${kind}`,
    description: `${pointCount} raw points, ${meta.drawnPoints} drawn`,
  };

  return (
    <div data-bench-library="kamod" data-bench-kind={kind}>
      {kind === "bar" ? (
        <BarChart
          {...common}
          data={drawn}
          series={[{ key: "a", label: "A", color: "var(--chart-1)" }]}
        />
      ) : null}
      {kind === "scatter" ? (
        <ScatterChart
          {...common}
          pointRadius={3}
          series={[{ key: "a", label: "A", color: "var(--chart-1)" }]}
        />
      ) : null}
      {kind === "stacked-line" ? (
        <LineChart
          {...common}
          stacked
          series={[
            { key: "a", label: "A", color: "var(--chart-1)" },
            { key: "c", label: "C", color: "var(--chart-2)" },
          ]}
        />
      ) : null}
      {kind === "line" ? (
        <LineChart
          {...common}
          series={[
            { key: "a", label: "A", color: "var(--chart-1)" },
            { key: "c", label: "C", color: "var(--chart-2)" },
          ]}
        />
      ) : null}
    </div>
  );
};

export const parseBenchmarkParams = (search: string) => {
  const params = new URLSearchParams(search);
  return {
    bench: parseKind(params.get("bench")),
    points: Math.max(1, Number(params.get("points") ?? "500") || 500),
  };
};
