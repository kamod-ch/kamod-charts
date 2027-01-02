import { hydrate } from "preact";
import renderToString from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { render } from "./testing-library";
import { parseChartSpec } from "../src/spec/validate";
import { prepareChartSpecData } from "../src/spec/prepare";
import { parseDashboardSpec } from "../src/dashboard/validate";
import { parseOpenUIChartDocument } from "../src/openui";
import { parseEditorialSpec } from "../src/editorial/spec-validate";
import { prepareEditorialSpecData } from "../src/editorial/spec-prepare";
import { EditorialChartRenderer } from "../src/editorial/spec-renderer";
import { EDITORIAL_SPEC_JSON_SCHEMA } from "../src/editorial/spec-schema";
import chartV1 from "./fixtures/chart.v1.json";
import dashboardV1 from "./fixtures/dashboard.v1.json";
import editorialV1 from "./fixtures/editorial.v1.json";
import rows from "./fixtures/journalism-rows.json";

describe("EditorialSpec", () => {
  it("parses a valid wrapper around ChartSpec v1 and keeps v1 files unchanged", () => {
    const editorial = parseEditorialSpec(editorialV1);
    expect(editorial.ok).toBe(true);
    if (!editorial.ok) {
      return;
    }
    const chart = parseChartSpec(chartV1);
    expect(chart.ok).toBe(true);
    if (chart.ok) {
      expect(editorial.spec.chart).toEqual(chart.spec);
    }
    expect(parseDashboardSpec(dashboardV1).ok).toBe(true);
    expect(parseOpenUIChartDocument(JSON.stringify(chartV1), ["charging"]).ok).toBe(true);
    expect(EDITORIAL_SPEC_JSON_SCHEMA.required).toEqual(["version", "chart", "meta"]);
  });

  it("reports precise paths and rejects unsupported combinations", () => {
    const extra = parseEditorialSpec({ ...editorialV1, paint: "red" });
    expect(extra.ok).toBe(false);
    if (!extra.ok) {
      expect(extra.issues.some((issue) => issue.path === "$.paint")).toBe(true);
    }

    const badChart = parseEditorialSpec({
      ...editorialV1,
      chart: { ...chartV1, type: "funnel" },
    });
    expect(badChart.ok).toBe(false);
    if (!badChart.ok) {
      expect(badChart.issues.some((issue) => issue.path.startsWith("$.chart"))).toBe(true);
    }

    const unsafe = parseEditorialSpec({
      ...editorialV1,
      meta: {
        ...editorialV1.meta,
        sources: [{ label: "Bad", href: "javascript:alert(1)" }],
      },
    });
    expect(unsafe.ok).toBe(false);
    if (!unsafe.ok) {
      expect(unsafe.issues.some((issue) => issue.path === "$.meta.sources[0].href")).toBe(true);
    }

    const barCallouts = parseEditorialSpec({
      ...editorialV1,
      chart: {
        version: 1,
        type: "bar",
        dataset: "charging",
        x: { field: "canton", scale: "band" },
        series: [{ id: "points", field: "points" }],
      },
    });
    expect(barCallouts.ok).toBe(false);
    if (!barCallouts.ok) {
      expect(barCallouts.issues.some((issue) => issue.path === "$.callouts")).toBe(true);
      expect(barCallouts.issues.some((issue) => issue.path === "$.endLabels")).toBe(true);
    }
  });

  it("prepares once and hides the incomplete 2025 sum", () => {
    const parsed = parseEditorialSpec(editorialV1);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    const chart = parseChartSpec(chartV1);
    expect(chart.ok).toBe(true);
    if (!chart.ok) {
      return;
    }
    const v1 = prepareChartSpecData(rows, chart.spec);
    expect(v1.rows.map((row) => (row as { total: number }).total)).toEqual([100, 80, 160]);
    const prepared = prepareEditorialSpecData(rows, parsed.spec);
    expect(prepared.rows.map((row) => (row as { total: number }).total)).toEqual([100, 80, 160]);
    expect(prepared.displayRows.map((row) => (row as { total: number | null }).total)).toEqual([
      100,
      null,
      160,
    ]);
    expect(prepared.completeness?.[1]?.message).toBe("2 von 3 Meldungen");
    expect(prepared.sourceIndices).toEqual([
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
    ]);
  });

  it("does not render a partial chart for invalid input", () => {
    const { container } = render(
      <EditorialChartRenderer spec={{ version: 1, chart: chartV1 }} data={rows} />,
    );
    expect(container.querySelector("[data-kamod-editorial-spec-error]")).not.toBeNull();
    expect(container.querySelector("svg")).toBeNull();
    expect(container.querySelector("[data-kamod-editorial-chart]")).toBeNull();
  });

  it("renders SSR markup without publishing 80 as a complete sum", () => {
    const markup = renderToString(<EditorialChartRenderer spec={editorialV1} data={rows} />);
    expect(markup).toContain("Wie entwickelt sich die Ladeinfrastruktur?");
    expect(markup).toContain("https://example.com/charging-points");
    expect(markup).toContain("2 von 3 Meldungen");
    expect(markup).not.toMatch(/>80</);
    const host = document.createElement("div");
    host.innerHTML = markup;
    document.body.appendChild(host);
    hydrate(<EditorialChartRenderer spec={editorialV1} data={rows} />, host);
    expect(host.querySelector("[data-kamod-editorial-chart]")).not.toBeNull();
    host.remove();
  });
});
