import { fireEvent, render } from "@testing-library/preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { SmallMultiples } from "../src/charts/small-multiples";
import {
  prepareSmallMultiplePanels,
  sharedSmallMultipleDomain,
  smallMultipleYearStatus,
  syntheticSmallMultiples,
} from "../src/charts/small-multiples-model";
import journalismRows from "./fixtures/journalism-rows.json";

const names: Record<string, string> = { ZH: "Zürich", BE: "Bern", TI: "Tessin" };

const cantonRows = journalismRows.flatMap((row) => {
  const base = {
    year: row.year,
    key: row.canton,
    title: names[row.canton] ?? row.canton,
    value: row.points,
  };
  return row.canton === "BE" ? [{ ...base, year: row.year }] : [base];
});

const reversedBern = [
  ...cantonRows.filter((row) => row.key !== "BE"),
  ...cantonRows.filter((row) => row.key === "BE").reverse(),
];

const syntheticRows = syntheticSmallMultiples(26).flatMap((panel) =>
  panel.rows.map((row) => ({
    year: row.year,
    key: panel.id,
    title: panel.title,
    value: row.value,
  })),
);

describe("small multiples model", () => {
  it("keeps swapped row order and reports a missing 2025 for Bern", () => {
    const panels = prepareSmallMultiplePanels(reversedBern);
    const bern = panels.find((panel) => panel.id === "BE");
    expect(bern?.rows.map((row) => row.year)).toEqual([2026, 2025, 2024]);
    expect(smallMultipleYearStatus(bern!, 2025)).toMatchObject({
      status: "missing",
      value: null,
      index: 1,
    });
    expect(sharedSmallMultipleDomain(panels)).toEqual({ min: 0, max: 90 });
  });

  it("builds 26 panels with gaps, reversed rows, and multilingual titles", () => {
    const panels = syntheticSmallMultiples(26);
    expect(panels).toHaveLength(26);
    expect(panels[0]?.rows.some((row) => row.year === 2025)).toBe(false);
    expect(panels[0]?.rows.map((row) => row.year)).toEqual([2026, 2024]);
    expect(panels.map((panel) => panel.title)).toEqual(
      expect.arrayContaining(["Zürich", "Berne", "Ticino", "Genève", "Graubünden"]),
    );
    expect(panels[7]?.rows.find((row) => row.year === 2024)?.value).toBeNull();
  });
});

describe("SmallMultiples", () => {
  it("renders SSR titles, a shared legend, and the accessible table", () => {
    const html = renderToString(
      <SmallMultiples rows={reversedBern} columns={1} title="Cantons" seriesLabel="Ladepunkte" />,
    );
    expect(html).toContain("Zürich");
    expect(html).toContain("Bern");
    expect(html).toContain("Tessin");
    expect(html).toContain("Ladepunkte");
    expect(html).toContain("data-small-multiples-table");
    expect(html).toContain("fehlende Meldung");
  });

  it("selects the same year in every canton, including a missing Bern report", () => {
    const { container } = render(
      <SmallMultiples
        rows={reversedBern}
        columns={2}
        initialYear={2024}
        title="Cantons"
        seriesLabel="Ladepunkte"
      />,
    );
    fireEvent.click(container.querySelector('[data-year="2025"]')!);
    expect(
      container.querySelector("[data-small-multiples]")?.getAttribute("data-selected-year"),
    ).toBe("2025");
    expect(
      container.querySelector('[data-small-multiple="ZH"]')?.getAttribute("data-year-status"),
    ).toBe("value");
    expect(
      container.querySelector('[data-small-multiple="ZH"] [data-year-note]')?.textContent,
    ).toContain("75");
    expect(
      container.querySelector('[data-small-multiple="BE"]')?.getAttribute("data-year-status"),
    ).toBe("missing");
    expect(
      container.querySelector('[data-small-multiple="BE"]')?.getAttribute("data-year-index"),
    ).toBe("1");
    expect(
      container.querySelector('[data-small-multiple="TI"] [data-year-note]')?.textContent,
    ).toContain("5");
    expect(container.querySelector("[data-small-multiples-grid]")?.getAttribute("style")).toContain(
      "repeat(2",
    );
  });

  it("keeps every panel after hover and does not filter rows", () => {
    const { container } = render(
      <SmallMultiples
        rows={syntheticRows}
        columns={4}
        title="26 panels"
        width={220}
        height={120}
      />,
    );
    const before = container.querySelectorAll("[data-small-multiple]").length;
    const svg = container.querySelector("svg");
    fireEvent.mouseMove(svg as SVGSVGElement, { clientX: 40, clientY: 40 });
    expect(container.querySelectorAll("[data-small-multiple]")).toHaveLength(before);
    expect(before).toBe(26);
    expect(container.querySelectorAll("[data-small-multiple-row]")).toHaveLength(26);
    expect(container.querySelector("[data-small-multiple-title]")?.textContent).toBe("Zürich");
  });

  it("uses one shared scale by default and labels an independent scale per panel", () => {
    const shared = render(
      <SmallMultiples rows={syntheticRows} columns={3} title="Shared" width={200} height={110} />,
    );
    const sharedMax = [...shared.container.querySelectorAll("[data-small-multiple]")].map((node) =>
      node.getAttribute("data-y-max"),
    );
    expect(new Set(sharedMax).size).toBe(1);
    expect(shared.container.textContent).toContain("Shared scale");

    const independent = render(
      <SmallMultiples
        rows={syntheticRows}
        columns={1}
        independentY
        title="Independent"
        width={200}
        height={110}
      />,
    );
    const independentMax = [...independent.container.querySelectorAll("[data-small-multiple]")].map(
      (node) => node.getAttribute("data-y-max"),
    );
    expect(new Set(independentMax).size).toBeGreaterThan(1);
    expect(independent.container.textContent).toContain("Independent scale");
  });

  it("moves keyboard selection by year, not by a shared row index", () => {
    const { container } = render(
      <SmallMultiples rows={reversedBern} initialYear={2024} title="Cantons" />,
    );
    const svg = container.querySelector('[data-small-multiple="ZH"] svg') as SVGSVGElement;
    svg.focus();
    fireEvent.keyDown(svg, { key: "ArrowRight" });
    expect(
      container.querySelector("[data-small-multiples]")?.getAttribute("data-selected-year"),
    ).toBe("2025");
    expect(
      container.querySelector('[data-small-multiple="BE"]')?.getAttribute("data-year-status"),
    ).toBe("missing");
  });

  it("records the year-selection cost for 26 panels", () => {
    const { container } = render(
      <SmallMultiples
        rows={syntheticRows}
        columns={4}
        title="26 panels"
        width={200}
        height={110}
      />,
    );
    const started = performance.now();
    fireEvent.click(container.querySelector('[data-year="2025"]')!);
    const elapsed = performance.now() - started;
    expect(
      container.querySelector("[data-small-multiples]")?.getAttribute("data-selected-year"),
    ).toBe("2025");
    expect(elapsed).toBeLessThan(1000);
    expect(
      Number(
        container.querySelector("[data-small-multiples]")?.getAttribute("data-interaction-ms"),
      ),
    ).toBeGreaterThanOrEqual(0);
  });
});
