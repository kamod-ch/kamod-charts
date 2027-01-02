import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateRendererComparison,
  validateRendererEvidence,
} from "./renderer-comparison-evaluate.mjs";
import {
  SCATTER_SEED,
  SCATTER_RENDERERS,
  expectedScatterPlot,
  scatterSelectionIndex,
  scatterRows,
  echartsScatterSeries,
  echartsScatterDataParity,
} from "./scatter-comparison-scenario.mjs";
const points = 2_000;
const evidence = (renderer) => ({
  points,
  dpr: 1,
  plot: expectedScatterPlot,
  svgMarks: renderer === "kamod-svg" ? points * 2 : 0,
  canvasMarks: renderer === "kamod-canvas" ? points * 2 : 0,
  canvasCount: renderer === "kamod-canvas" ? 2 : renderer === "echarts-canvas" ? 1 : 0,
  svgCount: renderer.endsWith("-svg") ? 1 : 0,
  configuredMarks: points * 2,
  dataParity: true,
  version: "fixture",
});
function report(samplesRequested = 12) {
  return {
    sizes: [points],
    samplesRequested,
    warmup: 2,
    errors: [],
    runs: [1, 2].map((run) => ({
      run,
      scenarios: SCATTER_RENDERERS.map((renderer) => ({
        renderer,
        points,
        initial: evidence(renderer),
        final: evidence(renderer),
        samples: Array.from({ length: samplesRequested }, (_, i) => {
          const seed = SCATTER_SEED + 3 + i;
          return {
            seed,
            index: scatterSelectionIndex(seed, points),
            update: { ms: renderer === "kamod-svg" ? 200 : 100, observedMs: 10 },
            selection: { ms: 40, observedMs: 5, verified: true },
          };
        }),
      })),
    })),
  };
}
test("renderer comparison checks real shape evidence, mark counts and ECharts input parity", () => {
  assert.equal(validateRendererEvidence(evidence("kamod-svg"), "kamod-svg", points), null);
  assert.match(
    validateRendererEvidence(
      { ...evidence("kamod-canvas"), canvasMarks: 0 },
      "kamod-canvas",
      points,
    ),
    /mark count/,
  );
  assert.match(
    validateRendererEvidence(
      { ...evidence("echarts-svg"), dataParity: false },
      "echarts-svg",
      points,
    ),
    /configuration/,
  );
  assert.match(
    validateRendererEvidence(
      { ...evidence("kamod-svg"), plot: { ...expectedScatterPlot, width: 700 } },
      "kamod-svg",
      points,
    ),
    /geometry/,
  );
});
test("only repeated missed-target timing gains qualify for manual review, never automatic public Canvas", () => {
  const evaluation = evaluateRendererComparison(report());
  assert.equal(evaluation.status, "TIMING_CANDIDATE_REVIEW_REQUIRED");
  assert.equal(evaluation.timingCandidates.length, 1);
  assert.equal(evaluation.publicCanvasApproved, false);
  const inconsistent = report();
  inconsistent.runs[1].scenarios[0].samples.forEach((sample) => {
    sample.update.ms = 101;
  });
  assert.equal(evaluateRendererComparison(inconsistent).status, "NO_TIMING_CASE");
});
test("missing modes, wrong selection, short runs and failed samples cannot become a release claim", () => {
  assert.equal(evaluateRendererComparison(report(2)).status, "SMOKE_ONLY");
  const missing = report();
  missing.runs[0].scenarios.pop();
  assert.equal(evaluateRendererComparison(missing).status, "INCOMPLETE");
  const wrong = report();
  wrong.runs[0].scenarios[0].samples[0].index = 0;
  assert.equal(evaluateRendererComparison(wrong).status, "INCOMPLETE");
  const invalid = report();
  invalid.runs[1].scenarios[1].samples[0].update.ms = NaN;
  assert.equal(evaluateRendererComparison(invalid).status, "INCOMPLETE");
  const error = report();
  error.errors.push("browser crash");
  assert.equal(evaluateRendererComparison(error).status, "INCOMPLETE");
});

test("both ECharts modes receive all deterministic input rows, with dense rendering shortcuts disabled", () => {
  const seed = 103;
  const series = echartsScatterSeries(scatterRows(points, seed));
  assert.equal(echartsScatterDataParity(series, points, seed), true);
  assert.equal(echartsScatterDataParity(series, points, seed + 1), false);
  for (const entry of series) {
    assert.equal(entry.data.length, points);
    assert.equal(entry.symbolSize, 6);
    assert.equal(entry.progressive, 0);
    assert.equal(entry.large, false);
    assert.equal(entry.animation, false);
  }
  series[0].data.pop();
  assert.equal(echartsScatterDataParity(series, points, seed), false);
});
