import { ComposedChart } from "@kamod-ch/charts/composed";
import type { JSX } from "preact";
import { chartColors } from "../../data/datasets";
import { ExampleFrame } from "../shared/ExampleFrame";

const recruiting = [
  { month: "Jan", calls: 42, applications: 18 },
  { month: "Feb", calls: 36, applications: 22 },
  { month: "Mar", calls: 28, applications: 15 },
  { month: "Apr", calls: 51, applications: 28 },
];

const snippet = `import { ComposedChart } from "@kamod-ch/charts/composed";

const recruiting = [
  { month: "Jan", calls: 42, applications: 18 },
  { month: "Feb", calls: 36, applications: 22 },
  { month: "Mar", calls: 28, applications: 15 },
  { month: "Apr", calls: 51, applications: 28 },
];

<ComposedChart
  data={recruiting}
  xKey="month"
  series={[
    { type: "area", key: "applications", label: "Applications" },
    { type: "bar", key: "calls", label: "Calls" },
    { type: "line", key: () => 30, id: "target", label: "Target" },
  ]}
  referenceLines={[{ y: 30, label: "Target" }]}
  showLegend
  tooltip
  title="Recruiting"
  description="Calls, applications, and a target on one axis."
/>`;

export function ComposedHeroDemo(): JSX.Element {
  return (
    <ComposedChart
      data={recruiting}
      xKey="month"
      series={[
        { type: "area", key: "applications", label: "Applications", color: chartColors.secondary },
        { type: "bar", key: "calls", label: "Calls", color: chartColors.primary },
        { type: "line", key: () => 30, id: "target", label: "Target", color: chartColors.tertiary },
      ]}
      referenceLines={[{ y: 30, label: "Target" }]}
      showLegend
      tooltip
      height={320}
      initialWidth={720}
      responsive
      title="Recruiting"
      description="Calls, applications, and a target on one axis."
    />
  );
}

const views = [
  { month: "Jan", views: 1800, conversion: 0.045 },
  { month: "Feb", views: 900, conversion: 0.03 },
];

const dualSnippet = `import { ComposedChart } from "@kamod-ch/charts/composed";

<ComposedChart
  data={views}
  xKey="month"
  yAxes={[
    { id: "count", label: "Views" },
    {
      id: "rate",
      orientation: "right",
      format: {
        locale: "de-DE",
        number: { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 },
      },
    },
  ]}
  series={[
    { type: "bar", key: "views", label: "Views", yAxisId: "count" },
    { type: "line", key: "conversion", label: "Conversion", yAxisId: "rate" },
  ]}
  showLegend
  tooltip
/>`;

export function ComposedDualDemo(): JSX.Element {
  return (
    <ComposedChart
      data={views}
      xKey="month"
      yAxes={[
        { id: "count", label: "Views" },
        {
          id: "rate",
          orientation: "right",
          format: {
            locale: "de-DE",
            number: { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 },
          },
        },
      ]}
      series={[
        { type: "bar", key: "views", label: "Views", yAxisId: "count", color: chartColors.primary },
        {
          type: "line",
          key: "conversion",
          label: "Conversion",
          yAxisId: "rate",
          color: chartColors.tertiary,
        },
      ]}
      showLegend
      tooltip
      height={320}
      initialWidth={720}
      responsive
      title="Views and conversion"
      description="Counts stay on the left axis. The rate uses a percent format on the right."
    />
  );
}

export function ComposedExamples(): JSX.Element {
  return (
    <div class="not-prose my-6 space-y-6">
      <ExampleFrame
        id="recruiting"
        title="Calls, applications, and a target"
        description="One y domain covers the bars, the area, and the target line. The reference sits on that same domain."
        code={snippet}
        preview={<ComposedHeroDemo />}
      />
      <ExampleFrame
        id="two-axes"
        title="Views and conversion"
        description="The series share one x cursor. Each value is formatted on its own y axis. Hiding the rate leaves the count domain unchanged."
        code={dualSnippet}
        preview={<ComposedDualDemo />}
      />
    </div>
  );
}
