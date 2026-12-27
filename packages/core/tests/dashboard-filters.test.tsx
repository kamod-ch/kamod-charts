import { describe, expect, it, vi } from "vitest";
import { render as renderToString } from "preact-render-to-string";
import { act, fireEvent, render } from "./testing-library";
import {
  createDashboardFilterController,
  DashboardRenderer,
  parseDashboardSpec,
  prepareDashboardData,
  resolveDashboardFilterSelection,
  type DashboardSpec,
  type DashboardFilterCriteria,
} from "../src/dashboard";
import { OpenUIChartHost, parseOpenUIChartDocument } from "../src/openui";

const chart = {
  version: 1,
  type: "bar",
  title: "Regions",
  dataset: "rows",
  x: { field: "region", scale: "band" },
  series: [{ id: "sales", field: "total" }],
  aggregate: { groupBy: ["region"], metrics: [{ field: "sales", op: "sum", as: "total" }] },
  interaction: { tooltip: true },
} as const;
const spec = {
  version: 1,
  title: "Sales",
  panels: [
    { id: "regions", chart },
    {
      id: "trend",
      chart: {
        version: 1,
        type: "line",
        title: "Trend",
        dataset: "rows",
        x: { field: "day", scale: "linear" },
        series: [{ id: "sales", field: "sales" }],
      },
    },
    { id: "other", chart: { ...chart, title: "Other", dataset: "other" } },
    { id: "products", chart: { ...chart, title: "Products", type: "bar", dataset: "rows" } },
  ],
  filters: [
    {
      id: "region",
      label: "Region",
      source: { panel: "regions", field: "region" },
      targets: [
        { panel: "trend", field: "region" },
        { panel: "other", field: "market" },
      ],
    },
    { id: "amount", label: "Amount", targets: [{ panel: "trend", field: "sales" }] },
    {
      id: "product",
      label: "Product",
      source: { panel: "products", field: "product" },
      targets: [{ panel: "trend", field: "product" }],
    },
  ],
} satisfies DashboardSpec;
const rows = [
  { region: "EU", market: "US", product: "A", day: 1, sales: 10 },
  { region: "US", market: "EU", product: "A", day: 2, sales: 20 },
  { region: "EU", market: "US", product: "B", day: 3, sales: 30 },
  { region: "EU", market: "EU", product: "C", day: 4, sales: 40 },
];
const datasets = { rows, other: rows };
const eq = (value: string | number | boolean | null) => ({ type: "eq", value }) as const;
const prepare = (filters: NonNullable<Parameters<typeof prepareDashboardData>[3]>) => {
  const result = prepareDashboardData(spec, datasets, undefined, filters);
  if (!result.ok) throw new Error(result.message);
  return result.panels;
};
const pane = (container: ParentNode, id: string) =>
  container.querySelector(`[data-kamod-dashboard-panel="${id}"]`)!;
const count = (container: ParentNode, id = "trend") =>
  pane(container, id).getAttribute("data-kamod-dashboard-row-count");
const svg = (container: ParentNode, id: string) =>
  pane(container, id).querySelector("[data-kamod-chart-surface]")!;

describe("dashboard filter definitions", () => {
  it("round trips and accepts only allowed datasets in OpenUI", () => {
    expect(parseDashboardSpec(JSON.parse(JSON.stringify(spec))).ok).toBe(true);
    expect(parseOpenUIChartDocument(JSON.stringify(spec), ["rows", "other"]).ok).toBe(true);
    expect(parseOpenUIChartDocument(JSON.stringify(spec), ["rows"]).ok).toBe(false);
  });
  it.each(
    [
      [{ ...spec.filters[0], criteria: eq("EU") }],
      [{ ...spec.filters[0], targets: [{ panel: "missing", field: "region" }] }],
      [{ ...spec.filters[0], targets: [{ panel: "trend", field: "__proto__" }] }],
      [{ ...spec.filters[0], targets: [{ panel: "regions", field: "region" }] }],
      [{ ...spec.filters[0], targets: [spec.filters[0].targets[0], spec.filters[0].targets[0]] }],
      [spec.filters[0], { ...spec.filters[0], id: "second" }],
      [spec.filters[0], spec.filters[0]],
      [{ ...spec.filters[0], source: undefined }],
      [{ ...spec.filters[0], targets: [] }],
      Array.from({ length: 13 }, (_, i) => ({ ...spec.filters[1], id: `x${i}` })),
    ].map((filters) => ({ filters })),
  )("rejects malformed or ambiguous definitions %#", ({ filters }) => {
    expect(parseDashboardSpec({ ...spec, filters }).ok).toBe(false);
  });
});

