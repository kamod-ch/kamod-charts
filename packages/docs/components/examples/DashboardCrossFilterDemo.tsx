import {
  DashboardRenderer,
  createDashboardFilterController,
  type DashboardSpec,
} from "@kamod-ch/charts/dashboard";
import { useMemo } from "preact/hooks";

const cities = ["Zurich", "Vienna", "Geneva"];
const products = ["Platform", "Services", "Support"];
const epoch = Date.UTC(2026, 0, 1);
const orders = Array.from({ length: 36 }, (_, i) => ({
  city: cities[i % cities.length]!,
  product: products[Math.floor(i / 3) % products.length]!,
  date: epoch + Math.floor(i / 3) * 86_400_000,
  amount: 100 + ((i * 73) % 420),
}));
const datasets = { orders };
const metric = { op: "sum", field: "amount", as: "revenue" } as const;
export const crossFilterSpec = {
  version: 1,
  title: "Sales breakdown",
  layout: { columns: 2, minColumnWidth: 280 },
  filters: [
    {
      id: "city",
      label: "City",
      source: { panel: "cities", field: "city" },
      targets: [{ panel: "trend", field: "city" }],
    },
    {
      id: "product",
      label: "Product",
      source: { panel: "products", field: "product" },
      targets: [{ panel: "trend", field: "product" }],
    },
    { id: "amount", label: "Order amount", targets: [{ panel: "trend", field: "amount" }] },
  ],
  panels: [
    {
      id: "cities",
      chart: {
        version: 1,
        type: "bar",
        title: "Revenue by city",
        dataset: "orders",
        x: { field: "city", scale: "band" },
        series: [{ id: "revenue", field: "revenue" }],
        aggregate: { groupBy: ["city"], metrics: [metric] },
        interaction: { tooltip: true },
        layout: { height: 230 },
      },
    },
    {
      id: "products",
      chart: {
        version: 1,
        type: "donut",
        title: "Revenue by product",
        dataset: "orders",
        labelField: "product",
        valueField: "revenue",
        aggregate: { groupBy: ["product"], metrics: [metric] },
        showLegend: true,
        layout: { height: 230 },
      },
    },
    {
      id: "trend",
      chart: {
        version: 1,
        type: "area",
        title: "Daily revenue",
        dataset: "orders",
        x: { field: "date", scale: "time" },
        series: [{ id: "revenue", field: "revenue" }],
        aggregate: { groupBy: ["date"], metrics: [metric] },
        resultTransforms: [{ type: "sort", field: "date", direction: "asc" }],
        interaction: { tooltip: true },
        showGrid: true,
        layout: { height: 230 },
      },
    },
  ],
} satisfies DashboardSpec;

export function DashboardCrossFilterDemo() {
  const controller = useMemo(() => createDashboardFilterController(crossFilterSpec.filters), []);
  return (
    <div>
      <button
        type="button"
        style={{ border: "1px solid currentColor", borderRadius: "4px", padding: "4px 8px" }}
        onClick={() => controller.toggleFilter("amount", { type: "range", min: 250, max: 500 })}
      >
        Toggle orders 250–500
      </button>
      <DashboardRenderer spec={crossFilterSpec} datasets={datasets} filterController={controller} />
    </div>
  );
}
