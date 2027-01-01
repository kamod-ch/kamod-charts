import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { docsFaviconHeadLinks } from "@kamod-ch/brand";
import { defineConfig } from "@kamod-ch/preactpress/config";
import { getThemeInitScript } from "@kamod-ch/themes";
import tailwindcss from "@tailwindcss/vite";

const configDir = dirname(fileURLToPath(import.meta.url));
const chartsSrc = resolve(configDir, "../../core/src");
const chartsRoot = resolve(configDir, "../../core");
const isGithubPages =
  process.env.GITHUB_ACTIONS === "true" || process.env.KAMOD_DOCS_BASE === "github-pages";
const base = process.env.VITE_BASE_PATH ?? (isGithubPages ? "/kamod-charts/" : "/");

export default defineConfig({
  theme: "./theme/Layout.tsx",
  srcExclude: [
    "README.md",
    "dist/**",
    "components/**",
    "data/**",
    "styles/**",
    "public/**",
    "node_modules/**",
  ],
  site: {
    title: "kamod charts",
    description:
      "Preact-native, SVG-first chart components. Accessible, composable, and ready for production dashboards.",
    url: "https://kamod-ch.github.io",
    base,
  },
  markdown: {
    html: false,
    linkify: true,
    typographer: true,
  },
  head: [
    ...docsFaviconHeadLinks(base),
    [
      "link",
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap",
      },
    ],
    ["script", { type: "text/javascript" }, getThemeInitScript({ defaultScheme: "system" })],
  ],
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: [
        {
          find: "@kamod-ch/charts/theme.css",
          replacement: resolve(chartsSrc, "theme/tokens.css"),
        },
        {
          find: "@kamod-ch/charts/funnel",
          replacement: resolve(chartsSrc, "charts/funnel-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/gauge",
          replacement: resolve(chartsSrc, "charts/gauge-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/treemap",
          replacement: resolve(chartsSrc, "charts/treemap-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/waterfall",
          replacement: resolve(chartsSrc, "charts/waterfall-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/comparison",
          replacement: resolve(chartsSrc, "charts/comparison-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/small-multiples",
          replacement: resolve(chartsSrc, "charts/small-multiples.tsx"),
        },
        {
          find: "@kamod-ch/charts/survey",
          replacement: resolve(chartsSrc, "charts/survey-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/map",
          replacement: resolve(chartsSrc, "charts/canton-map.tsx"),
        },
        {
          find: "@kamod-ch/charts/candlestick",
          replacement: resolve(chartsSrc, "charts/candlestick-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/sankey",
          replacement: resolve(chartsSrc, "charts/sankey-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/sunburst",
          replacement: resolve(chartsSrc, "charts/sunburst-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/box-plot",
          replacement: resolve(chartsSrc, "charts/box-plot-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/calendar-heatmap",
          replacement: resolve(chartsSrc, "charts/calendar-heatmap-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/heatmap",
          replacement: resolve(chartsSrc, "charts/heatmap-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/radar",
          replacement: resolve(chartsSrc, "charts/radar-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/radial-bar",
          replacement: resolve(chartsSrc, "charts/radial-bar-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/composed",
          replacement: resolve(chartsSrc, "charts/composed-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/line",
          replacement: resolve(chartsSrc, "charts/line-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/area",
          replacement: resolve(chartsSrc, "charts/area-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/bar",
          replacement: resolve(chartsSrc, "charts/bar-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/pie",
          replacement: resolve(chartsSrc, "charts/pie-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/donut",
          replacement: resolve(chartsSrc, "charts/donut-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/scatter",
          replacement: resolve(chartsSrc, "charts/scatter-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/motion",
          replacement: resolve(chartsSrc, "motion/index.ts"),
        },
        {
          find: "@kamod-ch/charts/accessibility",
          replacement: resolve(chartsSrc, "accessibility/index.ts"),
        },
        {
          find: "@kamod-ch/charts/primitives",
          replacement: resolve(chartsSrc, "primitives/index.ts"),
        },
        {
          find: "@kamod-ch/charts/core",
          replacement: resolve(chartsSrc, "core/index.ts"),
        },
        {
          find: "@kamod-ch/charts/export/png",
          replacement: resolve(chartsSrc, "export/png-entry.ts"),
        },
        {
          find: "@kamod-ch/charts/export",
          replacement: resolve(chartsSrc, "export/index.ts"),
        },
        {
          find: "@kamod-ch/charts/editorial",
          replacement: resolve(chartsSrc, "editorial/index.ts"),
        },
        {
          find: "@kamod-ch/charts/multi-pane",
          replacement: resolve(chartsSrc, "charts/multi-pane-chart.tsx"),
        },
        {
          find: "@kamod-ch/charts/runtime",
          replacement: resolve(chartsSrc, "runtime/index.ts"),
        },
        {
          find: "@kamod-ch/charts/data",
          replacement: resolve(chartsSrc, "data/index.ts"),
        },
        {
          find: "@kamod-ch/charts/dashboard",
          replacement: resolve(chartsSrc, "dashboard/index.ts"),
        },
        {
          find: "@kamod-ch/charts/openui",
          replacement: resolve(chartsSrc, "openui/index.tsx"),
        },
        {
          find: "@kamod-ch/charts/spec",
          replacement: resolve(chartsSrc, "spec/index.ts"),
        },
        {
          find: "@kamod-ch/charts",
          replacement: resolve(chartsSrc, "index.ts"),
        },
      ],
      dedupe: ["preact", "preact/hooks", "@preact/signals"],
    },
    server: {
      fs: {
        allow: [resolve(configDir, ".."), chartsRoot, resolve(configDir, "../../../kamod-motion")],
      },
    },
    ssr: {
      noExternal: [
        "@kamod-ch/brand",
        "@kamod-ch/charts",
        "@kamod-ch/ui",
        "@kamod-ch/icons",
        "@kamod-ch/themes",
        "@kamod-ch/motion",
        "motion",
        "@preact/signals",
        "preact",
        "preact/hooks",
      ],
    },
  },
  themeConfig: {
    outline: true,
    lastUpdated: true,
    footer: "Released under the MIT License.\n\nCopyright © 2026 Klaus Zahiragic - www.kamod.ch",
    editLink: {
      text: "Edit this page",
      pattern: "https://github.com/kamod-ch/kamod-charts/edit/main/packages/docs/:path",
    },
    socialLinks: [
      {
        icon: "github",
        link: "https://github.com/kamod-ch/kamod-charts",
        ariaLabel: "kamod charts on GitHub",
      },
    ],
    nav: [
      { text: "Gallery", link: "/" },
      { text: "Charts", link: "/charts/line" },
      { text: "Examples", link: "/examples/" },
      { text: "Playground", link: "/playground/" },
      { text: "API", link: "/api/" },
    ],
    sidebar: [
      {
        text: "Getting started",
        items: [
          { text: "Introduction", link: "/getting-started/" },
          { text: "Installation", link: "/getting-started/#installation" },
          { text: "Quick start", link: "/getting-started/#quick-start" },
          { text: "Migration from Recharts", link: "/getting-started/migration" },
        ],
      },
      {
        text: "Charts",
        items: [
          { text: "Line Chart", link: "/charts/line" },
          { text: "Composed Chart", link: "/charts/composed" },
          { text: "Area Chart", link: "/charts/area" },
          { text: "Bar Chart", link: "/charts/bar" },
          { text: "Pie Chart", link: "/charts/pie" },
          { text: "Donut Chart", link: "/charts/donut" },
          { text: "Scatter Chart", link: "/charts/scatter" },
          { text: "Funnel Chart", link: "/charts/funnel" },
          { text: "Heatmap", link: "/charts/heatmap" },
          { text: "Radar Chart", link: "/charts/radar" },
          { text: "Radial Bar Chart", link: "/charts/radial-bar" },
          { text: "Gauge", link: "/charts/gauge" },
          { text: "Treemap", link: "/charts/treemap" },
          { text: "Waterfall", link: "/charts/waterfall" },
          { text: "Comparison", link: "/charts/comparison" },
          { text: "Small multiples", link: "/charts/small-multiples" },
          { text: "Survey", link: "/charts/survey" },
          { text: "Canton map", link: "/charts/canton-map" },
          { text: "Candlestick", link: "/charts/candlestick" },
          { text: "Sankey", link: "/charts/sankey" },
          { text: "Sunburst", link: "/charts/sunburst" },
          { text: "Box plot", link: "/charts/box-plot" },
          { text: "Calendar heatmap", link: "/charts/calendar-heatmap" },
        ],
      },
      {
        text: "Foundations",
        items: [
          { text: "Data", link: "/foundations/data" },
          { text: "Axis format", link: "/foundations/axis-format" },
          { text: "Editorial charts", link: "/foundations/editorial" },
          { text: "Chart runtime", link: "/foundations/chart-runtime" },
          { text: "Chart groups & multi-pane", link: "/foundations/chart-groups" },
          { text: "JSON chart spec", link: "/foundations/chart-spec" },
          { text: "Time analytics", link: "/foundations/time-analytics" },
          { text: "Dashboard spec", link: "/foundations/dashboard-spec" },
          { text: "Dashboard cross-filtering", link: "/foundations/dashboard-filters" },
          { text: "OpenUI integration", link: "/foundations/openui" },
          { text: "Colors & themes", link: "/foundations/colors-and-themes" },
          { text: "Responsive charts", link: "/foundations/responsive-charts" },
          { text: "Accessibility", link: "/foundations/accessibility" },
          { text: "Accessibility audit", link: "/foundations/accessibility-audit" },
          { text: "Server rendering", link: "/foundations/server-rendering" },
          { text: "Motion", link: "/foundations/motion" },
        ],
      },
      {
        text: "Reference",
        items: [
          { text: "Examples", link: "/examples/" },
          { text: "Monitoring demo", link: "/examples/monitoring" },
          { text: "Devjobs demo", link: "/examples/devjobs" },
          { text: "Charging infrastructure", link: "/examples/charging-infrastructure" },
          { text: "CSV import", link: "/examples/csv-import" },
          { text: "Editorial editor", link: "/examples/editorial-editor" },
          { text: "Histogram recipe", link: "/recipes/histogram" },
          { text: "Scrollytelling recipe", link: "/recipes/scrollytelling" },
          { text: "API", link: "/api/" },
          { text: "Playground", link: "/playground/" },
        ],
      },
    ],
  },
});