describe("dashboard filter controller", () => {
  it("makes immutable snapshots, deduplicates no-op updates and toggles order-independent sets", () => {
    const ctl = createDashboardFilterController(spec.filters);
    const listener = vi.fn();
    const unsub = ctl.subscribe(listener);
    const values = ["A", "B"];
    ctl.setFilter("product", { type: "in", values });
    values.push("C");
    const snapshot = ctl.getSnapshot();
    expect(snapshot.filters[0]!.criteria).toEqual({ type: "in", values: ["A", "B"] });
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.filters)).toBe(true);
    expect(Object.isFrozen(snapshot.filters[0]!.criteria)).toBe(true);
    ctl.setFilter("product", { type: "in", values: ["B", "A"] });
    expect(ctl.getSnapshot()).toBe(snapshot);
    ctl.toggleFilter("product", { type: "in", values: ["B", "A"] });
    expect(ctl.getSnapshot()).toEqual({ revision: 2, filters: [] });
    ctl.clear();
    expect(listener).toHaveBeenCalledTimes(2);
    unsub();
    ctl.setFilter("region", eq("EU"));
    expect(listener).toHaveBeenCalledTimes(2);
  });
  it.each([
    { type: "in", values: [] },
    { type: "in", values: ["A", "A"] },
    { type: "in", values: Array.from({ length: 65 }, (_, i) => i) },
    { type: "eq", value: NaN },
    { type: "eq", value: { expr: "x" } },
    { type: "range", min: 4, max: 1 },
    { type: "range", min: 1, max: 2, scale: "time", expr: "x" },
    { type: "range", min: 0.1, max: 2, scale: "time" },
  ])("rejects invalid criteria atomically %#", (criteria) => {
    const ctl = createDashboardFilterController(spec.filters, [
      { id: "region", criteria: eq("EU") },
    ]);
    const before = ctl.getSnapshot();
    expect(() =>
      ctl.replaceFilters([{ id: "amount", criteria: criteria as DashboardFilterCriteria }]),
    ).toThrow();
    expect(ctl.getSnapshot()).toBe(before);
    expect(() => ctl.clearFilter("missing")).toThrow();
    expect(
      prepareDashboardData(spec, datasets, undefined, [{ id: "missing", criteria: eq("EU") }]).ok,
    ).toBe(false);
  });
});

