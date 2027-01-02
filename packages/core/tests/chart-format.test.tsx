import { hydrate } from "preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it, vi } from "vitest";
import { LineChart } from "../src/charts/line-chart";
import { BarChart } from "../src/charts/bar-chart";
import { ComposedChart } from "../src/charts/composed-chart";
import { ChartFormatProvider } from "../src/formatting/chart-format-context";
import { formatChartAxisValue } from "../src/formatting/chart-format";
import { serializeChartDataCsv } from "../src/export/csv";
import { fireEvent, render } from "./testing-library";

const yearRows = [
  { year: 2019, value: 0 },
  { year: 2025, value: 0.5 },
  { year: 2026, value: 23 },
];

describe("chart format locale", () => {
  it("formats y-axis ticks with de-CH when format.locale is set", () => {
    const markup = renderToString(
      <LineChart
        data={[
          { date: new Date("2024-06-01"), value: 1500.5 },
          { date: new Date("2024-07-01"), value: 2200 },
        ]}
        xKey="date"
        xScale="time"
        format={{ locale: "de-CH", number: { maximumFractionDigits: 0 } }}
        series={[{ key: "value", id: "value", label: "Value" }]}
        width={640}
        height={320}
      />,
    );
    expect(markup).toContain("1'600");
    expect(markup).toContain("Juni 2024");
  });
});

