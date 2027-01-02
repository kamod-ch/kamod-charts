import { median, p95 } from "./bench-measurement.mjs";
import {
  SCATTER_RENDERERS,
  SCATTER_SEED,
  expectedScatterPlot,
  scatterSelectionIndex,
} from "./scatter-comparison-scenario.mjs";

// Diagnostic targets proposed for this protocol, not existing product SLAs.
export const rendererTimingTargets = { update: 100, selection: 50 };
const near = (actual, expected) =>
  typeof actual === "number" && Number.isFinite(actual) && Math.abs(actual - expected) <= 0.5;
const duration = (phase) =>
  phase &&
  Number.isFinite(phase.ms) &&
  phase.ms > 0 &&
  Number.isFinite(phase.observedMs) &&
  phase.observedMs >= 0 &&
  phase.observedMs <= phase.ms;

export function validateRendererEvidence(evidence, renderer, points) {
  if (
    !evidence ||
    evidence.points !== points ||
    evidence.dpr !== 1 ||
    !Object.entries(expectedScatterPlot).every(([key, value]) => near(evidence.plot?.[key], value))
  ) {
    return "Wrong plot geometry, point count or DPR";
  }
  if (renderer === "kamod-svg") {
    if (evidence.svgMarks !== 2 * points || evidence.canvasMarks !== 0)
      return "Wrong SVG mark count";
  } else if (renderer === "kamod-canvas") {
    if (
      evidence.svgMarks !== 0 ||
      evidence.canvasMarks !== 2 * points ||
      evidence.canvasCount !== 2
    )
      return "Wrong Canvas probe mark count";
  } else {
    // ECharts evidence describes configured data + completed rendering, not its private scene graph.
    if (
      evidence.configuredMarks !== 2 * points ||
      evidence.dataParity !== true ||
      typeof evidence.version !== "string" ||
      !evidence.version
    )
      return "Wrong ECharts data configuration";
    if (
      renderer === "echarts-svg"
        ? !evidence.svgCount || evidence.canvasCount !== 0
        : !evidence.canvasCount
    )
      return "Wrong ECharts renderer";
  }
  return null;
}

export function evaluateRendererComparison(report) {
  const failures = [];
  const summaries = [];
  const { sizes, samplesRequested, warmup, runs } = report;
  if (
    !Array.isArray(sizes) ||
    !sizes.length ||
    new Set(sizes).size !== sizes.length ||
    !sizes.every((n) => Number.isSafeInteger(n) && n >= 2 && n <= 50_000) ||
    !Number.isSafeInteger(samplesRequested) ||
    samplesRequested < 2 ||
    samplesRequested > 100 ||
    !Number.isSafeInteger(warmup) ||
    warmup !== 2 ||
    !Array.isArray(runs) ||
    runs.length !== 2 ||
    runs[0]?.run !== 1 ||
    runs[1]?.run !== 2
  ) {
    return {
      status: "INCOMPLETE",
      failures: ["Missing or invalid two-run matrix"],
      summaries,
      timingCandidates: [],
      publicCanvasApproved: false,
    };
  }
  for (const run of runs) {
    if (
      !Array.isArray(run.scenarios) ||
      run.scenarios.length !== sizes.length * SCATTER_RENDERERS.length
    ) {
      failures.push(`Run ${run.run}: incomplete renderer matrix`);
      continue;
    }
    for (const points of sizes)
      for (const renderer of SCATTER_RENDERERS) {
        const label = `Run ${run.run}, ${renderer}, ${points}`;
        const matching = run.scenarios.filter(
          (s) => s.renderer === renderer && s.points === points,
        );
        if (matching.length !== 1) {
          failures.push(`${label}: missing or duplicate`);
          continue;
        }
        const scenario = matching[0];
        const evidenceError =
          validateRendererEvidence(scenario.initial, renderer, points) ??
          validateRendererEvidence(scenario.final, renderer, points);
        if (
          evidenceError ||
          scenario.error ||
          !Array.isArray(scenario.samples) ||
          scenario.samples.length !== samplesRequested
        ) {
          failures.push(`${label}: ${evidenceError ?? scenario.error ?? "wrong sample count"}`);
          continue;
        }
        if (
          !scenario.samples.every((sample, i) => {
            const seed = SCATTER_SEED + warmup + i + 1;
            return (
              sample?.seed === seed &&
              sample.index === scatterSelectionIndex(seed, points) &&
              sample.selection?.verified === true &&
              duration(sample.update) &&
              duration(sample.selection)
            );
          })
        ) {
          failures.push(`${label}: invalid timing, seed or selection evidence`);
          continue;
        }
        const phases = Object.fromEntries(
          Object.keys(rendererTimingTargets).map((phase) => [
            phase,
            {
              median: median(scenario.samples.map((row) => row[phase].ms)),
              p95: p95(scenario.samples.map((row) => row[phase].ms)),
              observedMedian: median(scenario.samples.map((row) => row[phase].observedMs)),
            },
          ]),
        );
        summaries.push({ run: run.run, renderer, points, ...phases });
      }
  }
  if (report.errors?.length) failures.push(...report.errors.map(String));
  if (failures.length)
    return {
      status: "INCOMPLETE",
      failures,
      summaries,
      timingCandidates: [],
      publicCanvasApproved: false,
    };
  if (samplesRequested < 10)
    return {
      status: "SMOKE_ONLY",
      failures,
      summaries,
      timingCandidates: [],
      publicCanvasApproved: false,
    };
  const timingCandidates = [];
  for (const points of sizes)
    for (const [phase, targetMs] of Object.entries(rendererTimingTargets)) {
      const comparisons = runs.map(({ run }) => {
        const svg = summaries.find(
          (s) => s.run === run && s.renderer === "kamod-svg" && s.points === points,
        )[phase].p95;
        const canvas = summaries.find(
          (s) => s.run === run && s.renderer === "kamod-canvas" && s.points === points,
        )[phase].p95;
        return { run, svgP95: svg, canvasP95: canvas, improvement: (svg - canvas) / svg };
      });
      if (comparisons.every((c) => c.svgP95 > targetMs && c.improvement >= 0.25))
        timingCandidates.push({ points, phase, targetMs, comparisons });
    }
  return {
    status: timingCandidates.length ? "TIMING_CANDIDATE_REVIEW_REQUIRED" : "NO_TIMING_CASE",
    failures,
    summaries,
    timingCandidates,
    // No timings can establish mark-dominated cost, correctness, export or accessibility on their own.
    publicCanvasApproved: false,
  };
}
