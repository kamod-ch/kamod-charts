import { describe, expect, it } from "vitest";
import { render as renderToString } from "preact-render-to-string";
import { render } from "./testing-library";
import { ChartRenderer, CHART_SPEC_JSON_SCHEMA, parseChartSpec, type ChartSpec } from "../src/spec";

const spec = {
  version: 1,
  type: "line",
  title: "Visitors",
  description: "Daily visitors by month",
  x: { field: "month", scale: "point" },
  series: [{ id: "visitors", field: "visitors", color: "var(--chart-1)" }],
  layout: { responsive: false, width: 500, height: 300 },
  interaction: { tooltip: true },
} satisfies ChartSpec;
const data = [
  { month: "Jan", visitors: 10 },
  { month: "Feb", visitors: 20 },
  { month: "Mar", visitors: 30 },
];

describe("chart spec", () => {
  it("round-trips valid JSON and provides a serializable JSON schema", () => {
    expect(parseChartSpec(JSON.parse(JSON.stringify(spec)))).toEqual({ ok: true, spec });
    const schema = JSON.parse(JSON.stringify(CHART_SPEC_JSON_SCHEMA));
    expect(schema.$schema).toContain("2020-12");
    expect(schema.oneOf).toHaveLength(4);
  });
  it.each([
    [{ ...spec, version: 99 }, "$.version"],
    [{ ...spec, type: "unknown" }, "$.type"],
    [{ ...spec, series: [] }, "$.series"],
    [{ ...spec, series: [spec.series[0], spec.series[0]] }, "$.series[1].id"],
    [
      { ...spec, series: [{ ...spec.series[0], color: "url(https://example.org/x)" }] },
      "$.series[0].color",
    ],
    [
      { ...spec, x: { field: "month", scale: "point" }, interaction: { zoom: true } },
      "$.interaction.zoom",
    ],
    [{ ...spec, type: "bar" }, "$.x.scale"],
    [{ ...spec, transforms: [{ type: "limit", count: -1 }] }, "$.transforms[0].count"],
    [
      { ...spec, transforms: [{ type: "filter", field: "visitors", operator: "gt", value: true }] },
      "$.transforms[0].value",
    ],
    [{ ...spec, layout: { width: Infinity } }, "$.layout.width"],
    [{ ...spec, onClick: "alert(1)" }, "$.onClick"],
  ])("rejects unsupported input at %s", (input, path) => {
    const result = parseChartSpec(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.map((issue) => issue.path)).toContain(path);
  });
  it("renders real SVG, accessible metadata and deterministic dimensions on the server", () => {
    const html = renderToString(<ChartRenderer spec={spec} data={data} />);
    expect(html).toContain("Visitors");
    expect(html).toContain("Daily visitors by month");
    expect(html).toContain('width="500"');
    expect(html).toContain("data-kamod-chart-surface");
    expect(html).toContain("Jan");
    expect(html).toContain("Feb");
    expect(html).not.toMatch(/NaN|Infinity/);
  });
  it("renders named datasets with transforms and rejects absent datasets", () => {
    const filtered = {
      ...spec,
      dataset: "traffic",
      transforms: [{ type: "filter", field: "visitors", operator: "gte", value: 20 }],
    };
    const { container, rerender } = render(
      <ChartRenderer spec={filtered} datasets={{ traffic: data }} />,
    );
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.textContent).not.toContain("Jan");
    expect(container.textContent).toContain("Feb");
    rerender(<ChartRenderer spec={filtered} datasets={{}} />);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("not supplied");
  });
  it.each(["line", "area", "bar", "scatter", "pie", "donut"] as const)(
    "renders %s using the native chart",
    (type) => {
      const config =
        type === "pie" || type === "donut"
          ? { version: 1, type, title: type, labelField: "month", valueField: "visitors" }
          : { ...spec, type, x: { field: "month", scale: type === "bar" ? "band" : "point" } };
      const html = renderToString(<ChartRenderer spec={config} data={data} />);
      expect(html).toContain("data-kamod-chart-surface");
      expect(html).not.toContain("data-kamod-chart-spec-error");
      expect(html).not.toMatch(/NaN|Infinity/);
    },
  );
  it("renders invalid input as text rather than markup", () => {
    const { container } = render(
      <ChartRenderer spec={{ ...spec, "<script>": "bad" }} data={data} />,
    );
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Unsupported field");
    expect(container.querySelector("script")).toBeNull();
  });
});
