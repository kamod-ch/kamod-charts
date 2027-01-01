import { execSync } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, normalize, relative, resolve, sep } from "node:path";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import {
  assertGraphIncludesImports,
  collectScenarioGraph,
  compressionConfig,
  deltaFromBaseline,
  sumCompressed,
} from "./consumer-bundle-graph.mjs";

const root = resolve(import.meta.dirname, "..");
const scenarioRoot = join(root, "packages/consumer-fixtures/dist/scenarios");
const scenarios = ["empty", "line", "bar", "donut", "dashboard", "motion-line", "editorial"];
const chartScenarios = new Set(["line", "bar", "donut", "dashboard", "motion-line", "editorial"]);
const minimumChartJsBytes = 8_000;
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

const requireFromFixtures = createRequire(join(root, "packages/consumer-fixtures/package.json"));
const viteVersion = requireFromFixtures("vite/package.json").version;
const preactVersion = requireFromFixtures("preact/package.json").version;

execSync("pnpm --filter @kamod-ch/charts build", { cwd: root, stdio: "inherit" });
execSync("pnpm --filter @kamod-ch/charts-consumer-fixtures build", {
  cwd: root,
  stdio: "inherit",
});

const measured = [];
for (const name of scenarios) {
  measured.push(await measureScenario(name));
}

const baseline = measured.find((scenario) => scenario.name === "empty");
if (!baseline) {
  throw new Error("missing empty scenario");
}

for (const scenario of measured) {
  scenario.delta = deltaFromBaseline(scenario.initial, baseline.initial);
  assertScenario(scenario);
}

await verifyInBrowser(measured);

const config = {
  bundler: "vite",
  vite: viteVersion,
  minify: true,
  treeshake: true,
  sourceAliases: false,
  charts: "packages/core/dist",
  preact: `bundled ${preactVersion}`,
  css: "Chart scenarios import @kamod-ch/charts/theme.css. Vite extracts one stylesheet. The empty app imports no chart CSS.",
  compression: compressionConfig,
  outputs: "independent dist/scenarios/<name>",
};
const notMeasured = [
  "Root import versus the /line subpath for the same chart.",
  "Comparison with Recharts or any other chart library.",
  "Gzip or Brotli of one concatenated payload. Reported gzip and Brotli are sums of per-file sizes.",
];

const document = {
  config,
  notMeasured,
  scenarios: measured.map((scenario) => ({
    name: scenario.name,
    initial: scenario.initial,
    dynamic: scenario.dynamic,
    deltaFromEmpty: scenario.delta,
    files: { initial: scenario.graph.initial, dynamic: scenario.graph.dynamic },
    browser: scenario.browser,
    motionModules: scenario.motionModules,
  })),
};

const markdown = renderMarkdown(document);
const markdownPath = join(root, "docs/performance/consumer-bundles.md");
const jsonPath = join(root, "docs/performance/consumer-bundles.json");
await mkdir(resolve(markdownPath, ".."), { recursive: true });
await writeFile(markdownPath, markdown);
await writeFile(jsonPath, `${JSON.stringify(document, null, 2)}\n`);
console.log(markdown);

async function measureScenario(name) {
  const dir = join(scenarioRoot, name);
  const { files, bytes } = await loadScenario(dir);
  const graph = collectScenarioGraph(files);
  assertGraphIncludesImports(files, graph);
  const initialJs = graph.initial.filter((file) => file.endsWith(".js") || file.endsWith(".mjs"));
  const initialCss = graph.initial.filter((file) => file.endsWith(".css"));
  const dynamicJs = graph.dynamic.filter((file) => file.endsWith(".js") || file.endsWith(".mjs"));
  const dynamicCss = graph.dynamic.filter((file) => file.endsWith(".css"));
  const moduleIds = JSON.parse(await readFile(join(dir, "module-ids.json"), "utf8"));
  return {
    name,
    dir,
    graph,
    moduleIds,
    motionModules: moduleIds.filter(isMotionModule).length,
    initial: addGroups(sumCompressed(bytes, graph.initial), {
      js: sumCompressed(bytes, initialJs),
      css: sumCompressed(bytes, initialCss),
    }),
    dynamic: addGroups(sumCompressed(bytes, graph.dynamic), {
      js: sumCompressed(bytes, dynamicJs),
      css: sumCompressed(bytes, dynamicCss),
    }),
  };
}

