import { spawn } from "node:child_process";
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { cpus, platform, release, totalmem } from "node:os";
import { copyFile, mkdir, readFile, writeFile, rm, access } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { evaluateComparison } from "./bench-evaluate.mjs";
import { formatMs } from "./bench-measurement.mjs";
import {
  assertGraphIncludesImports,
  collectScenarioGraph,
  compressionConfig,
  deltaFromBaseline,
  sumCompressed,
} from "./consumer-bundle-graph.mjs";
import { PUBLISHED_KINDS, PUBLISHED_SIZES } from "./bench-evaluate.mjs";

const root = resolve(import.meta.dirname, "..");
const smoke = process.env.KAMOD_BENCH_SMOKE === "1";
const samplesRequested = smoke ? 2 : Number(process.env.KAMOD_BENCH_SAMPLES ?? 30);
const warmup = 1;
const runClass = smoke ? "smoke" : "baseline";
const kamodPort = 4181;
const rechartsPort = 4182;
const children = [];

const stopChildren = () => {
  for (const child of children) {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill("SIGTERM");
    }
  }
};
process.on("exit", stopChildren);
process.on("SIGINT", () => {
  stopChildren();
  process.exit(1);
});

const work = await mkdirTemp();
let rechartsError = null;
try {
  await preservePriorReport();
  const versions = { kamod: await readJsonVersion(join(root, "packages/core/package.json")) };
  const kamodBundles = await measureKamodBundles(work);
  let rechartsBundles = null;
  let rechartsRoot = null;
  try {
    const installed = await installRecharts(work);
    versions.react = await readJsonVersion(join(installed, "node_modules/react/package.json"));
    versions.reactDom = await readJsonVersion(
      join(installed, "node_modules/react-dom/package.json"),
    );
    versions.recharts = await readJsonVersion(
      join(installed, "node_modules/recharts/package.json"),
    );
    versions.vite = await readJsonVersion(join(installed, "node_modules/vite/package.json"));
    if (versions.recharts !== "3.11.3") {
      throw new Error(`expected recharts 3.11.3, installed ${versions.recharts}`);
    }
    rechartsBundles = await measureLibraryBundles(installed, "recharts");
    await buildRechartsPreview(installed);
    rechartsRoot = installed;
  } catch (error) {
    rechartsError = error instanceof Error ? error.message : String(error);
    console.error(rechartsError);
  }

  await buildKamodFixture();
  const kamodUrl = await preview(
    "pnpm",
    [
      "--filter",
      "@kamod-ch/charts-browser-fixture",
      "exec",
      "vite",
      "preview",
      "--port",
      String(kamodPort),
      "--strictPort",
      "--host",
      "127.0.0.1",
    ],
    root,
    kamodPort,
  );
  const rechartsUrl = rechartsRoot
    ? await preview(
        process.execPath,
        [
          join(rechartsRoot, "node_modules/vite/bin/vite.js"),
          "preview",
          "--outDir",
          "dist-preview",
          "--port",
          String(rechartsPort),
          "--strictPort",
          "--host",
          "127.0.0.1",
        ],
        rechartsRoot,
        rechartsPort,
      )
    : null;

  const browser = await chromium.launch({ args: ["--enable-precise-memory-info"] });
  const browserVersion = browser.version();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const scenarios = [];
  for (const kind of PUBLISHED_KINDS) {
    for (const points of PUBLISHED_SIZES) {
      scenarios.push(emptyScenario("kamod", kind, points));
      scenarios.push(emptyScenario("recharts", kind, points));
    }
  }

  const iterations = warmup + samplesRequested;
  for (let index = 0; index < iterations; index += 1) {
    const libraries = index % 2 === 0 ? ["kamod", "recharts"] : ["recharts", "kamod"];
    for (const library of libraries) {
      if (library === "recharts" && !rechartsUrl) {
        continue;
      }
      for (const kind of PUBLISHED_KINDS) {
        for (const points of PUBLISHED_SIZES) {
          const scenario = scenarios.find(
            (entry) => entry.library === library && entry.kind === kind && entry.points === points,
          );
          const url = `${library === "kamod" ? kamodUrl : rechartsUrl}/?page=bench&bench=${kind}&points=${points}`;
          console.log(`${runClass} ${library} ${kind} ${points} sample ${index - warmup}`);
          const measured = await measurePage(page, url, 1000 + index);
          measured.warmup = index < warmup;
          measured.updateSeed = 1000 + index;
          if (!scenario.meta && measured.meta) {
            scenario.meta = measured.meta;
          }
          scenario.samples.push(measured);
        }
      }
    }
  }
  await browser.close();

  const document = {
    runClass,
    samplesRequested,
    warmup,
    generatedAt: new Date().toISOString(),
    commit: execSync("git rev-parse HEAD", { cwd: root, encoding: "utf8" }).trim(),
    hardware: {
      cpu: cpus()[0]?.model ?? "unknown",
      cores: cpus().length,
      memoryBytes: totalmem(),
      platform: `${platform()} ${release()}`,
    },
    browser: { name: "chromium", version: browserVersion },
    versions,
    rechartsError,
    setup: setupNotes(),
    kinds: PUBLISHED_KINDS,
    sizes: PUBLISHED_SIZES,
    bundles: { kamod: kamodBundles, recharts: rechartsBundles, compression: compressionConfig },
    scenarios,
  };
  const evaluation = evaluateComparison(document);
  document.evaluation = evaluation;
  await writeReport(document, evaluation);
  if (rechartsError || (runClass === "baseline" && evaluation.failures.length > 0)) {
    process.exitCode = 1;
  }
} finally {
  stopChildren();
  await rm(work, { recursive: true, force: true });
}

