import { render } from "preact";
import { BarChart } from "@kamod-ch/charts/bar";
import "@kamod-ch/charts/theme.css";
import { rows } from "../../sample";

const root = document.querySelector("#app");
if (!root) {
  throw new Error("missing #app");
}

render(
  <BarChart
    data={rows}
    xKey="month"
    series={[{ key: "revenue", label: "Revenue" }]}
    width={480}
    height={240}
    title="Monthly revenue"
  />,
  root,
);
