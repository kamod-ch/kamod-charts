import { execSync } from "node:child_process";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const packDir = join(root, "packages/core");

const fixture = `import type { JSX } from "preact";
import { LineChart, type NumericDataAccessor } from "@kamod-ch/charts";
import { MultiPaneChart } from "@kamod-ch/charts/multi-pane";
import { createChartGroup, useChartGroupProps, createChartController, useChartControllerProps } from "@kamod-ch/charts/runtime";
import { bucketChartDataset, rollingChartDataset, aggregateChartDataset, transformChartDataset } from "@kamod-ch/charts/data";
import { DashboardRenderer, createDashboardFilterController, type DashboardSpec } from "@kamod-ch/charts/dashboard";
import { OpenUIChartHost } from "@kamod-ch/charts/openui";
import { ChartRenderer, parseChartSpec, type ChartSpec } from "@kamod-ch/charts/spec";

type Row = {
  week: string;
  revenue: number;
  score: number | null;
  visits?: number;
};

const rows: readonly Row[] = [{ week: "2024-W1", revenue: 10, score: null, visits: 2 }];

export const domainAndNumeric: JSX.Element = (
  <LineChart data={rows} xKey="week" xScale="point" series={[{ key: "revenue" }]} />
);

export const nullableAndOptional: JSX.Element = (
  <LineChart data={rows} xKey="week" series={[{ key: "score" }, { key: "visits" }]} />
);

export const convertedWeek: JSX.Element = (
  <LineChart data={rows} xKey="week" series={[{ key: (row) => Number(row.week.slice(6)) }]} />
);

const tuple = [{ week: "2024-W1" as const, revenue: 10 }] as const;
export const tupleWeek: "2024-W1" = tuple[0].week;
export const tupleChart: JSX.Element = (
  <LineChart data={tuple} xKey="week" series={[{ key: "revenue" }]} />
);

export const numericProperty: JSX.Element = (
  <LineChart data={[{ 0: 4, label: "a" }]} xKey="label" xScale="point" series={[{ key: 0 }]} />
);

type EventRow =
  | { kind: "view"; week: string; count: number }
  | { kind: "click"; week: string; count: number };

export const sharedNumericMember: JSX.Element = (
  <LineChart data={[] as EventRow[]} xKey="week" series={[{ key: "count" }]} />
);

type SplitRow =
  | { kind: "view"; week: string; count: number }
  | { kind: "note"; week: string; text: string };

type MixedRow = { id: string; value: number | string };

export const mixedConversion: JSX.Element = (
  <LineChart
    data={[] as MixedRow[]}
    xKey="id"
    series={[{ key: (row) => (typeof row.value === "number" ? row.value : null) }]}
  />
);

function plot<T>(data: readonly T[], key: NumericDataAccessor<NoInfer<T>>): JSX.Element {
  return <LineChart data={data} series={[{ key }]} />;
}

export const wrapped = plot(rows, "revenue");

// @ts-expect-error week is a string field and cannot be a numeric series key
export const weekAsValue: JSX.Element = <LineChart data={rows} series={[{ key: "week" }]} />;

export const kindAsValue: JSX.Element = (
  <LineChart
    data={[] as EventRow[]}
    // @ts-expect-error a string discriminant is not a numeric series key
    series={[{ key: "kind" }]}
  />
);

export const splitCount: JSX.Element = (
  <LineChart
    data={[] as SplitRow[]}
    // @ts-expect-error count is not a numeric field on every union member
    series={[{ key: "count" }]}
  />
);

export const mixedAsValue: JSX.Element = (
  <LineChart
    data={[] as MixedRow[]}
    // @ts-expect-error a number | string field is not a numeric series key
    series={[{ key: "value" }]}
  />
);

// @ts-expect-error the wrapper must not accept a string field as a numeric key
export const wrappedWeek = plot(rows, "week");

const controller = createChartController({ data: rows, maxPoints: 100 });
const view = transformChartDataset(rows, [{ type: "sort", field: "revenue", direction: "asc" }]);
controller.setData(view.rows);
const spec = {
  version: 1,
  type: "line",
  x: { field: "week", scale: "point" },
  series: [{ id: "revenue", field: "revenue" }],
} satisfies ChartSpec;
export const declarative: JSX.Element = <ChartRenderer spec={spec} data={rows} />;
export const parsed = parseChartSpec(spec);
const grouped = aggregateChartDataset(rows, { groupBy: ["week"], metrics: [{ op: "sum", field: "revenue", as: "total" }] });
export const totals: JSX.Element = <ChartRenderer spec={spec} data={grouped.rows} />;
const group = createChartGroup({ xScale: "linear", fullDomain: [0, 100] });
export function GroupedChart(): JSX.Element {
  const props = useChartGroupProps(group, { id: "revenue", data: rows, xKey: "revenue", zoom: true });
  return <LineChart {...props} series={[{ key: "revenue" }]} />;
}
export const multiPane: JSX.Element = <MultiPaneChart title="Metrics" xScale="linear" panes={[
  { id: "one", type: "line", props: { data: rows, xKey: "revenue", series: [{ key: "revenue" }] } },
]} />;
export function Controlled(): JSX.Element {
  const props = useChartControllerProps(controller, { xKey: "week", xScale: "point" });
  return <LineChart {...props} xKey="week" series={[{ key: "revenue" }]} />;
}

const dashboard = {
  version: 1,
  title: "Metrics",
  filters: [{ id: "week", label: "Week", targets: [{ panel: "revenue", field: "week" }] }],
  panels: [{ id: "revenue", chart: { ...spec, title: "Revenue", dataset: "rows" } }],
} satisfies DashboardSpec;
const filters = createDashboardFilterController(dashboard.filters);
filters.setFilter("week", { type: "eq", value: "Mon" });
export const board: JSX.Element = <DashboardRenderer spec={dashboard} datasets={{ rows }} filterController={filters} />;
export const openui: JSX.Element = <OpenUIChartHost document={JSON.stringify(dashboard)} datasets={{ rows }} allowedDatasetIds={["rows"]} />;
const times = bucketChartDataset([{ ts: 1, value: 5 }], { field: "ts", as: "bucket", intervalMs: 1000 });
export const rolling = rollingChartDataset(times.rows, { field: "value", as: "mean", op: "mean", window: { type: "rows", size: 2 } });
`;