function emptyScenario(library, kind, points) {
  return { library, kind, points, meta: null, samples: [] };
}

function setupNotes() {
  return [
    "React and Recharts are installed in a temporary project outside this repository.",
    "The repository does not depend on react, react-dom, or recharts.",
    "Both pages share scripts/bench-series.mjs, plot 960×320, margin 16/16/32/48, tooltip on, animation off, and the same y domain.",
    "Line charts draw series A and C as strokes. Recharts dots are off. Bars draw the shared stride subset and report raw and drawn counts. Scatter draws one circle per raw point.",
    "Axis tick strings are not compared. Kamod chart props have no public tick formatter, so the tick text may differ.",
    "Keyboard is compared only when ArrowRight changes both documents. An unchanged Recharts document is not-comparable, not a zero-duration sample.",
    "A sample ends at the first double requestAnimationFrame after the DOM signature changes. That is a commit observation, not GPU timing.",
    "Bundle rows use the task-10 method: independent minified Vite builds, tree-shaking, per-file gzip and brotli sums, delta against that library's empty app.",
  ];
}

async function measurePage(page, url, seed) {
  const errors = [];
  try {
    await page.goto(url, { waitUntil: "load", timeout: 30_000 });
    await page.waitForSelector("[data-bench-library]", { timeout: 15_000 });
    await page.waitForFunction(
      () => window.__KAMOD_BENCH__?.getSnapshot?.()?.initialReadyAt != null,
      null,
      { timeout: 20_000 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return blankSample(message);
  }

  const base = await page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const snapshot = window.__KAMOD_BENCH__?.getSnapshot?.();
    const navigationMs = navigation
      ? navigation.domContentLoadedEventEnd - navigation.fetchStart
      : null;
    const mountMs =
      snapshot?.initialReadyAt != null && snapshot.mountStartAt != null
        ? snapshot.initialReadyAt - snapshot.mountStartAt
        : null;
    return {
      navigationMs,
      mountMs,
      meta: snapshot?.meta ?? null,
      library: snapshot?.library ?? null,
    };
  });
  if (!isPositive(base.navigationMs)) {
    errors.push({ phase: "navigation", message: "missing or invalid navigation timing" });
    base.navigationMs = null;
  }
  if (!isDuration(base.mountMs)) {
    errors.push({ phase: "mount", message: "missing or invalid mount timing" });
    base.mountMs = null;
  }
  const memoryBytes = await readHeap(page);
  const phases = {};
  for (const phase of ["update", "hover", "keyboard", "resize"]) {
    phases[phase] = await runPhase(page, phase, seed);
    if (phases[phase].error) {
      errors.push({ phase, message: phases[phase].error });
    }
  }
  return {
    navigationMs: base.navigationMs,
    mountMs: base.mountMs,
    updateMs: phases.update.ms,
    hoverMs: phases.hover.ms,
    keyboardMs: phases.keyboard.ms,
    resizeMs: phases.resize.ms,
    memoryBytes,
    meta: base.meta,
    errors,
  };
}

