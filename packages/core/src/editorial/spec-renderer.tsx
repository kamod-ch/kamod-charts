import { useMemo } from "preact/hooks";
import { PreparedChartView } from "../spec/chart-renderer";
import { EditorialChart } from "./editorial-chart";
import { prepareEditorialSpecData } from "./spec-prepare";
import { parseEditorialSpec } from "./spec-validate";
import type { EditorialSpec } from "./spec-types";

export interface EditorialChartRendererProps {
  spec: unknown;
  data?: readonly object[];
  datasets?: Readonly<Record<string, readonly object[]>>;
  expectedKeys?: readonly (string | number)[];
  id?: string;
}

const error = (message: string) => (
  <div role="alert" data-kamod-editorial-spec-error="">
    {message}
  </div>
);

export const EditorialChartRenderer = ({
  spec: input,
  data,
  datasets,
  expectedKeys,
  id,
}: EditorialChartRendererProps) => {
  const parsed = useMemo(() => parseEditorialSpec(input), [input]);
  if (!parsed.ok) {
    return error(parsed.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "));
  }
  const spec: EditorialSpec = parsed.spec;
  const rows =
    data ??
    (spec.chart.dataset != null && datasets != null && Object.hasOwn(datasets, spec.chart.dataset)
      ? datasets[spec.chart.dataset]
      : undefined);
  if (!Array.isArray(rows)) {
    return error("Editorial dataset was not supplied");
  }
  if (
    Array.from(rows).some((row) => row == null || typeof row !== "object" || Array.isArray(row))
  ) {
    return error("Editorial dataset rows must be objects");
  }

  let prepared;
  try {
    prepared = prepareEditorialSpecData(rows, spec, { expectedKeys });
  } catch (cause) {
    return error(cause instanceof Error ? cause.message : "Editorial preparation failed");
  }

  const title = spec.meta.title ?? spec.chart.title;
  const tableRows = prepared.completeness ?? prepared.displayRows;
  return (
    <EditorialChart
      id={id}
      title={title}
      subtitle={spec.meta.subtitle ?? spec.chart.description}
      unit={spec.meta.unit}
      takeaway={spec.meta.takeaway}
      sources={spec.meta.sources}
      dataStand={spec.meta.dataStand}
      credit={spec.meta.credit}
      methodology={spec.meta.methodology}
      correction={spec.meta.correction}
      filterNote={spec.meta.filterNote}
      status={spec.meta.status ?? "draft"}
      table={{
        data: tableRows as readonly Record<string, unknown>[],
        columns: prepared.completeness
          ? [
              { id: "period", header: "Period", accessor: "period" },
              { id: "value", header: "Value", accessor: "value" },
              { id: "status", header: "Status", accessor: "status" },
              { id: "valid", header: "Valid", accessor: "valid" },
              { id: "expected", header: "Expected", accessor: "expected" },
              { id: "message", header: "Note", accessor: "message" },
            ]
          : [{ id: "row", header: "Row", accessor: (_row, index) => index + 1 }],
        caption: title,
      }}
      csv={
        prepared.completeness
          ? {
              data: prepared.completeness as unknown as readonly Record<string, unknown>[],
              columns: [],
              completeness: prepared.completeness,
            }
          : undefined
      }
    >
      <PreparedChartView
        spec={spec.chart}
        data={prepared.displayRows}
        format={spec.format}
        endLabels={spec.chart.type === "line" ? spec.endLabels : undefined}
        callouts={
          spec.chart.type === "line" || spec.chart.type === "area" ? spec.callouts : undefined
        }
      />
    </EditorialChart>
  );
};
