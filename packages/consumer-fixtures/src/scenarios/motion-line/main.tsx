import { render } from "preact";
import { LineChart } from "@kamod-ch/charts/motion";
import "@kamod-ch/charts/theme.css";
import { rows } from "../../sample";

const root = document.querySelector("#app");
if (!root) {
  throw new Error("missing #app");
}

render(
  <LineChart
    data={rows}
    xKey="month"
    xScale="point"
    series={[{ key: "revenue", label: "Revenue" }]}
    width={480}
    height={240}
    title="Monthly revenue"
  />,
  root,
);