function blankSample(message) {
  return {
    navigationMs: null,
    mountMs: null,
    updateMs: null,
    hoverMs: null,
    keyboardMs: null,
    resizeMs: null,
    memoryBytes: null,
    meta: null,
    errors: [{ phase: "scenario", message }],
  };
}

async function runPhase(page, phase, seed) {
  try {
    const started = await page.evaluate(
      ({ phaseName, updateSeed }) => {
        const bench = window.__KAMOD_BENCH__;
        if (!bench) {
          throw new Error("missing __KAMOD_BENCH__");
        }
        if (phaseName === "update") {
          return { runId: bench.triggerUpdate(updateSeed) };
        }
        if (phaseName === "hover") {
          const point = bench.hoverPoint?.() ?? null;
          return { runId: bench.triggerHover(), point };
        }
        if (phaseName === "keyboard") {
          return { runId: bench.triggerKeyboard() };
        }
        return { runId: bench.triggerResize() };
      },
      { phaseName: phase, updateSeed: seed },
    );
    const runId = started.runId;
    if (phase === "hover" && started.point) {
      await page.mouse.move(started.point.x, started.point.y);
    }
    await page.waitForFunction(
      (id) => {
        const run = window.__KAMOD_BENCH__?.getSnapshot?.()?.runs?.[id];
        return run != null && (run.updateCompleteAt != null || run.error);
      },
      runId,
      { timeout: 20_000 },
    );
    return page.evaluate((id) => {
      const run = window.__KAMOD_BENCH__.getSnapshot().runs[id];
      if (!run || run.error || run.updateCompleteAt == null || run.updateStartAt == null) {
        return { ms: null, error: run?.error ?? "missing phase timing" };
      }
      if (run.updateCompleteAt < run.updateStartAt) {
        return { ms: null, error: "complete precedes start" };
      }
      if (run.signatureAfter === run.signatureBefore) {
        return { ms: null, error: "DOM unchanged" };
      }
      return { ms: run.updateCompleteAt - run.updateStartAt, error: null };
    }, runId);
  } catch (error) {
    return { ms: null, error: error instanceof Error ? error.message : String(error) };
  }
}

async function readHeap(page) {
  try {
    const session = await page.context().newCDPSession(page);
    await session.send("Performance.enable");
    const payload = await session.send("Performance.getMetrics");
    await session.detach();
    const heap = payload.metrics.find((metric) => metric.name === "JSHeapUsedSize");
    return typeof heap?.value === "number" ? heap.value : null;
  } catch {
    return null;
  }
}

