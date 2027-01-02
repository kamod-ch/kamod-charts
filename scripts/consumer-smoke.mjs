#!/usr/bin/env node
/**
 * Pack @kamod-ch/charts and install it into temporary consumers.
 * No workspace aliases, --force, or --legacy-peer-deps.
 * skipLibCheck stays off so broken declarations fail the run.
 */
import { execSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const packDir = join(root, "packages/core");
const minimumPreact = "11.0.1";
const workspacePreact = "11.2.0";

const chartSource = `import { LineChart as RootLineChart } from "@kamod-ch/charts";
import { LineChart as LineEntry } from "@kamod-ch/charts/line";
import "@kamod-ch/charts/theme.css";

const data = [
  { month: "Jan", revenue: 28_400 },
  { month: "Feb", revenue: 31_200 },
  { month: "Mar", revenue: 36_800 },
];

export const chart = (
  <LineEntry
    data={data}
    xKey="month"
    xScale="point"
    series={[{ key: "revenue", label: "Revenue" }]}
    height={320}
    initialWidth={640}
    title="Monthly revenue"
  />
);

void RootLineChart;
`;

const ssrSource = `import { h } from "preact";
import { renderToString } from "preact-render-to-string";
import { LineChart } from "@kamod-ch/charts/line";

const html = renderToString(
  h(LineChart, {
    data: [
      { month: "Jan", revenue: 28400 },
      { month: "Feb", revenue: 31200 },
      { month: "Mar", revenue: 36800 },
    ],
    xKey: "month",
    xScale: "point",
    series: [{ key: "revenue", label: "Revenue" }],
    height: 320,
    initialWidth: 640,
    title: "Monthly revenue",
  }),
);

if (!html.includes("<svg") || !html.includes("Jan") || !html.includes("Mar")) {
  throw new Error("LineChart SSR did not include the svg or month labels");
}

console.log("ssr ok", html.length);
`;

const cssTypes = `declare module "*.css" {}
`;

const tsconfig = {
  compilerOptions: {
    module: "esnext",
    moduleResolution: "bundler",
    target: "esnext",
    jsx: "react-jsx",
    jsxImportSource: "preact",
    strict: true,
    skipLibCheck: false,
    noEmit: true,
    types: [],
  },
  files: ["css.d.ts", "chart.tsx"],
};

const motionSource = `import { LineChart } from "@kamod-ch/charts/motion";

export const chart = LineChart;
`;

function installConsumer(dir, dependencies, devDependencies) {
  return writeFile(
    join(dir, "package.json"),
    JSON.stringify(
      {
        name: "kamod-charts-smoke-consumer",
        private: true,
        type: "module",
        dependencies,
        devDependencies,
      },
      null,
      2,
    ),
  ).then(() => {
    execSync("npm install --ignore-scripts", { cwd: dir, stdio: "inherit" });
  });
}

async function checkCharts(dir, label) {
  await writeFile(join(dir, "chart.tsx"), chartSource);
  await writeFile(join(dir, "css.d.ts"), cssTypes);
  await writeFile(join(dir, "ssr.mjs"), ssrSource);
  await writeFile(join(dir, "tsconfig.json"), JSON.stringify(tsconfig, null, 2));
  execSync("./node_modules/.bin/tsc --noEmit -p tsconfig.json", {
    cwd: dir,
    stdio: "inherit",
  });
  execSync("node ssr.mjs", { cwd: dir, stdio: "inherit" });
  const themeUrl = execSync(
    `node --input-type=module -e "console.log(import.meta.resolve('@kamod-ch/charts/theme.css'))"`,
    { cwd: dir, encoding: "utf8" },
  ).trim();
  const themePath = new URL(themeUrl);
  const theme = await readFile(themePath, "utf8");
  if (!theme.includes("--chart-1") && !theme.includes("chart")) {
    throw new Error(`${label}: theme.css did not look like chart tokens`);
  }
  console.log(`${label}: types, ssr, theme.css ok`);
}

const work = await mkdtemp(join(tmpdir(), "kamod-charts-smoke-"));

try {
  const packedLine = execSync(`pnpm pack --pack-destination ${JSON.stringify(work)}`, {
    cwd: packDir,
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .pop();
  const tarballPath = packedLine?.startsWith("/") ? packedLine : join(work, packedLine ?? "");
  const chartsDep = `file:${tarballPath}`;

  const minimum = join(work, "minimum");
  const current = join(work, "current");
  const motion = join(work, "motion");
  await mkdir(minimum);
  await mkdir(current);
  await mkdir(motion);

  const sharedDev = { typescript: "^6.0.3" };
  const renderDep = { "preact-render-to-string": "6.8.3" };

  await installConsumer(
    minimum,
    { "@kamod-ch/charts": chartsDep, preact: minimumPreact, ...renderDep },
    sharedDev,
  );
  await checkCharts(minimum, `preact ${minimumPreact}`);

  await installConsumer(
    current,
    { "@kamod-ch/charts": chartsDep, preact: workspacePreact, ...renderDep },
    sharedDev,
  );
  await checkCharts(current, `preact ${workspacePreact}`);

  await installConsumer(
    motion,
    {
      "@kamod-ch/charts": chartsDep,
      preact: workspacePreact,
      "@kamod-ch/motion": "^0.2.0",
      motion: "^14.4.0",
    },
    sharedDev,
  );
  await writeFile(join(motion, "motion.tsx"), motionSource);
  await writeFile(
    join(motion, "tsconfig.json"),
    JSON.stringify({ ...tsconfig, files: ["motion.tsx"] }, null, 2),
  );
  execSync("./node_modules/.bin/tsc --noEmit -p tsconfig.json", {
    cwd: motion,
    stdio: "inherit",
  });
  console.log("motion peers: typecheck ok");
  console.log("consumer-smoke: pack install + typecheck + ssr OK");
} finally {
  await rm(work, { recursive: true, force: true });
}
