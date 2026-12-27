import preact from "@preact/preset-vite";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [preact()],
  resolve: {
    alias: {
      "@kamod-ch/charts/export/png": resolve(
        import.meta.dirname,
        "../core/src/export/png-entry.ts",
      ),
      "@kamod-ch/charts/export": resolve(import.meta.dirname, "../core/src/export/index.ts"),
      "@kamod-ch/charts/treemap": resolve(
        import.meta.dirname,
        "../core/src/charts/treemap-chart.tsx",
      ),
      "@kamod-ch/charts/waterfall": resolve(
        import.meta.dirname,
        "../core/src/charts/waterfall-chart.tsx",
      ),
      "@kamod-ch/charts/candlestick": resolve(
        import.meta.dirname,
        "../core/src/charts/candlestick-chart.tsx",
      ),
      "@kamod-ch/charts/sankey": resolve(
        import.meta.dirname,
        "../core/src/charts/sankey-chart.tsx",
      ),
      "@kamod-ch/charts/sunburst": resolve(
        import.meta.dirname,
        "../core/src/charts/sunburst-chart.tsx",
      ),
      "@kamod-ch/charts/box-plot": resolve(
        import.meta.dirname,
        "../core/src/charts/box-plot-chart.tsx",
      ),
      "@kamod-ch/charts/calendar-heatmap": resolve(
        import.meta.dirname,
        "../core/src/charts/calendar-heatmap-chart.tsx",
      ),
      "@kamod-ch/charts/bar-chart": resolve(
        import.meta.dirname,
        "../core/src/charts/bar-chart.tsx",
      ),
      "@kamod-ch/charts/line-chart": resolve(
        import.meta.dirname,
        "../core/src/charts/line-chart.tsx",
      ),
      "@kamod-ch/charts/scatter-chart": resolve(
        import.meta.dirname,
        "../core/src/charts/scatter-chart.tsx",
      ),
      "@kamod-ch/charts/dashboard": resolve(import.meta.dirname, "../core/src/dashboard/index.ts"),
      "@kamod-ch/charts": resolve(import.meta.dirname, "../core/src/index.ts"),
    },
  },
  server: {
    port: 5199,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
});