function isPositive(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isDuration(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

async function preservePriorReport() {
  const sourceMd = join(root, "docs/performance/browser-benchmarks.md");
  const sourceJson = join(root, "docs/performance/browser-benchmarks.raw.json");
  const destDir = join(root, "docs/performance/baseline");
  await mkdir(destDir, { recursive: true });
  const destMd = join(destDir, "informative-prior.md");
  try {
    await access(destMd);
  } catch {
    await copyFile(sourceMd, destMd);
    await copyFile(sourceJson, join(destDir, "informative-prior.raw.json"));
  }
}

async function writeReport(document, evaluation) {
  const directory = join(root, "docs/performance", runClass === "baseline" ? "baseline" : ".");
  await mkdir(directory, { recursive: true });
  const stem = runClass === "baseline" ? "pre-optimization" : "comparison-smoke";
  const jsonPath = join(directory, `${stem}.raw.json`);
  const mdPath = join(directory, `${stem}.md`);
  await writeFile(jsonPath, `${JSON.stringify(document, null, 2)}\n`);
  await writeFile(mdPath, renderMarkdown(document, evaluation, jsonPath));
  console.log(`wrote ${mdPath}`);
}

function renderMarkdown(document, evaluation, jsonPath) {
  const lines = [
    runClass === "smoke" ? "# Comparison smoke" : "# Pre-optimization comparison baseline",
    "",
    runClass === "smoke"
      ? "This is a short smoke run. It is not the published baseline."
      : "This file is the baseline saved before later performance changes.",
    "",
    ...document.setup.map((line) => `- ${line}`),
    "",
    `Commit \`${document.commit}\`. ${document.browser.name} ${document.browser.version}. ${document.hardware.cpu}, ${document.hardware.cores} cores, ${document.hardware.memoryBytes} bytes RAM, ${document.hardware.platform}.`,
    "",
    `Versions: kamod ${document.versions.kamod}, recharts ${document.versions.recharts ?? "not installed"}, react ${document.versions.react ?? "—"}, react-dom ${document.versions.reactDom ?? "—"}.`,
    "",
    document.rechartsError
      ? `Recharts setup failed: ${document.rechartsError}`
      : "Recharts 3.11.3 installed in a temporary project.",
    "",
    `Samples requested: ${document.samplesRequested} after ${document.warmup} warmup. Library order alternates each sample. Update seed is 1000 + sample index.`,
    "",
    "Reproduce the published baseline:",
    "",
    "```sh",
    "pnpm bench:comparison",
    "```",
    "",
    "Smoke:",
    "",
    "```sh",
    "KAMOD_BENCH_SMOKE=1 pnpm bench:comparison",
    "```",
    "",
    "Re-evaluate stored samples without browsing:",
    "",
    "```sh",
    `node -e "import { readFile } from 'node:fs/promises'; import { evaluateComparison } from './scripts/bench-evaluate.mjs'; const doc = JSON.parse(await readFile('${jsonPath}', 'utf8')); console.log(JSON.stringify(evaluateComparison(doc).rows, null, 2))"`,
    "```",
    "",
    "## Compared phases",
    "",
    "Median milliseconds. A dash is missing data, not zero. Keyboard is omitted when Recharts leaves the DOM unchanged.",
    "",
    "| Case | Raw | Drawn | Phase | Kamod median | Kamod p95 | Recharts median | Recharts p95 | Status |",
    "| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- |",
  ];
  for (const row of evaluation.rows) {
    for (const phase of ["navigation", "mount", "update", "hover", "keyboard", "resize"]) {
      const entry = row.phases?.[phase];
      if (!entry) {
        lines.push(`| ${row.kind} ${row.points} | — | — | ${phase} | — | — | — | — | missing |`);
        continue;
      }
      lines.push(
        `| ${row.kind} ${row.points} | ${row.rawPoints ?? "—"} | ${row.drawnPoints ?? "—"} | ${phase} | ${formatMs(entry.kamod?.median)} | ${formatMs(entry.kamod?.p95)} | ${formatMs(entry.recharts?.median)} | ${formatMs(entry.recharts?.p95)} | ${entry.status} |`,
      );
    }
  }
  lines.push(
    "",
    "## Bundles",
    "",
    "Per-file gzip and brotli sums. Delta is against that library's empty app.",
    "",
  );
  lines.push("| Library | Scenario | JS bytes | JS gzip | CSS bytes | Total bytes | Delta bytes |");
  lines.push("| --- | --- | ---: | ---: | ---: | ---: | ---: |");
  for (const library of ["kamod", "recharts"]) {
    const bundle = document.bundles[library];
    if (!bundle) {
      lines.push(`| ${library} | — | — | — | — | — | — |`);
      continue;
    }
    for (const scenario of bundle.scenarios) {
      lines.push(
        `| ${library} | ${scenario.name} | ${scenario.initial.js.bytes} | ${scenario.initial.js.gzip} | ${scenario.initial.css.bytes} | ${scenario.initial.bytes} | ${scenario.delta.bytes} |`,
      );
    }
  }
  if (evaluation.failures.length > 0) {
    lines.push("", "## Failures", "");
    for (const failure of evaluation.failures) {
      lines.push(`- ${failure.kind} ${failure.points} ${failure.phase}: ${failure.message}`);
    }
  }
  lines.push("");
  return lines.join("\n");
}

async function measureKamodBundles(directory) {
  const packDir = join(root, "packages/core");
  const packedLine = execSync(`pnpm pack --pack-destination ${JSON.stringify(directory)}`, {
    cwd: packDir,
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .pop();
  const tarball = packedLine?.startsWith("/") ? packedLine : join(directory, packedLine ?? "");
  const app = join(directory, "kamod-bundles");
  await mkdir(app, { recursive: true });
  await writeFile(
    join(app, "bench-series.mjs"),
    await readFile(join(root, "scripts/bench-series.mjs")),
  );
  await writePackage(app, {
    dependencies: { "@kamod-ch/charts": `file:${tarball}`, preact: "11.2.0" },
    devDependencies: { vite: "8.4.0" },
  });
  execSync("npm install --include=dev", {
    cwd: app,
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "development" },
  });
  await writeKamodScenarios(app);
  return measureLibraryBundles(app, "kamod");
}

async function installRecharts(directory) {
  const app = join(directory, "recharts-app");
  await mkdir(app, { recursive: true });
  await writeFile(
    join(app, "bench-series.mjs"),
    await readFile(join(root, "scripts/bench-series.mjs")),
  );
  await writePackage(app, {
    dependencies: { react: "19.2.0", "react-dom": "19.2.0", recharts: "3.11.3" },
    devDependencies: { vite: "8.4.0" },
  });
  execSync("npm install --include=dev", {
    cwd: app,
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "development" },
  });
  await writeFile(join(app, "index.html"), html("Recharts comparison"));
  await writeFile(join(app, "main.jsx"), rechartsMain());
  await writeRechartsScenarios(app);
  return app;
}

async function writePackage(directory, { dependencies, devDependencies }) {
  await writeFile(
    join(directory, "package.json"),
    JSON.stringify(
      { name: "comparison-external", private: true, type: "module", dependencies, devDependencies },
      null,
      2,
    ),
  );
}

async function writeKamodScenarios(app) {
  await writeScenario(app, "empty", kamodEmpty());
  await writeScenario(app, "line", kamodChart("line"));
  await writeScenario(app, "bar", kamodChart("bar"));
  await writeScenario(app, "scatter", kamodChart("scatter"));
}

async function writeRechartsScenarios(app) {
  await writeScenario(app, "empty", rechartsEmpty());
  await writeScenario(app, "line", rechartsChart("line"));
  await writeScenario(app, "bar", rechartsChart("bar"));
  await writeScenario(app, "scatter", rechartsChart("scatter"));
}

async function writeScenario(app, name, source) {
  const directory = join(app, "scenarios", name);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, "index.html"), html(name));
  await writeFile(join(directory, "main.jsx"), source);
}

