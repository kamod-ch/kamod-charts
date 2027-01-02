export type ChartKind =
  | "line"
  | "area"
  | "bar"
  | "pie"
  | "donut"
  | "scatter"
  | "composed"
  | "funnel"
  | "heatmap"
  | "radar"
  | "radial-bar"
  | "gauge"
  | "treemap"
  | "waterfall"
  | "candlestick"
  | "sankey"
  | "sunburst"
  | "box-plot"
  | "calendar-heatmap";

export type GalleryExample = {
  id: string;
  title: string;
  description: string;
  kind: ChartKind;
  href: string;
  tags: readonly (
    | "basic"
    | "series"
    | "colors"
    | "responsive"
    | "tooltip"
    | "legend"
    | "empty"
    | "sizeKey"
    | "categoryKey"
    | "referenceAreas"
  )[];
};

export const galleryExamples = [
  {
    id: "line-basic",
    title: "Revenue over time",
    description: "Single-series line for monthly revenue.",
    kind: "line",
    href: "/charts/line#basic",
    tags: ["basic", "tooltip"],
  },
  {
    id: "line-multi",
    title: "Revenue vs costs",
    description: "Multiple series with legend and tooltip.",
    kind: "line",
    href: "/charts/line#multiple-series",
    tags: ["series", "legend", "tooltip"],
  },
  {
    id: "area-basic",
    title: "Smooth revenue area",
    description: "Filled area with monotoneX smoothing.",
    kind: "area",
    href: "/charts/area#basic-smooth",
    tags: ["basic"],
  },
  {
    id: "area-stacked",
    title: "Stacked costs",
    description: "Stacked areas for revenue and costs.",
    kind: "area",
    href: "/charts/area#stacked",
    tags: ["series", "tooltip"],
  },
  {
    id: "area-gradient",
    title: "Gradient fill",
    description: "Theme-aware vertical gradient fade.",
    kind: "area",
    href: "/charts/area#gradient-fill",
    tags: ["colors"],
  },
  {
    id: "area-markers",
    title: "Point markers",
    description: "Area series with showPoints enabled.",
    kind: "area",
    href: "/charts/area#markers-on",
    tags: ["tooltip"],
  },
  {
    id: "bar-sized-vertical",
    title: "Sized vertical bars",
    description: "maxBarSize cap with rounded corners.",
    kind: "bar",
    href: "/charts/bar#sized-vertical",
    tags: ["basic", "responsive"],
  },
  {
    id: "bar-horizontal-labels",
    title: "Horizontal categories",
    description: "Long labels on the Y axis.",
    kind: "bar",
    href: "/charts/bar#horizontal-long-labels",
    tags: ["basic"],
  },
  {
    id: "bar-grouped-legend",
    title: "Grouped with legend",
    description: "Multi-series side-by-side with toggles.",
    kind: "bar",
    href: "/charts/bar#grouped-legend",
    tags: ["series", "legend", "tooltip"],
  },
  {
    id: "bar-stacked",
    title: "Stacked composition",
    description: "Part-to-whole bars per category.",
    kind: "bar",
    href: "/charts/bar#stacked-series",
    tags: ["series", "tooltip"],
  },
  {
    id: "bar-signed-fill",
    title: "Signed fill accessor",
    description: "Per-bar color with explicit sign labels.",
    kind: "bar",
    href: "/charts/bar#signed-fill",
    tags: ["colors"],
  },
  {
    id: "bar-value-labels",
    title: "Formatted labels",
    description: "Outside labels with custom format.",
    kind: "bar",
    href: "/charts/bar#value-labels",
    tags: ["tooltip"],
  },
  {
    id: "bar-stacked-compact",
    title: "Compact stacked tile",
    description: "Short frame with legend and tooltip.",
    kind: "bar",
    href: "/charts/bar#stacked-compact",
    tags: ["series", "legend", "tooltip", "responsive"],
  },
  {
    id: "bar-carrier-mtd",
    title: "MTD reference band",
    description: "Category highlight behind grouped bars.",
    kind: "bar",
    href: "/charts/bar#carrier-mtd",
    tags: ["series", "legend"],
  },
  {
    id: "pie-basic",
    title: "Legend and tooltip",
    description: "Basic pie with Intl-formatted value and percent tooltips.",
    kind: "pie",
    href: "/charts/pie#basic",
    tags: ["legend", "tooltip"],
  },
  {
    id: "pie-donut",
    title: "Donut innerRadius",
    description: "Donut hole via innerRadius with outside labels.",
    kind: "pie",
    href: "/charts/pie#donut",
    tags: ["colors"],
  },
  {
    id: "pie-rose",
    title: "Rose chart",
    description: "Equal angles with sqrt-scaled radii.",
    kind: "pie",
    href: "/charts/pie#rose",
    tags: ["basic", "tooltip"],
  },
  {
    id: "pie-carrier",
    title: "Carrier capacity",
    description: "Operational donut with center utilization KPI.",
    kind: "pie",
    href: "/charts/pie#carrier-capacity",
    tags: ["legend", "colors"],
  },
  {
    id: "donut-revenue",
    title: "Revenue split",
    description: "Full donut with legend, center total, and tooltip.",
    kind: "donut",
    href: "/charts/donut#revenue-split",
    tags: ["legend", "tooltip", "responsive"],
  },
  {
    id: "donut-kpi",
    title: "KPI storage ring",
    description: "Used vs available with center utilization label.",
    kind: "donut",
    href: "/charts/donut#kpi-ring",
    tags: ["colors"],
  },
  {
    id: "donut-half",
    title: "Half-year progress",
    description: "Semicircle with total below the arc.",
    kind: "donut",
    href: "/charts/donut#half-donut",
    tags: ["legend", "tooltip"],
  },
  {
    id: "scatter-basic",
    title: "Basic scatter",
    description: "Default markers with grid and tooltip.",
    kind: "scatter",
    href: "/charts/scatter#basic",
    tags: ["basic"],
  },
  {
    id: "scatter-bubble",
    title: "Sized bubbles",
    description: "sqrt-scaled radius from a third numeric field.",
    kind: "scatter",
    href: "/charts/scatter#bubble-sized",
    tags: ["sizeKey"],
  },
  {
    id: "scatter-cargo",
    title: "Air cargo lanes",
    description: "Rate vs transit with tonnage and region color.",
    kind: "scatter",
    href: "/charts/scatter#air-cargo-rate",
    tags: ["categoryKey", "referenceAreas"],
  },
  {
    id: "line-empty",
    title: "Empty state",
    description: "Default empty rendering when data is missing.",
    kind: "line",
    href: "/charts/line#empty-state",
    tags: ["empty"],
  },
  {
    id: "line-responsive",
    title: "Responsive line",
    description: "Charts that follow container width.",
    kind: "line",
    href: "/foundations/responsive-charts",
    tags: ["responsive"],
  },
  {
    id: "bar-colors",
    title: "Custom palette",
    description: "Series colors via CSS chart tokens.",
    kind: "bar",
    href: "/foundations/colors-and-themes",
    tags: ["colors"],
  },
  {
    id: "histogram-latency",
    title: "Latency histogram",
    description: "Bin synthetic API response times with BarChart.",
    kind: "bar",
    href: "/recipes/histogram",
    tags: ["basic"],
  },
  {
    id: "scrollytelling",
    title: "Charging scrollytelling",
    description: "Three-step story with a stable chart and no forced scrolling.",
    kind: "line",
    href: "/recipes/scrollytelling",
    tags: ["basic"],
  },
  {
    id: "composed-recruiting",
    title: "Calls, applications, and target",
    description: "Bars, area, and a line share one categorical axis and one y domain.",
    kind: "composed",
    href: "/charts/composed#recruiting",
    tags: ["series", "legend", "tooltip"],
  },
  {
    id: "monitoring-demo",
    title: "Monitoring dashboard",
    description: "Simulated live CPU, RAM, and network charts with sparkline KPIs.",
    kind: "line",
    href: "/examples/monitoring",
    tags: ["responsive", "series"],
  },
  {
    id: "devjobs-dashboard",
    title: "Devjobs recruiting",
    description: "Synthetic weekly calls, applications, and conversion rate.",
    kind: "composed",
    href: "/examples/devjobs",
    tags: ["responsive", "tooltip"],
  },
  {
    id: "funnel-hiring",
    title: "Hiring funnel",
    description: "Impressions, clicks, and applications with start and previous shares.",
    kind: "funnel",
    href: "/charts/funnel",
    tags: ["basic"],
  },
  {
    id: "heatmap-latency",
    title: "Latency heatmap",
    description: "Synthetic API latency by day and hour.",
    kind: "heatmap",
    href: "/charts/heatmap",
    tags: ["basic"],
  },
  {
    id: "radar-quality",
    title: "Quality radar",
    description: "Shared scale for synthetic quality metrics.",
    kind: "radar",
    href: "/charts/radar",
    tags: ["series"],
  },
  {
    id: "radial-storage",
    title: "Storage use",
    description: "Disk use for several devices on one radial scale.",
    kind: "radial-bar",
    href: "/charts/radial-bar",
    tags: ["series", "legend"],
  },
  {
    id: "gauge-syncding",
    title: "Syncding gauge",
    description: "Single value with a text status and no required motion.",
    kind: "gauge",
    href: "/charts/gauge",
    tags: ["basic"],
  },
  {
    id: "treemap-storage",
    title: "Folder sizes",
    description: "Synthetic folder sizes. Logs split into App and Sys.",
    kind: "treemap",
    href: "/charts/treemap",
    tags: ["basic"],
  },
  {
    id: "waterfall-revenue",
    title: "Revenue bridge",
    description: "Opening balance, changes, a subtotal, and the closing total.",
    kind: "waterfall",
    href: "/charts/waterfall",
    tags: ["basic"],
  },
  {
    id: "candlestick-session",
    title: "Synthetic session",
    description: "OHLC candles with a missing day left empty and no invented prices.",
    kind: "candlestick",
    href: "/charts/candlestick",
    tags: ["basic"],
  },
  {
    id: "sankey-flow",
    title: "Directed flow",
    description: "Four nodes whose last node receives the sum of the incoming links.",
    kind: "sankey",
    href: "/charts/sankey",
    tags: ["basic"],
  },
  {
    id: "sunburst-storage",
    title: "Storage sunburst",
    description: "The same folder sizes as the treemap, split by angle.",
    kind: "sunburst",
    href: "/charts/sunburst",
    tags: ["basic"],
  },
  {
    id: "box-latency",
    title: "API latency",
    description: "Quartiles, whiskers, and one outlier from synthetic timings.",
    kind: "box-plot",
    href: "/charts/box-plot",
    tags: ["basic"],
  },
  {
    id: "calendar-activity",
    title: "Activity calendar",
    description: "Synthetic daily counts for 2024, including 29 February.",
    kind: "calendar-heatmap",
    href: "/charts/calendar-heatmap",
    tags: ["basic"],
  },
] as const satisfies readonly GalleryExample[];

export type GalleryExampleId = (typeof galleryExamples)[number]["id"];

const galleryIdList: readonly GalleryExampleId[] = galleryExamples.map((example) => example.id);
if (new Set(galleryIdList).size !== galleryIdList.length) {
  throw new Error("Gallery example ids must be unique.");
}