describe("dashboard preparation", () => {
  it("filters raw rows before aggregation, preserves original lineage and isolates caches", () => {
    const panels = prepare([
      { id: "region", criteria: eq("EU") },
      { id: "amount", criteria: { type: "range", min: 20, max: 40 } },
    ]);
    expect(panels[0]!.rows).toEqual([
      { region: "EU", total: 80 },
      { region: "US", total: 20 },
    ]);
    expect(panels[1]!.rows).toEqual([rows[2], rows[3]]);
    expect(panels[1]!.sourceIndices).toEqual([[2], [3]]);
    expect(panels[2]!.rows).toEqual([
      { region: "US", total: 20 },
      { region: "EU", total: 40 },
    ]);
    expect(panels[2]!.sourceIndices).toEqual([[1], [3]]);
    expect(panels[3]!.rows).toBe(panels[0]!.rows);
    expect(resolveDashboardFilterSelection(spec.filters[2]!, panels[3]!, rows, 0)).toEqual({
      type: "in",
      values: ["A", "B", "C"],
    });
    expect(
      prepareDashboardData(spec, datasets, { maxRowsPerPanel: 2 }, [
        { id: "region", criteria: eq("no-match") },
      ]).ok,
    ).toBe(false);
  });
  it("uses strict scalar membership, inclusive numeric and time ranges, and own fields", () => {
    const data = [
      { region: null, day: 0, sales: 1 },
      { day: 1, sales: 1 },
      { region: "1", day: 2, sales: 1 },
      { region: 1, day: 3, sales: 1 },
      Object.assign(Object.create({ region: null }), { day: 4, sales: 1 }),
    ];
    const simple = {
      ...spec,
      panels: spec.panels.slice(0, 2),
      filters: [{ id: "f", label: "F", targets: [{ panel: "trend", field: "region" }] }],
    };
    const run = (criteria: DashboardFilterCriteria, dataset = data) => {
      const r = prepareDashboardData(simple, { rows: dataset }, undefined, [{ id: "f", criteria }]);
      if (!r.ok) throw new Error(r.message);
      return r.panels[1]!.sourceIndices;
    };
    expect(run(eq(null))).toEqual([[0]]);
    expect(run({ type: "in", values: [1, null] })).toEqual([[0], [3]]);
    expect(run({ type: "range", min: 1, max: 1 })).toEqual([[3]]);
    const time = Date.UTC(2026, 0, 1);
    expect(
      run({ type: "range", min: time, max: time, scale: "time" }, [
        { region: "2026-01-01", day: 0, sales: 1 },
        { region: new Date(time), day: 1, sales: 1 },
        { region: "2026-01-01T00:00:00", day: 2, sales: 1 },
      ] as never),
    ).toEqual([[0], [1]]);
  });
  it("rejects selections with missing or overly broad lineage instead of partially applying", () => {
    const panel = prepare([])[0]!;
    expect(() => resolveDashboardFilterSelection(spec.filters[0]!, panel, rows, 99)).toThrow();
    expect(() =>
      resolveDashboardFilterSelection(spec.filters[0]!, panel, [{}, ...rows.slice(1)], 0),
    ).toThrow();
    const broad = { ...panel, sourceIndices: [Array.from({ length: 65 }, (_, i) => i)] };
    expect(() =>
      resolveDashboardFilterSelection(
        spec.filters[0]!,
        broad,
        Array.from({ length: 65 }, (_, i) => ({ region: i })),
        0,
      ),
    ).toThrow();
  });
});