const unused = `// @ts-expect-error unused directive must fail the typecheck
export const value: number = 1;
`;

const compilerOptions = {
  module: "esnext",
  moduleResolution: "bundler",
  target: "esnext",
  jsx: "react-jsx",
  jsxImportSource: "preact",
  strict: true,
  skipLibCheck: false,
  noEmit: true,
  types: [],
};

const work = await mkdtemp(join(tmpdir(), "kamod-charts-accessors-"));

try {
  const packedLine = execSync(`pnpm pack --pack-destination ${JSON.stringify(work)}`, {
    cwd: packDir,
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .pop();
  const tarballPath = packedLine?.startsWith("/") ? packedLine : join(work, packedLine ?? "");
  const dir = join(work, "consumer");
  await mkdir(dir);
  await writeFile(
    join(dir, "package.json"),
    JSON.stringify(
      {
        name: "kamod-charts-accessor-types",
        private: true,
        type: "module",
        dependencies: { "@kamod-ch/charts": `file:${tarballPath}`, preact: "^11.0.1" },
        devDependencies: { typescript: "^6.0.3" },
      },
      null,
      2,
    ),
  );
  execSync("npm install --ignore-scripts", { cwd: dir, stdio: "inherit" });
  await writeFile(join(dir, "css.d.ts"), `declare module "*.css";\n`);
  await writeFile(join(dir, "fixture.tsx"), fixture);
  await writeFile(
    join(dir, "tsconfig.json"),
    JSON.stringify({ compilerOptions, files: ["css.d.ts", "fixture.tsx"] }, null, 2),
  );
  execSync("./node_modules/.bin/tsc --noEmit -p tsconfig.json", { cwd: dir, stdio: "inherit" });

  await writeFile(join(dir, "unused.ts"), unused);
  await writeFile(
    join(dir, "tsconfig.unused.json"),
    JSON.stringify({ compilerOptions, files: ["unused.ts"] }, null, 2),
  );
  let unusedFailed = false;
  let unusedOutput = "";
  try {
    execSync("./node_modules/.bin/tsc --noEmit -p tsconfig.unused.json", {
      cwd: dir,
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch (error) {
    unusedFailed = true;
    const failure = error instanceof Error ? error : new Error(String(error));
    unusedOutput = `${"stdout" in failure ? failure.stdout : ""}\n${"stderr" in failure ? failure.stderr : ""}`;
  }
  if (!unusedFailed || !unusedOutput.includes("@ts-expect-error")) {
    throw new Error(`unused @ts-expect-error must fail tsc, output: ${unusedOutput}`);
  }
  console.log("accessor type fixture ok");
} finally {
  await rm(work, { recursive: true, force: true });
}