async function measureLibraryBundles(app, library) {
  const names = ["empty", "line", "bar", "scatter"];
  const requireFromApp = createRequire(join(app, "package.json"));
  const { build } = requireFromApp("vite");
  const scenarios = [];
  for (const name of names) {
    const outDir = join(app, "bundle-dist", name);
    await build({
      configFile: false,
      root: join(app, "scenarios", name),
      base: "./",
      esbuild: { jsx: "automatic", jsxImportSource: library === "kamod" ? "preact" : "react" },
      build: {
        outDir,
        emptyOutDir: true,
        minify: true,
        sourcemap: false,
        reportCompressedSize: false,
        rollupOptions: { treeshake: true, input: join(app, "scenarios", name, "index.html") },
      },
    });
    scenarios.push(await summarizeScenario(outDir, name));
  }
  const empty = scenarios.find((scenario) => scenario.name === "empty");
  for (const scenario of scenarios) {
    scenario.delta = deltaFromBaseline(scenario.initial, empty.initial);
  }
  return { scenarios };
}

async function summarizeScenario(directory, name) {
  const { files, bytes } = await loadBuiltFiles(directory);
  const graph = collectScenarioGraph(files);
  assertGraphIncludesImports(files, graph);
  const initialJs = graph.initial.filter((file) => file.endsWith(".js"));
  const initialCss = graph.initial.filter((file) => file.endsWith(".css"));
  return {
    name,
    initial: {
      ...sumCompressed(bytes, graph.initial),
      js: sumCompressed(bytes, initialJs),
      css: sumCompressed(bytes, initialCss),
    },
    graph,
  };
}

