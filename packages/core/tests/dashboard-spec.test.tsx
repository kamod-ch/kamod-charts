import { describe, expect, it } from "vitest";
import { render as renderToString } from "preact-render-to-string";
import { fireEvent, render } from "./testing-library";
import {
  DashboardRenderer,
  parseDashboardSpec,
  prepareDashboardData,
  DASHBOARD_SPEC_JSON_SCHEMA,
  type DashboardSpec,
} from "../src/dashboard";
import { OpenUIChartHost, parseOpenUIChartDocument } from "../src/openui";

const chart = {
  version: 1,
  type: "line",
  title: "A",
  dataset: "a",
  x: { field: "t", scale: "linear" },
  series: [{ id: "v", field: "v" }],
  interaction: { tooltip: true },
} as const;
const spec = {
  version: 1,
  title: "Overview",
  layout: { columns: 2 },
  groups: [{ id: "timeline", xScale: "linear", zoom: true }],
  panels: [
    { id: "a", group: "timeline", chart },
    { id: "b", group: "timeline", chart: { ...chart, type: "area", title: "B", dataset: "b" } },
  ],
} satisfies DashboardSpec;
const datasets = {
  a: [
    { t: 0, v: 3 },
    { t: 5, v: 8 },
    { t: 10, v: 1 },
  ],
  b: [
    { t: 2, v: 5 },
    { t: 8, v: 2 },
  ],
};

describe("dashboard", () => {
  it("round-trips the bounded JSON spec", () => {
    expect(parseDashboardSpec(JSON.parse(JSON.stringify(spec)))).toEqual({ ok: true, spec });
    expect(DASHBOARD_SPEC_JSON_SCHEMA.$defs.chart).toBeDefined();
    expect(DASHBOARD_SPEC_JSON_SCHEMA.properties.panels.maxItems).toBe(24);
  });
  it.each([
    { ...spec, url: "https://example.org" },
    { ...spec, layout: { columns: 5 } },
    { ...spec, groups: [spec.groups[0], spec.groups[0]] },
    { ...spec, panels: [spec.panels[0], spec.panels[0]] },
    { ...spec, panels: [{ ...spec.panels[0], group: "unknown" }] },
    { ...spec, groups: [{ id: "timeline", xScale: "time" }] },
    { ...spec, panels: [{ ...spec.panels[0], chart: { ...chart, dataset: undefined } }] },
    { ...spec, panels: [{ ...spec.panels[0], chart: { ...chart, layout: { width: 400 } } }] },
    { ...spec, panels: [{ ...spec.panels[0], chart: { ...chart, interaction: { zoom: false } } }] },
    {
      ...spec,
      panels: [
        {
          ...spec.panels[0],
          chart: {
            version: 1,
            type: "pie",
            title: "Pie",
            dataset: "a",
            labelField: "t",
            valueField: "v",
          },
        },
      ],
    },
    { ...spec, panels: [{ id: "a", chart, maxDistance: 3 }] },
  ])("rejects invalid configuration %#", (input) => {
    expect(parseDashboardSpec(input).ok).toBe(false);
  });
  it("requires own named datasets and enforces each resource budget", () => {
    expect(prepareDashboardData(spec, datasets).ok).toBe(true);
    expect(prepareDashboardData(spec, Object.create(datasets))).toMatchObject({
      ok: false,
      message: expect.stringContaining("not available"),
    });
    expect(prepareDashboardData(spec, { ...datasets, a: [null] } as never).ok).toBe(false);
    for (const limits of [
      { maxRowsPerPanel: 2 },
      { maxTotalRows: 4 },
      { maxChartValues: 4 },
      { maxWorkUnits: 3 },
    ])
      expect(prepareDashboardData(spec, datasets, limits).ok).toBe(false);
  });
  it("renders two native charts, synchronizes keyboard zoom and reset", () => {
    const html = renderToString(<DashboardRenderer spec={spec} datasets={datasets} />);
    expect(html).toContain('aria-label="Overview"');
    expect(html.match(/data-kamod-chart-surface/g)).toHaveLength(2);
    expect(html).not.toMatch(/NaN|Infinity/);
    const { container } = render(<DashboardRenderer spec={spec} datasets={datasets} />);
    const surfaces = Array.from(
      (container as HTMLElement).querySelectorAll("[data-kamod-chart-surface]"),
    );
    const ticks = (i: number) =>
      surfaces[i]?.querySelector("[data-kamod-chart-x-axis]")?.textContent;
    const initial = ticks(0);
    expect(initial).toBeTruthy();
    expect(ticks(1)).toBe(initial);
    expect(surfaces[0]?.id).not.toBe(surfaces[1]?.id);
    fireEvent.keyDown(surfaces[0]!, { key: "=", altKey: true });
    expect(ticks(0)).not.toBe(initial);
    expect(ticks(1)).toBe(ticks(0));
    fireEvent.keyDown(surfaces[1]!, { key: "r" });
    expect(ticks(0)).toBe(initial);
  });
  it("renders accessible error rather than partial dashboard on missing data", () => {
    const html = renderToString(<DashboardRenderer spec={spec} datasets={{ a: datasets.a }} />);
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("data-kamod-chart-surface");
  });
});

describe("OpenUI host bridge", () => {
  it("accepts a named single chart or dashboard from JSON", () => {
    expect(parseOpenUIChartDocument(JSON.stringify(chart), ["a"]).ok).toBe(true);
    expect(parseOpenUIChartDocument(JSON.stringify(spec), ["a", "b"]).ok).toBe(true);
    const html = renderToString(
      <OpenUIChartHost
        document={JSON.stringify(spec)}
        datasets={datasets}
        allowedDatasetIds={["a", "b"]}
      />,
    );
    expect(html.match(/data-kamod-chart-surface/g)).toHaveLength(2);
  });
  it("rejects unauthorized datasets, embedded data, malformed and oversized JSON", () => {
    expect(parseOpenUIChartDocument(JSON.stringify(spec), ["a"])).toMatchObject({
      ok: false,
      issues: [{ message: "Dataset not allowed" }],
    });
    expect(parseOpenUIChartDocument(JSON.stringify({ ...chart, data: datasets.a }), ["a"]).ok).toBe(
      false,
    );
    expect(parseOpenUIChartDocument("not JSON", ["a"]).ok).toBe(false);
    expect(parseOpenUIChartDocument(JSON.stringify(chart), ["a"], 10).ok).toBe(false);
    expect(parseOpenUIChartDocument(JSON.stringify(chart), ["a"], Infinity).ok).toBe(false);
    const html = renderToString(
      <OpenUIChartHost
        document={JSON.stringify(chart)}
        datasets={datasets}
        allowedDatasetIds={[]}
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("data-kamod-chart-surface");
  });
  it("applies host limits and rejects inherited dataset names", () => {
    for (const props of [
      { datasets, limits: { maxRowsPerPanel: 1 } },
      { datasets: Object.create(datasets) },
    ]) {
      const html = renderToString(
        <OpenUIChartHost document={JSON.stringify(chart)} allowedDatasetIds={["a"]} {...props} />,
      );
      expect(html).toContain('role="alert"');
    }
  });
});
