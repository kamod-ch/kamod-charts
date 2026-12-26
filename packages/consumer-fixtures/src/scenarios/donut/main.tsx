import { render } from "preact";
import { DonutChart } from "@kamod-ch/charts/donut";
import "@kamod-ch/charts/theme.css";
import { slices } from "../../sample";

const root = document.querySelector("#app");
if (!root) {
  throw new Error("missing #app");
}

render(
  <DonutChart
    data={slices}
    valueKey="value"
    labelKey="name"
    width={320}
    height={320}
    title="Share"
  />,
  root,
);
