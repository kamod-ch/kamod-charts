/** Four-way dense scatter benchmark. Private, isolated fixtures; no new runtime dependencies. */
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { access, mkdir, open, readFile, readdir, writeFile } from "node:fs/promises";
import { cpus, platform, release, totalmem } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
  SCATTER_RENDERERS,
  SCATTER_SEED,
  SCATTER_SIZES,
  scatterRows,
  scatterSelectionIndex,
  scatterTooltipText,
} from "./scatter-comparison-scenario.mjs";
import {
  evaluateRendererComparison,
  validateRendererEvidence,
} from "./renderer-comparison-evaluate.mjs";
import { formatMs } from "./bench-measurement.mjs";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "packages/browser-fixture/dist");
const origin = "http://scatter-bench.invalid";
const smoke = process.env.KAMOD_RENDERER_SMOKE === "1";
const samplesRequested = smoke ? 2 : Number(process.env.KAMOD_RENDERER_SAMPLES ?? 12);
if (!Number.isSafeInteger(samplesRequested) || samplesRequested < 2 || samplesRequested > 100)
  throw new Error("KAMOD_RENDERER_SAMPLES must be 2–100");
const sizes = smoke ? [100] : [...SCATTER_SIZES];
if (!smoke && process.env.KAMOD_RENDERER_50K === "1") sizes.push(50_000);
const warmup = 2;
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const output = resolve(
  process.env.KAMOD_RENDERER_REPORT ??
    join(root, "tmp", `renderer-comparison-${timestamp}.raw.json`),
);
if (!output.endsWith(".json")) throw new Error("KAMOD_RENDERER_REPORT must end in .json");
const artifact = process.env.KAMOD_ECHARTS_DIST;
const report = {
  protocolVersion: 1,
  generatedAt: new Date().toISOString(),
  samplesRequested,
  warmup,
  sizes,
  runClass: samplesRequested < 10 ? "smoke" : "baseline",
  hardware: {
    cpu: cpus()[0]?.model,
    cores: cpus().length,
    memoryBytes: totalmem(),
    platform: `${platform()} ${release()}`,
  },
  environment: {
    node: process.version,
    viewport: { width: 1280, height: 720 },
    dpr: 1,
    colorScheme: "light",
    timezone: "UTC",
    reducedMotion: "reduce",
  },
  versions: {},
  protocol: [
    "Two independent Chromium contexts with opposite scenario order; warmup=2 per scenario, same seed schedule.",
    "Full-detail two-series scatter, fixed axes/plot extent, circle radius 3px, no legend/grid, animation or progressive/large-mode rendering.",
    "Data replacement includes generation and library-specific preparation. Controlled first-series selection includes tooltip and emphasis; not pointer hit testing.",
    "Observe seed or exact tooltip index/text change, then two requestAnimationFrames. Wall-clock browser observation, not GPU timing or a frame-rate guarantee.",
    "ECharts evidence verifies configuration, data parity and finished event, not internal painted mark count. SVG/Canvas mark counts for Kamod come from the actual fixture.",
    "All requests fulfilled locally with cache disabled by Playwright routing; no CDN or remote requests. No bundle-size comparison with the full ECharts artifact.",
    "Optional profiling traces are separate from timed samples. Public Canvas remains review-gated.",
  ],
  runs: [],
  errors: [],
  traces: [],
};
let browser;

const mime = (path) =>
  path.endsWith(".html") ? "text/html" : path.endsWith(".css") ? "text/css" : "text/javascript";
