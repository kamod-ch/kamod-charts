#!/usr/bin/env node
/** Private renderer decision experiment. Run against the production browser fixture preview.
 * pnpm --filter @kamod-ch/charts-browser-fixture build
 * pnpm --filter @kamod-ch/charts-browser-fixture preview
 * pnpm bench:scatter-integrated
 */
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { cpus, platform } from "node:os";
import { median, p95 } from "./bench-measurement.mjs";

const url = process.env.KAMOD_BENCH_URL ?? "http://127.0.0.1:4173";
const samples = Number(process.env.KAMOD_SCATTER_SAMPLES ?? 12);
if (!Number.isSafeInteger(samples) || samples < 2 || samples > 100)
  throw new Error("KAMOD_SCATTER_SAMPLES must be 2–100");
const sizes = [2_000, 10_000];
if (process.env.KAMOD_SCATTER_50K === "1") sizes.push(50_000);
const output = process.env.KAMOD_SCATTER_REPORT ?? "tmp/scatter-integrated.raw.json";
const report = {
  generatedAt: new Date().toISOString(),
  hardware: { cpu: cpus()[0]?.model, platform: platform() },
  samples,
  seriesCount: 2,
  protocol:
    "actual ScatterChart; same rows, geometry, candidates, axes and tooltip; 2 rAF after observable change; 2 independent browser contexts; alternate renderers; excludes GPU paint guarantees",
  runs: [],
};

const readMarks = (page) =>
  page.evaluate(() => {
    const svgMarks = document.querySelectorAll("[data-kamod-chart-scatter-series] > circle").length;
    const canvasMarks = [...document.querySelectorAll("[data-probe-painted]")].reduce(
      (sum, canvas) => sum + Number(canvas.getAttribute("data-probe-painted")),
      0,
    );
    return { svgMarks, canvasMarks, total: svgMarks + canvasMarks };
  });

const measure = (page, phase, fraction = 0.5) =>
  page.evaluate(
    async ({ phase, fraction }) => {
      const root = document.querySelector("[data-probe-renderer]");
      const surface = document.querySelector("[data-kamod-chart-surface]");
      const button = document.querySelector('[data-testid="scatter-probe-update"]');
      if (!root || !(surface instanceof SVGSVGElement) || !(button instanceof HTMLButtonElement))
        throw new Error("Missing integrated scatter fixture");
      const attribute = phase === "update" ? "data-probe-seed" : "data-probe-selection";
      const before = root.getAttribute(attribute);
      const rect = surface.getBoundingClientRect();
      const view = surface.viewBox.baseVal;
      const plotX = Number(surface.getAttribute("data-kamod-plot-x"));
      const plotY = Number(surface.getAttribute("data-kamod-plot-y"));
      const plotWidth = Number(surface.getAttribute("data-kamod-plot-width"));
      const plotHeight = Number(surface.getAttribute("data-kamod-plot-height"));
      const started = performance.now();
      if (phase === "update") button.click();
      else
        surface.dispatchEvent(
          new PointerEvent("pointermove", {
            bubbles: true,
            pointerType: "mouse",
            pointerId: 1,
            clientX: rect.left + ((plotX + plotWidth * fraction) * rect.width) / view.width,
            clientY: rect.top + ((plotY + plotHeight * 0.5) * rect.height) / view.height,
          }),
        );
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      while (
        root.getAttribute(attribute) === before ||
        (phase === "selection" && !document.querySelector("[data-kamod-chart-tooltip]"))
      ) {
        if (performance.now() - started > 5000)
          throw new Error(`${phase} did not produce a visible change`);
        await frame();
      }
      const commitObservedMs = performance.now() - started;
      await frame();
      await frame();
      return {
        durationMs: performance.now() - started,
        commitObservedMs,
        value: root.getAttribute(attribute),
      };
    },
    { phase, fraction },
  );

const browser = await chromium.launch();
try {
  report.browser = browser.version();
  for (let run = 0; run < 2; run += 1) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    const results = [];
    try {
      const page = await context.newPage();
      for (const size of sizes) {
        const order = run === 0 ? ["svg", "canvas"] : ["canvas", "svg"];
        for (const renderer of order) {
          await page.goto(`${url}/?page=scatter-integrated&renderer=${renderer}&points=${size}`);
          await page.waitForSelector("[data-kamod-chart-surface]");
          if (renderer === "canvas") await page.waitForSelector("[data-probe-painted]");
          const marks = await readMarks(page);
          if (
            marks.total !== size * 2 ||
            (renderer === "svg" ? marks.canvasMarks !== 0 : marks.svgMarks !== 0)
          )
            throw new Error(`Unexpected ${renderer} mark count ${JSON.stringify(marks)}`);
          const rows = [];
          for (let index = -1; index < samples; index += 1) {
            const update = await measure(page, "update");
            const selection = await measure(page, "selection", index % 2 === 0 ? 0.25 : 0.75);
            if (index >= 0) rows.push({ update, selection });
          }
          const aggregate = (phase) => ({
            median: median(rows.map((row) => row[phase].durationMs)),
            p95: p95(rows.map((row) => row[phase].durationMs)),
            commitMedian: median(rows.map((row) => row[phase].commitObservedMs)),
          });
          results.push({
            renderer,
            size,
            marks,
            update: aggregate("update"),
            selection: aggregate("selection"),
            rows,
          });
          console.log(
            JSON.stringify({
              run: run + 1,
              renderer,
              size,
              update: aggregate("update"),
              selection: aggregate("selection"),
            }),
          );
        }
      }
    } finally {
      await context.close();
    }
    report.runs.push(results);
  }
  // A timing gain alone cannot authorize release: attribution, parity, export, accessibility
  // and DPR still need inspection. The report is evidence, never an automatic GO decision.
  report.decision = "REVIEW_REQUIRED";
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
} finally {
  await browser.close();
}