describe("dashboard filtering interactions", () => {
  it("keyboard navigation alone does not filter; Enter toggles a bar and Clear resets", () => {
    const callback = vi.fn();
    const { container } = render(
      <DashboardRenderer spec={spec} datasets={datasets} onFiltersChange={callback} />,
    );
    expect(count(container)).toBe("4");
    fireEvent.keyDown(svg(container, "regions"), { key: "Home" });
    expect(count(container)).toBe("4");
    fireEvent.keyDown(svg(container, "regions"), { key: "Enter" });
    expect(count(container)).toBe("3");
    expect(callback).toHaveBeenCalledTimes(1);
    fireEvent.click(container.querySelector('button[aria-label="Clear Region filter"]')!);
    expect(count(container)).toBe("4");
    expect(callback).toHaveBeenCalledTimes(2);
  });
  it("pie click filters and a second click toggles off", () => {
    const pieSpec = {
      ...spec,
      panels: [
        {
          id: "regions",
          chart: {
            version: 1,
            type: "pie",
            title: "Regions",
            dataset: "rows",
            labelField: "region",
            valueField: "total",
            aggregate: chart.aggregate,
          },
        },
        ...spec.panels.slice(1),
      ],
    };
    const { container } = render(<DashboardRenderer spec={pieSpec} datasets={datasets} />);
    const segment = () =>
      pane(container, "regions").querySelector("[data-kamod-chart-pie-segment] path")!;
    fireEvent.click(segment());
    expect(count(container)).toBe("3");
    fireEvent.click(segment());
    expect(count(container)).toBe("4");
  });
  it("requires explicit confirmation for inspected Cartesian points and resets inspection on dataset replacement", () => {
    const lineSpec = {
      ...spec,
      panels: [
        {
          id: "regions",
          chart: { ...chart, type: "line", x: { field: "region", scale: "point" } },
        },
        ...spec.panels.slice(1),
      ],
    };
    const { container, rerender } = render(
      <DashboardRenderer spec={lineSpec} datasets={datasets} />,
    );
    const button = () => pane(container, "regions").querySelector("button")!;
    expect(button().disabled).toBe(true);
    fireEvent.keyDown(svg(container, "regions"), { key: "Home" });
    expect(count(container)).toBe("4");
    expect(button().disabled).toBe(false);
    fireEvent.click(button());
    expect(count(container)).toBe("3");
    fireEvent.keyDown(svg(container, "regions"), { key: "End" });
    rerender(<DashboardRenderer spec={lineSpec} datasets={{ rows: [...rows], other: rows }} />);
    expect(button().disabled).toBe(true);
    expect(count(container)).toBe("3");
  });
  it("keeps shared inspection and zoom separate from filtering; empty results can be reset", () => {
    const groupSpec: DashboardSpec = {
      ...spec,
      groups: [{ id: "g", xScale: "linear", zoom: true }],
      panels: [
        { id: "regions", group: "g", chart: { ...spec.panels[1]!.chart, title: "Source" } },
        { ...spec.panels[1]!, group: "g" },
        ...spec.panels.slice(2),
      ],
    };
    const ctl = createDashboardFilterController(groupSpec.filters!);
    const callback = vi.fn();
    const { container } = render(
      <DashboardRenderer
        spec={groupSpec}
        datasets={datasets}
        filterController={ctl}
        onFiltersChange={callback}
      />,
    );
    const button = () => pane(container, "regions").querySelector("button")!;
    fireEvent.keyDown(svg(container, "trend"), { key: "Home" });
    expect(button().disabled).toBe(true);
    fireEvent.keyDown(svg(container, "trend"), { key: "=", altKey: true });
    expect(callback).not.toHaveBeenCalled();
    act(() => ctl.setFilter("region", eq("missing")));
    expect(count(container)).toBe("0");
    expect(count(container, "regions")).toBe("4");
    fireEvent.click(container.querySelector('button[aria-label="Clear Region filter"]')!);
    expect(count(container)).toBe("4");
  });
  it("passes external filter state through the OpenUI host without granting other datasets", () => {
    const ctl = createDashboardFilterController(spec.filters, [
      { id: "region", criteria: eq("EU") },
    ]);
    const { container } = render(
      <OpenUIChartHost
        document={JSON.stringify(spec)}
        datasets={datasets}
        allowedDatasetIds={["rows", "other"]}
        filterController={ctl}
      />,
    );
    expect(count(container)).toBe("3");
    expect(
      renderToString(
        <OpenUIChartHost
          document={JSON.stringify(spec)}
          datasets={datasets}
          allowedDatasetIds={["rows"]}
          filterController={ctl}
        />,
      ),
    ).toContain("Dataset not allowed");
  });
  it("supports external controllers, atomic updates, SSR and rejects mismatched IDs", () => {
    const ctl = createDashboardFilterController(spec.filters, [
      { id: "region", criteria: eq("EU") },
    ]);
    const callback = vi.fn();
    expect(
      renderToString(<DashboardRenderer spec={spec} datasets={datasets} filterController={ctl} />),
    ).toContain("Region: ");
    const { container } = render(
      <DashboardRenderer
        spec={spec}
        datasets={datasets}
        filterController={ctl}
        onFiltersChange={callback}
      />,
    );
    expect(count(container)).toBe("3");
    act(() => ctl.setFilter("amount", { type: "range", min: 40, max: 40 }));
    expect(count(container)).toBe("1");
    expect(callback).not.toHaveBeenCalled();
    fireEvent.click(
      [...container.querySelectorAll("button")].find((b) => b.textContent === "Clear all filters")!,
    );
    expect(count(container)).toBe("4");
    expect(callback).toHaveBeenCalledTimes(1);
    expect(
      renderToString(
        <DashboardRenderer
          spec={spec}
          datasets={datasets}
          filterController={createDashboardFilterController([])}
        />,
      ),
    ).toContain("controller IDs");
  });
});