describe("semantic axis formats", () => {
  it("keeps integer years on a linear axis and in the tooltip", () => {
    const markup = renderToString(
      <LineChart
        data={yearRows}
        xKey="year"
        xScale="linear"
        format={{ locale: "de-CH", x: { kind: "year" } }}
        series={[{ key: "value", id: "value", label: "Value" }]}
        width={640}
        height={320}
        tooltip
      />,
    );
    expect(markup).toContain(">2025<");
    expect(markup).not.toContain("2'025");
    expect(markup).not.toContain("1970");

    const { container } = render(
      <LineChart
        data={yearRows}
        xKey="year"
        xScale="linear"
        format={{ locale: "de-CH", x: { kind: "year" } }}
        series={[{ key: "value", id: "value", label: "Value" }]}
        width={640}
        height={320}
        tooltip
      />,
    );
    const surface = container.querySelector("[data-kamod-chart-surface]");
    fireEvent.keyDown(surface!, { key: "Home" });
    fireEvent.keyDown(surface!, { key: "ArrowRight" });
    expect(container.textContent).toContain("2025");
    expect(container.textContent).not.toContain("1970");
  });

  it("does not turn linear numbers into 1970 dates when locale is set", () => {
    const markup = renderToString(
      <LineChart
        data={yearRows}
        xKey="year"
        xScale="linear"
        format={{ locale: "de-CH" }}
        series={[{ key: "value", id: "value", label: "Value" }]}
        width={640}
        height={320}
      />,
    );
    expect(markup).toContain("2025");
    expect(markup).not.toContain("1970");
  });

  it("formats time-scale timestamps as dates in UTC and Europe/Zurich", () => {
    const stamp = Date.UTC(2025, 0, 1, 23, 0, 0);
    const utc = formatChartAxisValue(stamp, {
      format: { locale: "en-GB", timeZone: "UTC", x: { kind: "date" } },
      axis: "x",
      xScale: "time",
    });
    const zurich = formatChartAxisValue(stamp, {
      format: { locale: "en-GB", timeZone: "Europe/Zurich", x: { kind: "date" } },
      axis: "x",
      xScale: "time",
    });
    expect(utc).toMatch(/1 Jan 2025/);
    expect(zurich).toMatch(/2 Jan 2025/);
  });

  it("formats real Date values, 0, 0.5, de-CH and fr-CH", () => {
    expect(
      formatChartAxisValue(new Date("2025-06-01T00:00:00.000Z"), {
        format: { locale: "fr-CH", timeZone: "UTC" },
        axis: "x",
        xScale: "time",
      }),
    ).toMatch(/2025/);
    expect(formatChartAxisValue(0, { format: { locale: "de-CH" }, axis: "y" })).toBe("0");
    expect(formatChartAxisValue(0.5, { format: { locale: "de-CH" }, axis: "y" })).toBe("0.5");
    expect(
      formatChartAxisValue(0.5, {
        format: { locale: "fr-CH", number: { minimumFractionDigits: 1 } },
        axis: "y",
      }),
    ).toBe("0,5");
  });

  it("does not label fractional year ticks as whole years", () => {
    expect(
      formatChartAxisValue(2025.5, {
        format: { x: { kind: "year" } },
        axis: "x",
        xScale: "linear",
      }),
    ).toBe("");
  });

  it("keeps percent fractions distinct from already scaled percentages", () => {
    expect(
      formatChartAxisValue(0.23, {
        format: { locale: "en-US", number: { style: "percent", maximumFractionDigits: 0 } },
        axis: "y",
      }),
    ).toBe("23%");
    expect(
      formatChartAxisValue(23, {
        format: { locale: "en-US", y: { unit: "%" } },
        axis: "y",
      }),
    ).toBe("23 %");
  });

  it("formats a time-scale chart as a calendar date", () => {
    const markup = renderToString(
      <LineChart
        data={[
          { date: new Date("2025-01-01T00:00:00.000Z"), value: 4 },
          { date: new Date("2025-06-01T00:00:00.000Z"), value: 8 },
        ]}
        xKey="date"
        xScale="time"
        format={{ locale: "en-GB", timeZone: "UTC" }}
        series={[{ key: "value", id: "value", label: "Value" }]}
        width={640}
        height={320}
      />,
    );
    expect(markup).toMatch(/2025/);
    expect(markup).not.toContain("1970");
  });

  it("lets explicit tick callbacks win and inherits provider locale", () => {
    const markup = renderToString(
      <ChartFormatProvider value={{ locale: "de-CH", x: { kind: "year" } }}>
        <LineChart
          data={yearRows}
          xKey="year"
          xScale="linear"
          series={[{ key: "value", id: "value", label: "Value" }]}
          width={640}
          height={320}
        />
      </ChartFormatProvider>,
    );
    expect(markup).toContain("2025");
    expect(markup).not.toContain("2'025");

    const { container } = render(
      <LineChart
        data={yearRows}
        xKey="year"
        xScale="linear"
        format={{ locale: "de-CH", x: { kind: "year" } }}
        tooltip={{ formatLabel: () => "custom-year" }}
        series={[{ key: "value", id: "value", label: "Value", valueFormat: () => "custom-value" }]}
        width={640}
        height={320}
      />,
    );
    const surface = container.querySelector("[data-kamod-chart-surface]");
    fireEvent.keyDown(surface!, { key: "Home" });
    expect(container.textContent).toContain("custom-year");
    expect(container.textContent).toContain("custom-value");
  });

  it("formats horizontal bars, composed charts, SSR and hydration", () => {
    const bar = renderToString(
      <BarChart
        data={yearRows}
        xKey="year"
        orientation="horizontal"
        format={{ locale: "de-CH", x: { kind: "year" }, y: { kind: "number" } }}
        series={[{ key: "value", id: "value", label: "Value" }]}
        width={640}
        height={320}
        valueLabels
      />,
    );
    expect(bar).toContain("0.5");
    expect(bar).toContain("2025");
    expect(bar).not.toContain("1970");

    const composed = renderToString(
      <ComposedChart
        data={yearRows}
        xKey="year"
        xScale="linear"
        format={{ x: { kind: "year" }, locale: "de-CH" }}
        series={[{ type: "line", key: "value", id: "value", label: "Value" }]}
        width={640}
        height={320}
      />,
    );
    expect(composed).toContain("2025");
    expect(composed).not.toContain("1970");

    const Chart = () => (
      <LineChart
        id="year-format"
        data={yearRows}
        xKey="year"
        xScale="linear"
        format={{ locale: "de-CH", x: { kind: "year" } }}
        series={[{ key: "value", id: "value", label: "Value" }]}
        width={640}
        height={320}
      />
    );
    const html = renderToString(<Chart />);
    const errors: unknown[][] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      errors.push(args);
    });
    const host = document.createElement("div");
    host.innerHTML = html;
    hydrate(<Chart />, host);
    spy.mockRestore();
    expect(errors.filter((args) => /hydrat|mismatch/i.test(String(args[0])))).toEqual([]);
    expect(host.textContent).toContain("2025");
  });

  it("keeps CSV years machine-readable", () => {
    const csv = serializeChartDataCsv({
      data: yearRows,
      columns: [
        { key: "year", header: "year", value: (row) => row.year },
        { key: "value", header: "value", value: (row) => row.value },
      ],
    });
    expect(csv).toContain("2025,0.5");
    expect(csv).not.toContain("2'025");
  });
});
