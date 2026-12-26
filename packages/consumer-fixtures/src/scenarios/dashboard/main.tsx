import { render } from "preact";
import { BarChart } from "@kamod-ch/charts/bar";
import { LineChart } from "@kamod-ch/charts/line";
import "@kamod-ch/charts/theme.css";
import { rows } from "../../sample";

const root = document.querySelector("#app");
if (!root) {
  throw new Error("missing #app");
}

render(
  <>
    <LineChart
      data={rows}
      xKey="month"
      xScale="point"
      series={[{ key: "revenue", label: "Revenue" }]}
      width={480}
      height={240}
      title="Monthly revenue"
    />
    <BarChart
      data={rows}
      xKey="month"
      series={[{ key: "revenue", label: "Revenue" }]}
      width={480}
      height={240}
      title="Monthly revenue bars"
    />
  </>,
  root,
);
