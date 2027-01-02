import { execFileSync } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const packageJson = JSON.parse(await readFile(resolve(root, "packages/core/package.json"), "utf8"));

const pieTypeExports = [
  "PieChartProps",
  "PieSliceContext",
  "PieTooltipOptions",
  "PieLegendOptions",
  "PieLabelOptions",
  "PieLabelLineOptions",
  "PieLabelCollision",
  "PieLabels",
  "PieRose",
  "PieRoseOptions",
];

const donutRootTypeExports = ["DonutChartProps", "DonutVariant", "DonutCenterContext"];

const donutSubpathTypeExports = [
  "DonutChartProps",
  "DonutVariant",
  "DonutCenterContext",
  "DonutCenterContent",
  "DonutFormatTotal",
];

const seriesPieTypeExports = [
  "PieDatum",
  "PieSeriesProps",
  "PieSortComparator",
  "PieSliceContext",
  "PieLabelOptions",
  "PieRoseOptions",
  "normalizePieData",
  "layoutPieLabels",
];

const internalControllerSymbols = ["useCircularChartController", "CircularChartView"];

for (const [name, entry] of Object.entries(packageJson.exports)) {
  if (name === "./theme.css") {
    continue;
  }

  const importPath = typeof entry === "string" ? entry : entry.import;
  const typesPath = typeof entry === "string" ? undefined : entry.types;

  if (!importPath) {
    throw new Error(`Export ${name} has no import path`);
  }

  await import(resolve(root, "packages/core", importPath));

  if (typesPath) {
    await access(resolve(root, "packages/core", typesPath));
  }
}

const rootModule = await import(resolve(root, "packages/core/dist/index.js"));
if (typeof rootModule.DonutChart !== "function") {
  throw new Error("Root export missing runtime symbol: DonutChart");
}
if (typeof rootModule.PieChart !== "function") {
  throw new Error("Root export missing runtime symbol: PieChart");
}

const donutModule = await import(resolve(root, "packages/core/dist/charts/donut-chart.js"));
if (typeof donutModule.DonutChart !== "function") {
  throw new Error("Donut subpath missing runtime symbol: DonutChart");
}

const pieModule = await import(resolve(root, "packages/core/dist/charts/pie-chart.js"));
if (typeof pieModule.PieChart !== "function") {
  throw new Error("Pie subpath missing runtime symbol: PieChart");
}

for (const symbol of internalControllerSymbols) {
  if (symbol in rootModule) {
    throw new Error(`Root export must not expose internal symbol: ${symbol}`);
  }
  if (symbol in donutModule) {
    throw new Error(`Donut subpath must not expose internal symbol: ${symbol}`);
  }
  if (symbol in pieModule) {
    throw new Error(`Pie subpath must not expose internal symbol: ${symbol}`);
  }
}

const rootTypes = await readFile(resolve(root, "packages/core/dist/index.d.ts"), "utf8");
for (const symbol of pieTypeExports) {
  if (!rootTypes.includes(symbol)) {
    throw new Error(`Root types missing export: ${symbol}`);
  }
}
for (const symbol of donutRootTypeExports) {
  if (!rootTypes.includes(symbol)) {
    throw new Error(`Root types missing export: ${symbol}`);
  }
}
for (const symbol of internalControllerSymbols) {
  if (rootTypes.includes(`${symbol}`)) {
    throw new Error(`Root types must not export internal symbol: ${symbol}`);
  }
}

const donutTypes = await readFile(
  resolve(root, "packages/core/dist/charts/donut-chart.d.ts"),
  "utf8",
);
for (const symbol of donutSubpathTypeExports) {
  if (!donutTypes.includes(symbol)) {
    throw new Error(`Donut subpath types missing export: ${symbol}`);
  }
}
for (const symbol of internalControllerSymbols) {
  if (donutTypes.includes(symbol)) {
    throw new Error(`Donut subpath types must not export internal symbol: ${symbol}`);
  }
}

const pieTypes = await readFile(resolve(root, "packages/core/dist/charts/pie-chart.d.ts"), "utf8");
if (!pieTypes.includes("PieChart")) {
  throw new Error("Pie subpath types missing export: PieChart");
}
if (pieTypes.includes("DonutChart")) {
  throw new Error("Pie subpath must remain donut-free for backward compatibility");
}

const seriesTypes = await readFile(resolve(root, "packages/core/dist/series/index.d.ts"), "utf8");
for (const symbol of seriesPieTypeExports) {
  if (!seriesTypes.includes(symbol)) {
    throw new Error(`Series types missing export: ${symbol}`);
  }
}

