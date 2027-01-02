import { hydrate } from "preact";
import renderToString from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { render } from "./testing-library";
import { LineChart } from "../src/charts/line-chart";
import { EditorialChart } from "../src/editorial/editorial-chart";
import { evaluateEditorialReadiness } from "../src/editorial/metadata";
import { serializeEditorialCsv } from "../src/editorial/csv";
import { serializeEditorialSvg } from "../src/editorial/svg-export";
import { isSafeHttpUrl } from "../src/editorial/urls";
import { defaultEditorialLabels } from "../src/editorial/labels";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const rows = [
  { year: 2024, points: 100 },
  { year: 2025, points: null },
  { year: 2026, points: 160 },
];

const figure = (id: string, title: string) => (
  <EditorialChart
    id={id}
    title={title}
    subtitle="Untertitel"
    unit="Ladepunkte"
    takeaway="Die Summe steigt."
    sources={[
      { label: "Amt", href: "https://example.com/data" },
      { label: "Bad", href: "javascript:alert(1)" },
    ]}
    dataStand="2026-12-31"
    credit="Redaktion"
    methodology="Nur vollständige Jahre."
    status="publication"
    table={{
      data: rows,
      columns: [
        { id: "year", header: "Jahr", accessor: "year" },
        { id: "points", header: "Wert", accessor: "points" },
      ],
    }}
  >
    <LineChart
      data={rows}
      xKey="year"
      series={[{ key: "points", label: "Punkte" }]}
      width={360}
      height={200}
      title={title}
    />
  </EditorialChart>
);

describe("EditorialChart", () => {
  it("renders two independent figures with unique ids and safe sources", () => {
    const { container } = render(
      <article>
        {figure("one", "Erste Grafik mit einem sehr langen deutschsprachigen Titel")}
        {figure("two", "Deuxième graphique avec un titre français particulièrement long")}
      </article>,
    );
    const figures = container.querySelectorAll("[data-kamod-editorial-chart]");
    expect(figures).toHaveLength(2);
    expect(container.querySelector("#one-title")).not.toBeNull();
    expect(container.querySelector("#two-title")).not.toBeNull();
    expect(container.querySelectorAll("a")).toHaveLength(2);
    expect(container.textContent).toContain("2026-12-31");
    expect(container.innerHTML).not.toContain("javascript:");
    const ids = [...container.querySelectorAll("[id]")].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("warns on a draft and rejects unsafe URLs", () => {
    expect(isSafeHttpUrl("https://example.com")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(evaluateEditorialReadiness({ title: "T" }, defaultEditorialLabels).missing).toEqual([
      "sources",
      "data stand",
    ]);
    const { container } = render(
      <EditorialChart id="draft" title="Entwurf" status="draft">
        <LineChart
          data={[] as { year: number; points: number | null }[]}
          xKey="year"
          series={[{ key: "points" }]}
          width={320}
          height={180}
        />
      </EditorialChart>,
    );
    expect(container.querySelector("[data-kamod-editorial-warning]")?.textContent).toContain(
      "sources",
    );
  });

  it("keeps sources in SSR markup and hydrates without duplicate ids", () => {
    const markup = renderToString(figure("ssr", "SSR Titel"));
    expect(markup).toContain("https://example.com/data");
    expect(markup).toContain("2026-12-31");
    const host = document.createElement("div");
    host.innerHTML = markup;
    document.body.appendChild(host);
    hydrate(figure("ssr", "SSR Titel"), host);
    expect(host.querySelectorAll("#ssr-title")).toHaveLength(1);
    host.remove();
  });

  it("exports standalone SVG metadata and published CSV fields", () => {
    const { container } = render(figure("export", "Export Titel"));
    const svg = container.querySelector("[data-kamod-chart-surface]") as SVGSVGElement;
    const before = svg.outerHTML;
    const exported = serializeEditorialSvg(svg, {
      metadata: {
        title: "Export Titel & <Hinweis>",
        takeaway: "Kernaussage",
        sources: [{ label: "Amt", href: "https://example.com/data" }],
        dataStand: "2026-12-31",
        filterNote: "ZH",
      },
    });
    expect(svg.outerHTML).toBe(before);
    expect(exported).toContain("Export Titel &amp; &lt;Hinweis&gt;");
    expect(exported).toContain("https://example.com/data");
    expect(exported).toContain("2026-12-31");
    expect(exported).toContain("Filter");

    const csv = serializeEditorialCsv({
      data: [
        { year: 2024, canton: "ZH", points: 60, secret: "no" },
        { year: 2024, canton: "BE", points: 40, secret: "no" },
        { year: 2025, canton: "ZH", points: 75, secret: "no" },
      ],
      columns: [
        { key: "year", header: "year", value: (row) => row.year },
        { key: "canton", header: "canton", value: (row) => row.canton },
        { key: "points", header: "points", unit: "points", value: (row) => row.points },
        { key: "secret", header: "secret", value: (row) => row.secret },
      ],
      publishedKeys: ["year", "canton", "points"],
      visibleRowFilter: (row) => row.canton === "ZH",
    });
    expect(csv).toContain("year,canton,points (points)");
    expect(csv).toContain("2024,ZH,60");
    expect(csv).not.toContain("BE");
    expect(csv).not.toContain("secret");

    const completeness = serializeEditorialCsv({
      data: [],
      columns: [],
      completeness: [
        {
          period: 2024,
          value: 100,
          partial: 100,
          valid: 3,
          expected: 3,
          status: "complete",
          message: null,
          sourceIndices: [0, 1, 2],
        },
        {
          period: 2025,
          value: null,
          partial: 80,
          valid: 2,
          expected: 3,
          status: "incomplete",
          message: "2 von 3 Meldungen",
          sourceIndices: [3, 5],
        },
        {
          period: 2024,
          value: 0,
          partial: 0,
          valid: 1,
          expected: 1,
          status: "complete",
          message: null,
          sourceIndices: [2],
        },
      ],
    });
    expect(completeness).toContain("status");
    expect(completeness).toContain("valid");
    expect(completeness).toContain("expected");
    expect(completeness).toContain("partial");
    expect(completeness).toContain("2025,,incomplete,2,3,80");
    expect(completeness).toMatch(/2024,0,complete,1,1,0/);
  });

  it("does not statically import the PNG entry", async () => {
    const source = await readFile(
      resolve(process.cwd(), "src/editorial/editorial-chart.tsx"),
      "utf8",
    );
    const index = await readFile(resolve(process.cwd(), "src/editorial/index.ts"), "utf8");
    expect(source).toMatch(/import\(["']\.\.\/export\/png-entry["']\)/);
    expect(source).not.toMatch(/from ["']\.\.\/export\/png/);
    expect(index).not.toMatch(/png/);
  });
});
