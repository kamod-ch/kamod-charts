import { render } from "preact";
import { EditorialChartRenderer } from "@kamod-ch/charts/editorial";
import "@kamod-ch/charts/theme.css";

const root = document.querySelector("#app");
if (!root) {
  throw new Error("missing #app");
}

const spec = {
  version: 1,
  chart: {
    version: 1,
    type: "line",
    dataset: "revenue",
    title: "Monthly revenue",
    x: { field: "month", scale: "point" },
    series: [{ id: "revenue", field: "revenue", label: "Revenue" }],
  },
  meta: {
    title: "Monthly revenue",
    sources: [{ label: "Fixture", href: "https://example.com/revenue" }],
    dataStand: "2026-12-31",
    status: "publication",
  },
};

render(
  <EditorialChartRenderer
    spec={spec}
    data={[
      { month: "Jan", revenue: 28_400 },
      { month: "Feb", revenue: 31_200 },
      { month: "Mar", revenue: 36_800 },
    ]}
  />,
  root,
);
