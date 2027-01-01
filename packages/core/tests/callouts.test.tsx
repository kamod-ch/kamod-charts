import renderToString from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { fireEvent, render } from "./testing-library";
import { AreaChart } from "../src/charts/area-chart";
import { LineChart } from "../src/charts/line-chart";
import { resolveCallouts } from "../src/charts/callouts";

const data = [
  { year: 2024, zh: 60, be: 40 },
  { year: 2025, zh: 75, be: null },
  { year: 2026, zh: 90, be: 60 },
];

const series = [
  { key: "zh" as const, id: "zh", label: "Zürich" },
  { key: "be" as const, id: "be", label: "Bern" },
];

describe("callouts", () => {
  it("orders by priority and skips missing values and out-of-window anchors", () => {
    const resolved = resolveCallouts({
      data,
      xKey: "year",
      series,
      xDomain: [2024, 2025],
      callouts: [
        { id: "later", x: 2026, y: 90, title: "Later", text: "Outside", priority: 9 },
        {
          id: "missing",
          x: 2025,
          seriesId: "be",
          title: "Bern",
          text: "Missing",
          priority: 5,
        },
        {
          id: "note",
          x: 2025,
          y: 75,
          title: "Hinweis",
          text: "2025 fehlt eine Meldung",
          priority: 2,
        },
        {
          id: "first",
          x: 2024,
          y: 60,
          title: "Start",
          text: "Vollständig",
          priority: 2,
        },
      ],
    });
    expect(resolved.map((item) => item.id)).toEqual(["note", "first"]);
  });

  it("renders competing notes, keeps keyboard access, and lists text at 320 px", () => {
    const { container } = render(
      <LineChart
        data={data}
        xKey="year"
        xScale="linear"
        series={series}
        width={320}
        height={240}
        title="Callouts"
        callouts={[
          {
            id: "one",
            x: 2024,
            y: 60,
            title: "Erste Erklärung",
            text: "Donaudampfschifffahrtsgesellschaft",
            priority: 2,
          },
          {
            id: "two",
            x: 2026,
            y: 90,
            title: "Zweite Erklärung",
            text: "Lange deutsche Wörter bleiben lesbar",
            priority: 1,
          },
        ]}
      />,
    );
    expect(container.querySelector("[data-kamod-chart-callout-mode='list']")).not.toBeNull();
    const list = container.querySelector("[data-kamod-chart-callout-list]");
    expect(list?.textContent).toContain("Erste Erklärung");
    expect(list?.textContent).toContain("Zweite Erklärung");
    const surface = container.querySelector("[data-kamod-chart-surface]") as SVGSVGElement;
    fireEvent.keyDown(surface, { key: "ArrowRight" });
    expect(surface.getAttribute("tabindex")).toBe("0");
  });

  it("places boxes at 768 px and works on AreaChart with a category axis", () => {
    const months = [
      { month: "Jan", value: 4 },
      { month: "Feb", value: 7 },
    ];
    const { container } = render(
      <AreaChart
        data={months}
        xKey="month"
        series={[{ key: "value", id: "value", label: "Wert" }]}
        width={768}
        height={280}
        callouts={[{ id: "feb", x: "Feb", y: 7, title: "Februar", text: "Höchstwert" }]}
      />,
    );
    expect(container.querySelector("[data-kamod-chart-callout-mode='boxes']")).not.toBeNull();
    expect(container.querySelector("[data-kamod-chart-callout='feb']")).not.toBeNull();
  });

  it("serializes callout text during SSR", () => {
    const markup = renderToString(
      <LineChart
        data={data}
        xKey="year"
        series={series}
        width={768}
        height={280}
        callouts={[
          {
            id: "gap",
            x: 2025,
            y: 75,
            title: "2025",
            text: "2025 fehlt eine Meldung",
          },
        ]}
      />,
    );
    expect(markup).toContain("2025 fehlt eine Meldung");
  });
});