function assertScenario(scenario) {
  const usesCharts = scenario.moduleIds.some((id) =>
    id.includes(`${sep}packages${sep}core${sep}dist${sep}`),
  );
  const usesSource = scenario.moduleIds.some((id) =>
    id.includes(`${sep}packages${sep}core${sep}src${sep}`),
  );
  if (usesSource) {
    throw new Error(`${scenario.name} resolved chart source aliases`);
  }
  if (chartScenarios.has(scenario.name)) {
    if (!usesCharts) {
      throw new Error(`${scenario.name} did not bundle packages/core/dist`);
    }
    if (scenario.initial.js.bytes < minimumChartJsBytes) {
      throw new Error(
        `${scenario.name} initial JS is ${scenario.initial.js.bytes} bytes, which is only an entry shell`,
      );
    }
  } else if (usesCharts) {
    throw new Error("empty app bundled chart code");
  }
  if (scenario.name === "motion-line") {
    if (scenario.motionModules === 0) {
      throw new Error("motion-line did not bundle motion");
    }
  } else if (scenario.motionModules !== 0) {
    throw new Error(`${scenario.name} bundled ${scenario.motionModules} motion modules`);
  }
}

async function verifyInBrowser(rows) {
  const browser = await chromium.launch();
  try {
    for (const scenario of rows) {
      const server = await serve(scenario.dir);
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("scenario server has no port");
      }
      const page = await browser.newPage();
      const errors = [];
      const requests = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("request", (request) => requests.push(request.url()));
      try {
        await page.goto(`http://127.0.0.1:${address.port}/index.html`, { waitUntil: "load" });
        if (scenario.name === "empty") {
          await page.locator("[data-consumer-empty]").waitFor({ timeout: 5_000 });
          const charts = await page.locator("[data-kamod-chart-surface]").count();
          if (charts !== 0) {
            throw new Error(`empty app rendered ${charts} charts`);
          }
        } else {
          const expected = scenario.name === "dashboard" ? 2 : 1;
          await page
            .locator("[data-kamod-chart-surface]")
            .nth(expected - 1)
            .waitFor();
          const charts = await page.locator("[data-kamod-chart-surface]").count();
          if (charts !== expected) {
            throw new Error(
              `${scenario.name} rendered ${charts} chart surfaces, expected ${expected}`,
            );
          }
        }
        if (errors.length > 0) {
          throw new Error(`${scenario.name} page error: ${errors.join("\n")}`);
        }
        const motionRequests = requests.filter(
          (url) => url.includes("@kamod-ch/motion") || url.includes("/motion/"),
        );
        if (scenario.name !== "motion-line" && motionRequests.length > 0) {
          throw new Error(`${scenario.name} requested motion: ${motionRequests.join(", ")}`);
        }
        scenario.browser = {
          rendered: true,
          chartSurfaces: scenario.name === "empty" ? 0 : scenario.name === "dashboard" ? 2 : 1,
          motionRequests: motionRequests.length,
        };
      } catch (error) {
        const content = await page.content().catch(() => "");
        throw new Error(
          `${scenario.name} browser check failed: ${error}\n${content}\n${requests.join("\n")}`,
          { cause: error },
        );
      } finally {
        await page.close();
        await new Promise((done) => server.close(done));
      }
    }
  } finally {
    await browser.close();
  }
}

