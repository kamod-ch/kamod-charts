import { isFiniteDuration, median, p95 } from "./bench-measurement.mjs";

export const PUBLISHED_KINDS = ["line", "bar", "scatter"];
export const PUBLISHED_SIZES = [100, 2000, 10_000];
export const COMPARED_PHASES = ["navigation", "mount", "update", "hover", "keyboard", "resize"];
export const REQUIRED_PHASES = ["navigation", "mount", "update", "hover", "resize"];

const phaseValue = (sample, phase) => {
  if (phase === "memory") {
    return sample.memoryBytes;
  }
  return sample[`${phase}Ms`];
};

export const validPhaseSamples = (samples, phase) =>
  samples.filter((sample) => sample.warmup !== true && isFiniteDuration(phaseValue(sample, phase)));

export const summarizePhase = (samples, phase) => {
  const values = validPhaseSamples(samples, phase).map((sample) => phaseValue(sample, phase));
  return {
    count: values.length,
    median: median(values),
    p95: p95(values),
  };
};

const sameShape = (left, right) =>
  left != null &&
  right != null &&
  left.kind === right.kind &&
  left.rawPoints === right.rawPoints &&
  left.drawnPoints === right.drawnPoints &&
  left.seriesCount === right.seriesCount &&
  left.visibleMarks === right.visibleMarks &&
  JSON.stringify(left.seriesLabels) === JSON.stringify(right.seriesLabels) &&
  JSON.stringify(left.yDomain) === JSON.stringify(right.yDomain) &&
  left.animation === "off" &&
  right.animation === "off" &&
  left.tooltip === true &&
  right.tooltip === true &&
  left.plotWidth === right.plotWidth &&
  left.plotHeight === right.plotHeight;

/**
 * Rebuilds comparison rows from stored samples.
 * Missing durations stay null. They are never coerced to 0.
 */
export const evaluateComparison = (document) => {
  const required = document.samplesRequested;
  const failures = [];
  const rows = [];
  for (const kind of document.kinds ?? PUBLISHED_KINDS) {
    for (const points of document.sizes ?? PUBLISHED_SIZES) {
      const kamod = document.scenarios.find(
        (scenario) =>
          scenario.library === "kamod" && scenario.kind === kind && scenario.points === points,
      );
      const recharts = document.scenarios.find(
        (scenario) =>
          scenario.library === "recharts" && scenario.kind === kind && scenario.points === points,
      );
      if (!kamod || !recharts) {
        failures.push({ kind, points, phase: "scenario", message: "missing library scenario" });
        rows.push({
          kind,
          points,
          status: "missing",
          phases: {},
        });
        continue;
      }
      const equivalent = sameShape(kamod.meta, recharts.meta);
      const phases = {};
      for (const phase of COMPARED_PHASES) {
        const left = summarizePhase(kamod.samples ?? [], phase);
        const right = summarizePhase(recharts.samples ?? [], phase);
        const rechartsErrors = (recharts.samples ?? [])
          .filter((sample) => sample.warmup !== true)
          .map((sample) => sample.errors?.find((error) => error.phase === phase)?.message)
          .filter(Boolean);
        const notComparable =
          phase === "keyboard" &&
          left.count >= required &&
          right.count === 0 &&
          rechartsErrors.length > 0 &&
          rechartsErrors.every(
            (message) => message.includes("DOM unchanged") || message.includes("not comparable"),
          );
        if (!equivalent) {
          phases[phase] = { status: "not-equivalent", kamod: left, recharts: right };
          continue;
        }
        if (notComparable) {
          phases[phase] = {
            status: "not-comparable",
            reason: "Recharts does not move the selection from ArrowRight",
            kamod: left,
            recharts: right,
          };
          continue;
        }
        if (left.count < required || right.count < required) {
          phases[phase] = { status: "insufficient", kamod: left, recharts: right };
          if (REQUIRED_PHASES.includes(phase) && document.runClass !== "smoke") {
            failures.push({
              kind,
              points,
              phase,
              message: `kamod ${left.count}/${required}, recharts ${right.count}/${required}`,
            });
          }
          continue;
        }
        phases[phase] = { status: "compared", kamod: left, recharts: right };
      }
      const memory = {
        kamod: summarizePhase(kamod.samples ?? [], "memory"),
        recharts: summarizePhase(recharts.samples ?? [], "memory"),
        status: equivalent ? "informative" : "not-equivalent",
      };
      rows.push({
        kind,
        points,
        status: equivalent ? "equivalent" : "not-equivalent",
        rawPoints: kamod.meta?.rawPoints ?? null,
        drawnPoints: kamod.meta?.drawnPoints ?? null,
        visibleMarks: kamod.meta?.visibleMarks ?? null,
        phases,
        memory,
      });
    }
  }
  return { rows, failures };
};
