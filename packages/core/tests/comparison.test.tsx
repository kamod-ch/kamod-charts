import { fireEvent, render } from "@testing-library/preact";
import { hydrate } from "preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import {
  ComparisonChart,
  DumbbellChart,
  SlopeChart,
  serializeComparisonCsv,
} from "../src/charts/comparison-chart";
import {
  comparisonDomain,
  comparisonFromPeriodRows,
  prepareComparisonRows,
} from "../src/charts/comparison-model";
import journalismRows from "./fixtures/journalism-rows.json";

const names: Record<string, string> = { ZH: "Zürich", BE: "Bern", TI: "Tessin" };

const charging = (endYear: number) =>
  comparisonFromPeriodRows(
    journalismRows.map((row) => ({
      period: row.year,
      key: row.canton,
      name: names[row.canton] ?? row.canton,
      value: row.points,
    })),
    2024,
    endYear,
  );

describe("comparison model", () => {
  it("reports ZH +30, BE +20, TI +10 and leaves a relative change from 0 undefined", () => {
    const rows = prepareComparisonRows(charging(2026));
    expect(rows.map((row) => [row.key, row.delta, row.relative])).toEqual([
      ["ZH", 30, 0.5],
      ["BE", 20, 0.5],
      ["TI", 10, null],
    ]);
  });

  it("keeps Bern incomplete when 2025 is the end year", () => {
    const bern = prepareComparisonRows(charging(2025)).find((row) => row.key === "BE");
    expect(bern).toMatchObject({
      start: 40,
      end: null,
      delta: null,
      relative: null,
      status: "incomplete",
      missingLabel: "unvollständig",
    });
  });

  it("sorts stably, keeps ties in input order, and includes negative values in the shared domain", () => {
    const rows = prepareComparisonRows(
      [
        { key: "b", name: "B", start: 10, end: 20 },
        { key: "a", name: "A", start: 4, end: 14 },
        { key: "c", name: "C", start: -8, end: -3 },
        { key: "d", name: "D", start: 1, end: null },
      ],
      "delta-desc",
    );
    expect(rows.map((row) => row.key)).toEqual(["b", "a", "c", "d"]);
    expect(comparisonDomain(rows).min).toBeLessThan(0);
    expect(comparisonDomain(rows).max).toBeGreaterThan(20);
  });
});

describe("comparison charts", () => {
  it("renders SSR markup with the shared table and both variants on the same data", () => {
    const data = charging(2026);
    const dumbbell = renderToString(
      <DumbbellChart data={data} title="2024 to 2026" startLabel="2024" endLabel="2026" />,
    );
    const slope = renderToString(
      <SlopeChart data={data} title="2024 to 2026" startLabel="2024" endLabel="2026" />,
    );
    expect(dumbbell).toContain('data-variant="dumbbell"');
    expect(slope).toContain('data-variant="slope"');
    expect(dumbbell).toContain("+30");
    expect(dumbbell).toContain("nicht definiert");
    expect(dumbbell).toContain("data-kamod-comparison-table");
  });

  it("hydrates, switches keyboard rows, and exports CSV from the prepared model", () => {
    const data = charging(2026);
    const html = renderToString(<ComparisonChart data={data} title="Charging points" />);
    const host = document.createElement("div");
    host.innerHTML = html;
    hydrate(<ComparisonChart data={data} title="Charging points" />, host);
    const svg = host.querySelector("svg");
    expect(svg).toBeTruthy();
    fireEvent.keyDown(svg as SVGSVGElement, { key: "ArrowDown" });
    expect(host.querySelector("[data-comparison-active]")?.textContent).toContain("Bern");
    const csv = serializeComparisonCsv(data, { startLabel: "2024", endLabel: "2026" });
    expect(csv).toContain("Zürich,60,90,30,0.5,complete");
    expect(csv).toContain("Tessin,0,10,10,,complete");
  });

  it("keeps connectors inside the plot and hides overlapping plot labels in compact mode", () => {
    const { container } = render(
      <DumbbellChart data={charging(2026)} width={320} height={240} compact title="Mobile" />,
    );
    const connectors = [...container.querySelectorAll("[data-comparison-connector]")];
    expect(connectors.length).toBe(3);
    for (const line of connectors) {
      const x1 = Number(line.getAttribute("x1"));
      const x2 = Number(line.getAttribute("x2"));
      expect(x1).toBeGreaterThanOrEqual(72);
      expect(x2).toBeLessThanOrEqual(320 - 36);
    }
    expect(container.querySelector("[data-comparison-end-label]")).toBeNull();
    expect(container.querySelector("[data-kamod-comparison-table]")).toBeTruthy();
  });

  it("marks Bern incomplete on the 2025 view", () => {
    const { container } = render(
      <SlopeChart data={charging(2025)} startLabel="2024" endLabel="2025" title="Partial" />,
    );
    expect(container.querySelector("[data-comparison-key='BE']")?.getAttribute("data-status")).toBe(
      "incomplete",
    );
    expect(container.textContent).toContain("unvollständig");
  });
});