function renderMarkdown(document) {
  const lines = [
    "# Consumer bundle sizes",
    "",
    "Each scenario is its own minified Vite production build of the published dist package, with tree-shaking on and source aliases off. Preact is bundled. Chart scenarios render into `#app` and import `@kamod-ch/charts/theme.css`; Vite extracts that file as a stylesheet. The empty app is the framework baseline. Deltas subtract it.",
    "",
    "Gzip and Brotli are compressed per file (Brotli quality 11) and then summed. Dynamic `import()` bytes stay out of the initial totals. A previous line figure of 147 gzip bytes counted only the multi-entry shell (`line.js`) and left its chunks out. The line row below replaces that figure.",
    "",
    "This report is not the dist inventory. See `docs/bundle-size.md`.",
    "",
    "## Build configuration",
    "",
    "| Setting | Value |",
    "| --- | --- |",
    `| Bundler | Vite ${document.config.vite} |`,
    "| Minify | true |",
    "| Tree-shaking | true |",
    "| Source aliases | off |",
    "| Charts | `packages/core/dist` |",
    `| Preact | ${document.config.preact} |`,
    `| CSS | ${document.config.css} |`,
    `| Outputs | ${document.config.outputs} |`,
    "",
    "Reproduce: `pnpm consumer:report`",
    "",
    "## Initial load",
    "",
    "| Scenario | JS bytes | JS gzip | JS brotli | CSS bytes | CSS gzip | CSS brotli | Total bytes | Total gzip | Total brotli | Delta bytes | Delta gzip | Delta brotli |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...document.scenarios.map((scenario) => formatRow(scenario)),
    "",
    "## Dynamic imports",
    "",
    "| Scenario | JS bytes | JS gzip | JS brotli | CSS bytes | CSS gzip | CSS brotli |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...document.scenarios.map(
      (scenario) =>
        `| ${scenario.name} | ${scenario.dynamic.js.bytes} | ${scenario.dynamic.js.gzip} | ${scenario.dynamic.js.brotli} | ${scenario.dynamic.css.bytes} | ${scenario.dynamic.css.gzip} | ${scenario.dynamic.css.brotli} |`,
    ),
    "",
    "A zero means the production build had no dynamic import. It is a measurement, not a missing cell.",
    "",
    "## Not measured",
    "",
    ...document.notMeasured.map((item) => `- ${item}`),
    "",
    "Machine-readable values: `docs/performance/consumer-bundles.json`.",
    "",
  ];
  return lines.join("\n");
}

function formatRow(scenario) {
  return `| ${scenario.name} | ${scenario.initial.js.bytes} | ${scenario.initial.js.gzip} | ${scenario.initial.js.brotli} | ${scenario.initial.css.bytes} | ${scenario.initial.css.gzip} | ${scenario.initial.css.brotli} | ${scenario.initial.bytes} | ${scenario.initial.gzip} | ${scenario.initial.brotli} | ${scenario.deltaFromEmpty.bytes} | ${scenario.deltaFromEmpty.gzip} | ${scenario.deltaFromEmpty.brotli} |`;
}

function addGroups(total, groups) {
  return { ...total, ...groups };
}

function isMotionModule(id) {
  return (
    id.includes("@kamod-ch/motion") ||
    id.includes(`${sep}node_modules${sep}motion${sep}`) ||
    id.includes(`${sep}.pnpm${sep}motion@`)
  );
}

async function loadScenario(dir) {
  /** @type {Map<string, string>} */
  const files = new Map();
  /** @type {Map<string, Uint8Array>} */
  const bytes = new Map();
  async function walk(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(path);
        continue;
      }
      if (entry.name === "module-ids.json") {
        continue;
      }
      const rel = relative(dir, path).split(sep).join("/");
      const content = await readFile(path);
      bytes.set(rel, content);
      if (/\.(?:js|mjs|css|html)$/.test(rel)) {
        files.set(rel, content.toString("utf8"));
      }
    }
  }
  await walk(dir);
  return { files, bytes };
}

function serve(dir) {
  const rootDir = normalize(dir);
  return new Promise((resolveServer, reject) => {
    const server = createServer(async (request, response) => {
      let file = "";
      try {
        const url = new URL(request.url ?? "/", "http://127.0.0.1");
        const pathname = decodeURIComponent(url.pathname);
        const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\//, "");
        file = normalize(join(rootDir, relativePath));
        if (file !== rootDir && !file.startsWith(`${rootDir}${sep}`)) {
          response.writeHead(403);
          response.end();
          return;
        }
        const body = await readFile(file);
        response.writeHead(200, {
          "content-type": contentTypes[extname(file)] ?? "application/octet-stream",
        });
        response.end(body);
      } catch {
        response.writeHead(404);
        response.end();
      }
    });
    server.listen(0, "127.0.0.1", () => resolveServer(server));
    server.on("error", reject);
  });
}
