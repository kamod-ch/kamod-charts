import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { hydrate } from "preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it, vi } from "vitest";
import { AreaChart } from "../src/charts/area-chart";
import { LineChart } from "../src/charts/line-chart";

const rows = [
  "2024-01-01T00:00:00.000Z",
  "2024-01-02T00:00:00.000Z",
  "2024-01-03T00:00:00.000Z",
].map((iso, index) => ({
  t: new Date(iso),
  revenue: [2, 5, 3][index] ?? 0,
  cost: [1, 2, 4][index] ?? 0,
}));

const Dashboard = () => (
  <main>
    <h1>Server dashboard</h1>
    <p>Text alternative for the revenue and cost charts.</p>
    <LineChart
      id="ssr-line"
      data={rows}
      xKey="t"
      xScale="time"
      format={{ locale: "de-CH", timeZone: "Europe/Zurich" }}
      series={[{ key: "revenue", id: "revenue", label: "Revenue", color: "var(--chart-1)" }]}
      width={640}
      height={240}
      initialWidth={640}
      clipPlotArea
      legend={{}}
      title="Revenue"
      description="Server rendered revenue in Europe/Zurich."
      defs={
        <linearGradient id="ssr-line-gradient" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="var(--chart-1)" />
          <stop offset="100%" stop-color="transparent" />
        </linearGradient>
      }
    />
    <AreaChart
      id="ssr-area"
      data={rows}
      xKey="t"
      xScale="time"
      format={{ locale: "de-CH", timeZone: "Europe/Zurich" }}
      series={[{ key: "cost", id: "cost", label: "Cost", color: "var(--chart-2)" }]}
      width={640}
      height={240}
      initialWidth={640}
      clipPlotArea
      title="Cost"
      description="Server rendered cost in Europe/Zurich."
    />
  </main>
);

describe("ssr dashboard", () => {
  it("renders two charts with stable ids, a gradient, and clipping", () => {
    const html = renderToString(<Dashboard />);
    expect(html).toContain("Server rendered revenue");
    expect(html).toContain("Text alternative");
    expect(html).toContain('id="ssr-line"');
    expect(html).toContain('id="ssr-area"');
    expect(html).toContain("ssr-line-gradient");
    expect(html).toContain("clipPath");
    expect(html.match(/id="ssr-line"/g)).toHaveLength(1);
    const errors: unknown[][] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      errors.push(args);
    });
    const host = document.createElement("div");
    host.innerHTML = html;
    hydrate(<Dashboard />, host);
    spy.mockRestore();
    expect(errors.filter((args) => /hydrat|mismatch|duplicate/i.test(String(args[0])))).toEqual([]);
    expect(host.querySelectorAll("#ssr-line")).toHaveLength(1);
    expect(host.querySelectorAll("#ssr-area")).toHaveLength(1);
    const directory = resolve(process.cwd(), "../browser-fixture/public");
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      resolve(directory, "ssr-dashboard.html"),
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>SSR dashboard</title></head><body>${html}</body></html>`,
    );
  });
});
