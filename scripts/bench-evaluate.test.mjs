import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateComparison } from "./bench-evaluate.mjs";
import { buildBenchSeries, benchScenarioShape } from "./bench-series.mjs";

const shape = (kind, points) => ({
  ...benchScenarioShape(kind, points),
  animation: "off",
  tooltip: true,
  plotWidth: 960,
  plotHeight: 320,
});

const sample = (seed, values, errors = []) => ({
  warmup: false,
  updateSeed: seed,
  navigationMs: values.navigationMs ?? null,
  mountMs: values.mountMs ?? null,
  updateMs: values.updateMs ?? null,
  hoverMs: values.hoverMs ?? null,
  keyboardMs: values.keyboardMs ?? null,
  resizeMs: values.resizeMs ?? null,
  memoryBytes: values.memoryBytes ?? null,
  errors,
});

const filled = (offset) =>
  sample(1000 + offset, {
    navigationMs: 10 + offset,
    mountMs: 20 + offset,
    updateMs: 5 + offset,
    hoverMs: 4 + offset,
    keyboardMs: 3 + offset,
    resizeMs: 6 + offset,
    memoryBytes: 1000 + offset,
  });

describe("comparison evaluation", () => {
  it("keeps a missing duration null instead of zero", () => {
    const kamod = Array.from({ length: 30 }, (_, index) => filled(index));
    kamod[0] = sample(1000, {
      navigationMs: null,
      mountMs: 20,
      updateMs: 5,
      hoverMs: 4,
      resizeMs: 6,
    });
    const document = {
      runClass: "baseline",
      samplesRequested: 30,
      kinds: ["line"],
      sizes: [100],
      scenarios: [
        { library: "kamod", kind: "line", points: 100, meta: shape("line", 100), samples: kamod },
        {
          library: "recharts",
          kind: "line",
          points: 100,
          meta: shape("line", 100),
          samples: Array.from({ length: 30 }, (_, index) => filled(index)),
        },
      ],
    };
    const result = evaluateComparison(document);
    assert.equal(result.rows[0].phases.navigation.status, "insufficient");
    assert.equal(result.rows[0].phases.navigation.kamod.median === 0, false);
    assert.ok(result.failures.some((failure) => failure.phase === "navigation"));
  });

  it("does not compare cases whose drawn marks differ", () => {
    const meta = shape("bar", 100);
    const other = {
      ...meta,
      drawnPoints: meta.drawnPoints + 1,
      visibleMarks: meta.visibleMarks + 1,
    };
    const document = {
      runClass: "baseline",
      samplesRequested: 1,
      kinds: ["bar"],
      sizes: [100],
      scenarios: [
        { library: "kamod", kind: "bar", points: 100, meta, samples: [filled(0)] },
        { library: "recharts", kind: "bar", points: 100, meta: other, samples: [filled(1)] },
      ],
    };
    const result = evaluateComparison(document);
    assert.equal(result.rows[0].status, "not-equivalent");
    assert.equal(result.rows[0].phases.update.status, "not-equivalent");
  });

  it("marks keyboard not comparable when Recharts leaves the DOM unchanged", () => {
    const samples = Array.from({ length: 30 }, (_, index) => filled(index));
    const recharts = samples.map((entry) => ({
      ...entry,
      keyboardMs: null,
      errors: [{ phase: "keyboard", message: "DOM unchanged" }],
    }));
    const document = {
      runClass: "baseline",
      samplesRequested: 30,
      kinds: ["line"],
      sizes: [100],
      scenarios: [
        { library: "kamod", kind: "line", points: 100, meta: shape("line", 100), samples },
        {
          library: "recharts",
          kind: "line",
          points: 100,
          meta: shape("line", 100),
          samples: recharts,
        },
      ],
    };
    const result = evaluateComparison(document);
    assert.equal(result.rows[0].phases.keyboard.status, "not-comparable");
    assert.equal(
      result.failures.some((failure) => failure.phase === "keyboard"),
      false,
    );
    assert.equal(result.rows[0].phases.update.status, "compared");
  });

  it("reproduces the same median from stored samples", () => {
    const samples = Array.from({ length: 30 }, (_, index) => filled(index));
    const first = evaluateComparison({
      runClass: "baseline",
      samplesRequested: 30,
      kinds: ["scatter"],
      sizes: [100],
      scenarios: [
        { library: "kamod", kind: "scatter", points: 100, meta: shape("scatter", 100), samples },
        { library: "recharts", kind: "scatter", points: 100, meta: shape("scatter", 100), samples },
      ],
    });
    const second = evaluateComparison(
      structuredClone({
        runClass: "baseline",
        samplesRequested: 30,
        kinds: ["scatter"],
        sizes: [100],
        scenarios: [
          { library: "kamod", kind: "scatter", points: 100, meta: shape("scatter", 100), samples },
          {
            library: "recharts",
            kind: "scatter",
            points: 100,
            meta: shape("scatter", 100),
            samples,
          },
        ],
      }),
    );
    assert.equal(first.rows[0].phases.mount.kamod.median, second.rows[0].phases.mount.kamod.median);
    assert.equal(first.failures.length, 0);
  });
});

describe("bench series", () => {
  it("is deterministic and reports raw bars separately from drawn bars", () => {
    const first = buildBenchSeries(100, 42);
    const second = buildBenchSeries(100, 42);
    assert.deepEqual(first, second);
    const bar = benchScenarioShape("bar", 10_000);
    assert.equal(bar.rawPoints, 10_000);
    assert.ok(bar.drawnPoints < bar.rawPoints);
    assert.equal(bar.visibleMarks, bar.drawnPoints);
  });
});
