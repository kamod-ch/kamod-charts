import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "./testing-library";
import { ScrollyChargingStory } from "../src/scrolly/scrolly-story";
import {
  applyScrollyStep,
  applyScrollyUserCanton,
  nextScrollyStep,
  prepareScrollyCantonRows,
  prepareScrollySumRows,
  prepareScrollyTable,
  previousScrollyStep,
  resetScrollyIntent,
  scrollyView,
  type ScrollyIntent,
  type ScrollyRow,
} from "../src/scrolly/scrolly-state";
import rows from "./fixtures/journalism-rows.json";

const journalism = rows as ScrollyRow[];

const story = (id: string, data: readonly ScrollyRow[] = journalism) => (
  <ScrollyChargingStory instanceId={id} rows={data} />
);

describe("scrolly step state", () => {
  it("keeps skip, reverse, and direct entry on the same view", () => {
    const start: ScrollyIntent = { step: "overall", userCanton: null };
    const skipped = applyScrollyStep(start, "cantons");
    const sequential = nextScrollyStep(nextScrollyStep(start));
    const reversed = previousScrollyStep(skipped);
    expect(scrollyView(skipped)).toEqual(scrollyView(sequential));
    expect(scrollyView(reversed)).toEqual(scrollyView({ step: "gap-2025", userCanton: null }));
    expect(scrollyView(applyScrollyStep(skipped, "overall"))).toEqual(scrollyView(start));
  });

  it("keeps a conscious canton choice across steps and ignores it on reset", () => {
    const chosen = applyScrollyUserCanton({ step: "overall", userCanton: null }, "ZH");
    const later = applyScrollyStep(chosen, "cantons");
    expect(scrollyView(later)).toMatchObject({
      userCanton: "ZH",
      highlightCanton: null,
      chartMode: "sum",
    });
    expect(scrollyView(resetScrollyIntent()).userCanton).toBeNull();
    expect(prepareScrollySumRows(journalism, null).map((row) => row.total)).toEqual([
      100,
      null,
      160,
    ]);
    expect(prepareScrollySumRows(journalism, "BE").map((row) => row.total)).toEqual([40, null, 60]);
    expect(prepareScrollySumRows(journalism, "TI").map((row) => row.total)).toEqual([0, 5, 10]);
    const cantonTable = prepareScrollyTable(
      scrollyView({ step: "cantons", userCanton: null }),
      prepareScrollySumRows(journalism, null),
      prepareScrollyCantonRows(journalism),
    );
    expect(cantonTable.caption).toContain("Kantonsvergleich");
    expect(cantonTable.caption).toContain("Hervorgehoben: Bern");
    expect(cantonTable.rows.map((row) => row.TI)).toEqual([0, 5, 10]);
    expect(cantonTable.rows.map((row) => row.BE)).toEqual([40, null, 60]);
    expect(cantonTable.activeIndex).toBe(2);
  });
});

describe("scrolly story", () => {
  it("renders all three steps during SSR without an observer", () => {
    const html = renderToString(story("ssr"));
    expect(html).toContain("Gesamtentwicklung");
    expect(html).toContain("Lücke 2025");
    expect(html).toContain("Kantonsvergleich");
    expect(html).toContain("2024 100 · 2025 Lücke · 2026 160");
    expect(html).toContain('data-scrolly-layout="flow"');
    expect(html).toContain("Schritt 1: Gesamtentwicklung");
    expect(html).toContain("Fiktive Kantonswerte");
    expect(html).toContain("Lücke");
    expect(html).toContain("Tessin 0 / 5 / 10");
  });

  it("advances with buttons and keyboard, including a rapid direction change", async () => {
    const { container } = render(story("keys"));
    const root = container.querySelector("[data-scrolly-story='keys']")!;
    const svg = root.querySelector("svg");
    fireEvent.click(root.querySelector("[data-scrolly-next]")!);
    fireEvent.click(root.querySelector("[data-scrolly-next]")!);
    fireEvent.click(root.querySelector("[data-scrolly-prev]")!);
    fireEvent.click(root.querySelector("[data-scrolly-next]")!);
    expect(root.getAttribute("data-scrolly-step-active")).toBe("cantons");
    expect(root.querySelector("[data-scrolly-indicator]")?.textContent).toContain(
      "Kantonsvergleich",
    );
    expect(root.querySelector("[data-scrolly-table]")?.getAttribute("data-scrolly-table")).toBe(
      "cantons",
    );
    expect(root.querySelector("[data-scrolly-table] caption")?.textContent).toContain(
      "Kantonsvergleich",
    );
    expect(
      root.querySelector("[data-scrolly-table] [data-kamod-chart-active='true']")?.textContent,
    ).toContain("2026");
    expect(root.querySelector("svg")).toBe(svg);
    fireEvent.keyDown(root, { key: "ArrowLeft" });
    expect(root.getAttribute("data-scrolly-step-active")).toBe("gap-2025");
    fireEvent.keyDown(root, { key: "Home" });
    expect(root.getAttribute("data-scrolly-step-active")).toBe("overall");
    cleanup();
  });

  it("works without IntersectionObserver and keeps two instances isolated", () => {
    const observer = globalThis.IntersectionObserver;
    // @ts-expect-error test removes the observer
    delete globalThis.IntersectionObserver;
    const { container } = render(
      <>
        {story("one")}
        {story("two")}
      </>,
    );
    const first = container.querySelector("[data-scrolly-story='one']")!;
    const second = container.querySelector("[data-scrolly-story='two']")!;
    fireEvent.click(first.querySelector("[data-scrolly-canton='BE']")!);
    fireEvent.click(first.querySelector("[data-scrolly-next]")!);
    fireEvent.click(first.querySelector("[data-scrolly-next]")!);
    expect(first.getAttribute("data-scrolly-user-canton")).toBe("BE");
    expect(first.querySelector("[data-scrolly-values]")?.textContent).toContain("2026 60");
    expect(second.getAttribute("data-scrolly-user-canton")).toBe("");
    expect(second.getAttribute("data-scrolly-step-active")).toBe("overall");
    fireEvent.click(first.querySelector("[data-scrolly-reset]")!);
    expect(first.getAttribute("data-scrolly-step-active")).toBe("overall");
    expect(first.getAttribute("data-scrolly-user-canton")).toBe("");
    cleanup();
    globalThis.IntersectionObserver = observer;
  });

  it("shows missing data without inventing totals", () => {
    const html = renderToString(story("empty", []));
    expect(html).toContain("Keine Daten");
    expect(html).not.toContain("2024 100");
    const { container } = render(story("empty", []));
    expect(container.querySelector("[data-scrolly-missing]")?.textContent).toBe("Keine Daten");
    cleanup();
  });
});