async function loadBuiltFiles(directory) {
  const { readdir } = await import("node:fs/promises");
  const { relative, sep } = await import("node:path");
  const files = new Map();
  const bytes = new Map();
  const walk = async (current) => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(path);
        continue;
      }
      const rel = relative(directory, path).split(sep).join("/");
      const content = await readFile(path);
      bytes.set(rel, content);
      if (/\.(?:js|mjs|css|html)$/.test(rel)) {
        files.set(rel, content.toString("utf8"));
      }
    }
  };
  await walk(directory);
  return { files, bytes };
}

async function buildKamodFixture() {
  execSync("pnpm --filter @kamod-ch/charts-browser-fixture build", { cwd: root, stdio: "inherit" });
}

async function buildRechartsPreview(app) {
  const requireFromApp = createRequire(join(app, "package.json"));
  const { build } = requireFromApp("vite");
  await build({
    configFile: false,
    root: app,
    base: "./",
    esbuild: { jsx: "automatic", jsxImportSource: "react" },
    build: {
      outDir: join(app, "dist-preview"),
      emptyOutDir: true,
      minify: true,
      sourcemap: false,
      rollupOptions: { input: join(app, "index.html") },
    },
  });
}

async function preview(command, args, cwd, port) {
  const child = spawn(command, args, { cwd, stdio: "inherit", detached: true });
  child.on("error", (error) => {
    console.error(error);
  });
  children.push(child);
  const url = `http://127.0.0.1:${port}`;
  const started = Date.now();
  while (Date.now() - started < 30_000) {
    try {
      const response = await fetch(url);
      if (response.ok || response.status === 404) {
        return url;
      }
    } catch {
      // The preview process is still starting.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 200));
  }
  throw new Error(`preview did not start on ${url}`);
}

async function mkdirTemp() {
  const { mkdtemp } = await import("node:fs/promises");
  return mkdtemp(join(tmpdir(), "kamod-comparison-"));
}

async function readJsonVersion(path) {
  const json = JSON.parse(await readFile(path, "utf8"));
  return json.version;
}

function html(title) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title></head><body><div id="app"></div><script type="module" src="./main.jsx"></script></body></html>\n`;
}

function kamodEmpty() {
  return `import { render } from "preact";
const root = document.querySelector("#app");
render(<p data-consumer-empty="">Empty</p>, root);
`;
}

function kamodChart(kind) {
  const component = kind === "bar" ? "BarChart" : kind === "scatter" ? "ScatterChart" : "LineChart";
  const extra = kind === "scatter" ? " pointRadius={3}" : "";
  const series =
    kind === "line"
      ? '[{ key: "a", label: "A" }, { key: "c", label: "C" }]'
      : '[{ key: "a", label: "A" }]';
  const dataExpr = kind === "bar" ? "benchBarRows(rows)" : "rows";
  return `import { render } from "preact";
import { ${component} } from "@kamod-ch/charts/${kind}";
import "@kamod-ch/charts/theme.css";
import { BENCH_MARGIN, BENCH_PLOT, benchBarRows, benchScenarioShape, buildBenchSeries } from "../../bench-series.mjs";
const rows = buildBenchSeries(100, 42);
const shape = benchScenarioShape("${kind}", 100);
const root = document.querySelector("#app");
render(
  <${component}
    data={${dataExpr}}
    xKey="t"
    xScale="time"
    series={${series}}
    width={BENCH_PLOT.width}
    height={BENCH_PLOT.height}
    margin={BENCH_MARGIN}
    yDomain={shape.yDomain}
    tooltip
    showLegend
    animate={false}${extra}
    title="Benchmark ${kind}"
  />,
  root,
);
`;
}

function rechartsEmpty() {
  return `import { createRoot } from "react-dom/client";
createRoot(document.querySelector("#app")).render(<p>Empty</p>);
`;
}

function rechartsChart(kind) {
  return `${rechartsImports()}
${rechartsChartElement(kind)}
`;
}

function rechartsMain() {
  return `${rechartsProtocolPrelude()}
function App() {
  const params = new URLSearchParams(location.search);
  const kind = params.get("bench") || "line";
  const points = Math.max(1, Number(params.get("points") || "100") || 100);
  const shape = benchScenarioShape(kind, points);
  const [data, setData] = useState(() => buildBenchSeries(points, 42));
  const [width, setWidth] = useState(BENCH_PLOT.width);
  const counter = useRef(0);
  const snapshotRef = useRef(null);
  useEffect(() => {
    const snapshot = {
      protocolVersion: 2,
      library: "recharts",
      navigationStart: performance.getEntriesByType("navigation")[0]?.fetchStart ?? performance.now(),
      mountStartAt: performance.now(),
      initialReadyAt: null,
      meta: {
        ...shape,
        plotWidth: BENCH_PLOT.width,
        plotHeight: BENCH_PLOT.height,
        tooltip: true,
        animation: "off",
        visiblePoints: shape.drawnPoints,
      },
      runs: {},
      pendingRunId: null,
    };
    snapshotRef.current = snapshot;
    const begin = (phase, read, mutate) => {
      if (snapshot.pendingRunId) throw new Error("pending " + snapshot.pendingRunId);
      const before = read();
      counter.current += 1;
      const runId = "run-" + counter.current;
      snapshot.pendingRunId = runId;
      snapshot.runs[runId] = { runId, phase, updateStartAt: performance.now(), updateCompleteAt: null, signatureBefore: before, signatureAfter: null };
      mutate();
      const started = performance.now();
      const tick = () => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const run = snapshot.runs[runId];
          if (!run || snapshot.pendingRunId !== runId) return;
          const after = read();
          if (after !== before) {
            run.signatureAfter = after;
            run.updateCompleteAt = performance.now();
            snapshot.pendingRunId = null;
            return;
          }
          if (performance.now() - started > 3000) {
            run.signatureAfter = after;
            run.error = "DOM unchanged";
            snapshot.pendingRunId = null;
            return;
          }
          tick();
        }));
      };
      tick();
      return runId;
    };
    window.__KAMOD_BENCH__ = {
      protocolVersion: 2,
      getSnapshot: () => snapshotRef.current,
      triggerUpdate: (seed) => begin("update", () => readGeometry(kind), () => setData(buildBenchSeries(points, seed))),
      hoverPoint: () => hoverClientPoint(kind),
      triggerHover: () => begin("hover", readHover, () => dispatchHover(kind)),
      triggerKeyboard: () => begin("keyboard", readHover, () => {
        const node = document.querySelector(".recharts-wrapper");
        if (node instanceof HTMLElement) {
          node.tabIndex = 0;
          node.focus();
          node.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
        }
      }),
      triggerResize: () => begin("resize", readResize, () => setWidth((current) => current === BENCH_PLOT.width ? BENCH_RESIZE_WIDTH : BENCH_PLOT.width)),
    };
    requestAnimationFrame(() => requestAnimationFrame(() => { snapshot.initialReadyAt = performance.now(); }));
    return () => { delete window.__KAMOD_BENCH__; };
  }, [kind, points]);
  const drawn = kind === "bar" ? benchBarRows(data) : data;
  return <div data-bench-library="recharts" data-bench-kind={kind}>{renderRecharts(kind, drawn, width, shape.yDomain)}</div>;
}
createRoot(document.querySelector("#app")).render(<App />);
`;
}

function rechartsProtocolPrelude(seriesImport = "./bench-series.mjs") {
  return `import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Bar, BarChart, Legend, Line, LineChart, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { BENCH_MARGIN, BENCH_PLOT, BENCH_RESIZE_WIDTH, benchBarRows, benchScenarioShape, buildBenchSeries } from "${seriesImport}";