const contextOptions = {
  viewport: report.environment.viewport,
  deviceScaleFactor: 1,
  colorScheme: "light",
  timezoneId: "UTC",
  locale: "en-US",
  serviceWorkers: "block",
  reducedMotion: "reduce",
};
async function isolatedContext(browser) {
  const context = await browser.newContext(contextOptions);
  const localFiles = new Map([
    ["/", join(dist, "index.html")],
    ["/echarts/", join(root, "scripts/echarts-bench/index.html")],
    ["/echarts/fixture.mjs", join(root, "scripts/echarts-bench/fixture.mjs")],
    ["/echarts/echarts.min.js", resolve(artifact)],
    ["/shared/bench-series.mjs", join(root, "scripts/bench-series.mjs")],
    [
      "/shared/scatter-comparison-scenario.mjs",
      join(root, "scripts/scatter-comparison-scenario.mjs"),
    ],
  ]);
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const path =
      localFiles.get(url.pathname) ??
      (/^\/assets\/[A-Za-z0-9_.-]+\.(?:js|css)$/.test(url.pathname)
        ? join(dist, url.pathname)
        : null);
    if (!path) return route.abort();
    return route.fulfill({ path, contentType: mime(path) });
  });
  return context;
}

const scenarioUrl = (renderer, points) => {
  const [library, mode] = renderer.split("-");
  const params = new URLSearchParams({
    renderer: mode,
    points: String(points),
    protocol: "comparison",
  });
  if (library === "kamod") params.set("page", "scatter-integrated");
  return `${origin}${library === "echarts" ? "/echarts/" : "/"}?${params}`;
};
const settle = (page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
const readEvidence = (page) =>
  page.evaluate(() => {
    const root = document.querySelector("[data-probe-comparison]");
    const svg = document.querySelector("[data-kamod-chart-surface]");
    const canvases = [...document.querySelectorAll("[data-probe-painted]")];
    const specific = window.__ECHARTS_PROBE__?.read?.() ?? {
      plot: Object.fromEntries(
        ["x", "y", "width", "height"].map((key) => [
          key,
          Number(svg?.getAttribute(`data-kamod-plot-${key}`)),
        ]),
      ),
    };
    return {
      ...specific,
      points: Number(root?.getAttribute("data-probe-points")),
      dpr: devicePixelRatio,
      svgMarks: document.querySelectorAll("[data-kamod-chart-scatter-series] > circle").length,
      canvasMarks: canvases.reduce(
        (sum, c) => sum + Number(c.getAttribute("data-probe-painted")),
        0,
      ),
      canvasCount: document.querySelectorAll("canvas").length,
      svgCount: document.querySelectorAll("svg").length,
    };
  });
async function loadScenario(page, renderer, points) {
  await page.goto(scenarioUrl(renderer, points), { waitUntil: "load", timeout: 30_000 });
  await page.waitForFunction(
    (seed) =>
      document.querySelector("[data-probe-comparison]")?.getAttribute("data-probe-seed") ===
      String(seed),
    SCATTER_SEED,
    { timeout: 30_000 },
  );
  await settle(page);
  const evidence = await readEvidence(page);
  const error = validateRendererEvidence(evidence, renderer, points);
  if (error) throw new Error(error + ": " + JSON.stringify(evidence));
  return evidence;
}
async function measure(page, phase, seed, points, renderer, profile = false) {
  const index = scatterSelectionIndex(seed, points);
  // The exact selected value is computed outside the timed page work.
  const tooltipText =
    phase === "selection" ? scatterTooltipText(index, scatterRows(points, seed)[index].a) : "";
  return page.evaluate(
    async ({ phase, seed, index, tooltipText, renderer, profile }) => {
      const root = document.querySelector("[data-probe-comparison]");
      const button = root?.querySelector(
        `[data-testid="scatter-probe-${phase === "update" ? "update" : "select"}"]`,
      );
      if (!(button instanceof HTMLButtonElement) || button.disabled)
        throw new Error("Fixture not ready");
      const expected = String(phase === "update" ? seed : index);
      const attribute = phase === "update" ? "data-probe-seed" : "data-probe-selection";
      if (root.getAttribute(attribute) === expected)
        throw new Error("Expected changed state, not a no-op");
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      const observed = () => {
        if (root.getAttribute(attribute) !== expected) return false;
        if (phase === "update") return root.getAttribute("data-probe-selection") === "none";
        const tooltip = document.querySelector(`[data-probe-tooltip-index="${expected}"]`);
        if (
          !tooltip ||
          tooltip.textContent !== tooltipText ||
          !tooltip.getClientRects().length ||
          getComputedStyle(tooltip).visibility === "hidden"
        )
          return false;
        if (renderer === "kamod-svg")
          return !!document.querySelector(
            '[data-kamod-chart-scatter-series] circle[data-kamod-chart-active="true"]',
          );
        if (renderer === "kamod-canvas")
          return !!document.querySelector(`[data-probe-active="${expected}"]`);
        return true;
      };
      if (profile) performance.mark(`scatter-${phase}-start`);
      const start = performance.now();
      button.click();
      let timeout;
      try {
        return await Promise.race([
          (async () => {
            while (!observed()) await frame();
            const observedMs = performance.now() - start;
            await frame();
            await frame();
            if (!observed()) throw new Error("Observed state did not persist through completion");
            const ms = performance.now() - start;
            if (profile) performance.mark(`scatter-${phase}-end`);
            return { ms, observedMs, verified: true };
          })(),
          new Promise((_, reject) => {
            timeout = setTimeout(() => reject(new Error(`Timeout: ${phase}`)), 15_000);
          }),
        ]);
      } finally {
        clearTimeout(timeout);
      }
    },
    { phase, seed, index, tooltipText, renderer, profile },
  );
}

async function captureProfile(page, renderer, points, path) {
  await loadScenario(page, renderer, points);
  const session = await page.context().newCDPSession(page);
  const completion = new Promise((resolve) => session.once("Tracing.tracingComplete", resolve));
  await session.send("Tracing.start", {
    categories:
      "devtools.timeline,blink.user_timing,v8.execute,disabled-by-default-devtools.timeline.frame",
    transferMode: "ReturnAsStream",
  });
  let phaseError;
  try {
    await measure(page, "update", SCATTER_SEED + 1, points, renderer, true);
    await measure(page, "selection", SCATTER_SEED + 1, points, renderer, true);
  } catch (error) {
    phaseError = error;
  }
  try {
    await session.send("Tracing.end");
    const result = await completion;
    if (!result.stream) throw new Error("Missing Chromium trace stream");
    const file = await open(path, "w");
    try {
      for (;;) {
        const chunk = await session.send("IO.read", { handle: result.stream });
        await file.write(Buffer.from(chunk.data, chunk.base64Encoded ? "base64" : "utf8"));
        if (chunk.eof) break;
      }
    } finally {
      await file.close();
      await session.send("IO.close", { handle: result.stream });
    }
  } finally {
    await session.detach();
  }
  if (phaseError) throw phaseError;
}
try {
  try {
    report.commit = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    report.dirty = !!execFileSync("git", ["status", "--porcelain"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
  } catch (error) {
    report.commit = null;
    report.dirty = null;
    report.errors.push(
      `Source metadata unavailable: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  report.versions.kamod = JSON.parse(
    await readFile(join(root, "packages/core/package.json"), "utf8"),
  ).version;
  await access(join(dist, "index.html"));
  const fixtureHash = createHash("sha256");
  for (const file of [
    "index.html",
    ...(await readdir(join(dist, "assets"))).sort().map((name) => `assets/${name}`),
  ]) {
    fixtureHash.update(file);
    fixtureHash.update(await readFile(join(dist, file)));
  }
  report.kamodFixtureSha256 = fixtureHash.digest("hex");
  if (!artifact)
    throw new Error(
      "Set KAMOD_ECHARTS_DIST to a local, trusted ECharts dist/echarts.min.js; see docs/performance/renderer-comparison.md",
    );
  report.echartsArtifactSha256 = createHash("sha256")
    .update(await readFile(resolve(artifact)))
    .digest("hex");
  browser = await chromium.launch();
  report.browser = { name: "chromium", version: browser.version() };
  for (let i = 0; i < 2; i++) {
    const run = { run: i + 1, scenarios: [] };
    report.runs.push(run);
    const context = await isolatedContext(browser);
    try {
      const order = sizes.flatMap((points) =>
        SCATTER_RENDERERS.map((renderer) => ({ points, renderer })),
      );
      if (i === 1) order.reverse();
      for (const { points, renderer } of order) {
        const scenario = { points, renderer, samples: [] };
        run.scenarios.push(scenario);
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        try {
          scenario.initial = await loadScenario(page, renderer, points);
          if (renderer.startsWith("echarts")) {
            const version = scenario.initial.version;
            if (report.versions.echarts && report.versions.echarts !== version)
              throw new Error("ECharts version changed");
            report.versions.echarts = version;
          }
          for (let sample = 0; sample < warmup + samplesRequested; sample++) {
            const seed = SCATTER_SEED + sample + 1;
            const update = await measure(page, "update", seed, points, renderer);
            const selection = await measure(page, "selection", seed, points, renderer);
            if (sample >= warmup)
              scenario.samples.push({
                seed,
                index: scatterSelectionIndex(seed, points),
                update,
                selection,
              });
          }
          scenario.final = await readEvidence(page);
          const error = validateRendererEvidence(scenario.final, renderer, points);
          if (error || errors.length) throw new Error(error ?? errors.join("; "));
          console.log(
            `Run ${run.run}: ${renderer}, ${points} rows, ${scenario.samples.length} samples`,
          );
        } catch (error) {
          scenario.error = error instanceof Error ? error.message : String(error);
          console.error(scenario.error);
        } finally {
          await page.close();
        }
      }
    } finally {
      await context.close();
    }
  }
  if (process.env.KAMOD_RENDERER_TRACE === "1") {
    const context = await isolatedContext(browser);
    await mkdir(dirname(output), { recursive: true });
    try {
      for (const renderer of ["kamod-svg", "kamod-canvas"]) {
        const page = await context.newPage();
        const points = sizes.at(-1);
        const tracePath = output.replace(/(?:\.raw)?\.json$/, "") + `.${renderer}.trace.json`;
        try {
          await captureProfile(page, renderer, points, tracePath);
          report.traces.push({ renderer, points, path: tracePath });
        } catch (error) {
          report.errors.push(`Profile ${renderer}: ${String(error)}`);
        } finally {
          await page.close();
        }
      }
    } finally {
      await context.close();
    }
  }
} catch (error) {
  report.errors.push(error instanceof Error ? error.message : String(error));
} finally {
  if (browser) {
    try {
      await browser.close();
    } catch (error) {
      report.errors.push(`Browser close: ${String(error)}`);
    }
  }
  report.evaluation = evaluateRendererComparison(report);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  const markdown = [
    "# Dense scatter renderer comparison",
    "",
    `Status: **${report.evaluation.status}**. Public Canvas is not approved by timing results.`,
    "",
    "| Run | Renderer | Rows/series | Update p50 | Update p95 | Selection p50 | Selection p95 |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: |",
    ...report.evaluation.summaries.map(
      (s) =>
        `| ${s.run} | ${s.renderer} | ${s.points} | ${formatMs(s.update.median)} ms | ${formatMs(s.update.p95)} ms | ${formatMs(s.selection.median)} ms | ${formatMs(s.selection.p95)} ms |`,
    ),
    "",
    ...report.protocol.map((note) => `- ${note}`),
    "",
    ...[...new Set([...report.errors, ...report.evaluation.failures])].map(
      (error) => `- Incomplete: ${error.split("\n")[0]}`,
    ),
    "",
    `Raw report: ${output.split("/").at(-1)}`,
    "",
  ];
  await writeFile(output.replace(/(?:\.raw)?\.json$/, ".md"), markdown.join("\n"));
  console.log(`Wrote ${output}; ${report.evaluation.status}`);
  if (report.evaluation.status === "INCOMPLETE") process.exitCode = 1;
}
