import {
  EditorialChart,
  EditorialChartRenderer,
  VisualTable,
  parseEditorialSpec,
  serializeEditorialCsv,
} from "../../src/editorial";
import type { EditorialChartProps, EditorialSpec } from "../../src/editorial";

const props: EditorialChartProps<{ year: number }> = {
  title: "Type consumer",
  children: null,
};

const spec: EditorialSpec | undefined = parseEditorialSpec({
  version: 1,
  chart: {
    version: 1,
    type: "line",
    x: { field: "year", scale: "linear" },
    series: [{ id: "points", field: "points" }],
  },
  meta: {},
}).ok
  ? undefined
  : undefined;

void EditorialChart;
void EditorialChartRenderer;
void VisualTable;
void serializeEditorialCsv;
void props;
void spec;