function compact(value) {
  return value.length + ":" + value.slice(0, 24) + ":" + value.slice(-24);
}
function digest(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}
function chartSurface() {
  const surfaces = [...document.querySelectorAll("svg.recharts-surface")];
  return surfaces.sort((a, b) => Number(b.getAttribute("width")) - Number(a.getAttribute("width")))[0] ?? null;
}
function readGeometry(kind) {
  if (kind === "bar") {
    const bars = [...document.querySelectorAll(".recharts-bar-rectangle path")];
    return digest(bars.map((bar) => bar.getAttribute("d") ?? "").join("|"));
  }
  if (kind === "scatter") {
    const marks = [...document.querySelectorAll(".recharts-scatter-symbol")];
    return digest(marks.map((mark) => {
      const box = mark.getBoundingClientRect();
      return box.x + "," + box.y;
    }).join("|"));
  }
  const paths = [...document.querySelectorAll(".recharts-line-curve")].map((path) => path.getAttribute("d") ?? "");
  return digest(paths.join("|"));
}
function readHover() {
  const tooltip = document.querySelector(".recharts-tooltip-wrapper");
  const visible = tooltip && getComputedStyle(tooltip).visibility !== "hidden" && getComputedStyle(tooltip).opacity !== "0";
  return compact(visible ? tooltip.textContent ?? "" : "");
}
function readResize() {
  return compact(chartSurface()?.getAttribute("width") ?? "");
}
function hoverClientPoint(kind) {
  const nodes = kind === "bar"
    ? [...document.querySelectorAll(".recharts-bar-rectangle path")]
    : kind === "scatter"
      ? [...document.querySelectorAll(".recharts-scatter-symbol")]
      : [];
  const mark = nodes.sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height)[0] ?? chartSurface();
  if (!mark) return null;
  const rect = mark.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}