for (const [subpath, symbols] of Object.entries({
  runtime: [
    "createChartController",
    "useChartControllerProps",
    "useChartRuntimeSnapshot",
    "createChartGroup",
    "useChartGroupProps",
    "inferChartGroupDomain",
  ],
  data: [
    "transformChartDataset",
    "readChartField",
    "aggregateChartDataset",
    "bucketChartDataset",
    "rollingChartDataset",
    "readChartTimestamp",
  ],
  spec: ["ChartRenderer", "parseChartSpec", "CHART_SPEC_JSON_SCHEMA", "prepareChartSpecData"],
  dashboard: [
    "DashboardRenderer",
    "parseDashboardSpec",
    "DASHBOARD_SPEC_JSON_SCHEMA",
    "prepareDashboardData",
    "createDashboardFilterController",
    "resolveDashboardFilterSelection",
  ],
  openui: ["OpenUIChartHost", "parseOpenUIChartDocument"],
  "multi-pane": ["MultiPaneChart"],
})) {
  const entry = packageJson.exports[`./${subpath}`];
  const module = await import(resolve(root, "packages/core", entry.import));
  for (const symbol of symbols) {
    if (!(symbol in module) || !(symbol in rootModule)) {
      throw new Error(`Missing ${subpath} or root export: ${symbol}`);
    }
  }
}

const editorialEntry = packageJson.exports["./editorial"];
if (!editorialEntry?.import) {
  throw new Error("Missing package export: ./editorial");
}
const editorialModule = await import(resolve(root, "packages/core", editorialEntry.import));
for (const symbol of [
  "EditorialChart",
  "serializeEditorialSvg",
  "serializeEditorialCsv",
  "evaluateEditorialReadiness",
  "parseEditorialSpec",
  "prepareEditorialSpecData",
  "EditorialChartRenderer",
  "VisualTable",
]) {
  if (!(symbol in editorialModule)) {
    throw new Error(`Missing editorial export: ${symbol}`);
  }
  if (symbol in rootModule) {
    throw new Error(`Root export must not include editorial symbol: ${symbol}`);
  }
}
if ("useScatterSeriesGeometry" in rootModule) {
  throw new Error("Private scatter probe geometry must not become a public API");
}

const comparisonEntry = packageJson.exports["./comparison"];
if (!comparisonEntry?.import) {
  throw new Error("Missing package export: ./comparison");
}
const comparisonModule = await import(resolve(root, "packages/core", comparisonEntry.import));
for (const symbol of [
  "ComparisonChart",
  "DumbbellChart",
  "SlopeChart",
  "prepareComparisonRows",
  "comparisonFromPeriodRows",
  "serializeComparisonCsv",
]) {
  if (!(symbol in comparisonModule)) {
    throw new Error(`Missing comparison export: ${symbol}`);
  }
}

const smallMultiplesEntry = packageJson.exports["./small-multiples"];
if (!smallMultiplesEntry?.import) {
  throw new Error("Missing package export: ./small-multiples");
}
const smallMultiplesModule = await import(
  resolve(root, "packages/core", smallMultiplesEntry.import)
);
for (const symbol of [
  "SmallMultiples",
  "prepareSmallMultiplePanels",
  "sharedSmallMultipleDomain",
  "syntheticSmallMultiples",
]) {
  if (!(symbol in smallMultiplesModule)) {
    throw new Error(`Missing small-multiples export: ${symbol}`);
  }
}

const surveyEntry = packageJson.exports["./survey"];
if (!surveyEntry?.import) {
  throw new Error("Missing package export: ./survey");
}
const surveyModule = await import(resolve(root, "packages/core", surveyEntry.import));
for (const symbol of [
  "SurveyChart",
  "SurveyIntervalChart",
  "prepareSurveyQuestion",
  "prepareSurveyEstimate",
  "percentagePointChange",
  "serializeSurveyCsv",
]) {
  if (!(symbol in surveyModule)) {
    throw new Error(`Missing survey export: ${symbol}`);
  }
}

const mapEntry = packageJson.exports["./map"];
if (!mapEntry?.import) {
  throw new Error("Missing package export: ./map");
}
const mapModule = await import(resolve(root, "packages/core", mapEntry.import));
for (const symbol of [
  "CantonMap",
  "joinMapData",
  "schematicCantonTerritories",
  "territoriesFromGeoJson",
  "serializeCantonMapCsv",
]) {
  if (!(symbol in mapModule)) {
    throw new Error(`Missing map export: ${symbol}`);
  }
}

console.log("package exports ok");

execFileSync(process.execPath, [resolve(root, "scripts/accessor-type-fixture.mjs")], {
  stdio: "inherit",
});