function dispatchHover(kind) {
  const point = hoverClientPoint(kind);
  const node = document.querySelector(".recharts-wrapper");
  if (!node || !point) return;
  node.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, cancelable: true, view: window, clientX: point.x, clientY: point.y }));
}
function renderRecharts(kind, data, width, yDomain) {
  const common = { width, height: BENCH_PLOT.height, data, margin: BENCH_MARGIN };
  if (kind === "bar") {
    return <BarChart {...common}><XAxis dataKey="t" type="number" /><YAxis domain={yDomain} /><Tooltip isAnimationActive={false} /><Legend /><Bar dataKey="a" name="A" isAnimationActive={false} /></BarChart>;
  }
  if (kind === "scatter") {
    return <ScatterChart {...common}><XAxis dataKey="t" type="number" /><YAxis dataKey="a" domain={yDomain} /><Tooltip isAnimationActive={false} /><Legend /><Scatter data={data} name="A" line={false} isAnimationActive={false} /></ScatterChart>;
  }
  return <LineChart {...common}><XAxis dataKey="t" type="number" /><YAxis domain={yDomain} /><Tooltip isAnimationActive={false} /><Legend /><Line dataKey="a" name="A" dot={false} isAnimationActive={false} /><Line dataKey="c" name="C" dot={false} isAnimationActive={false} /></LineChart>;
}
`;
}

function rechartsImports() {
  return rechartsProtocolPrelude("../../bench-series.mjs");
}

function rechartsChartElement(kind) {
  return `const rows = buildBenchSeries(100, 42);
const shape = benchScenarioShape("${kind}", 100);
const data = ${kind === "bar" ? "benchBarRows(rows)" : "rows"};
createRoot(document.querySelector("#app")).render(renderRecharts("${kind}", data, BENCH_PLOT.width, shape.yDomain));
`;
}
