import { useMemo } from "preact/hooks";
import {
  DashboardRenderer,
  parseDashboardSpec,
  type DashboardDatasets,
  type DashboardLimits,
  type DashboardFilterController,
  type DashboardFilterSnapshot,
  type DashboardSpecResult,
} from "../dashboard";
import { parseChartSpec } from "../spec";

const failure = (path: string, message: string): DashboardSpecResult => ({
  ok: false,
  issues: [{ path, message }],
});

/** Parse AI-produced JSON, never code. Dataset access is granted only by the host. */
export const parseOpenUIChartDocument = (
  document: string,
  allowedDatasetIds: readonly string[],
  maxDocumentLength = 65_536,
): DashboardSpecResult => {
  if (
    !Number.isSafeInteger(maxDocumentLength) ||
    maxDocumentLength <= 0 ||
    maxDocumentLength > 1_000_000
  )
    return failure("$", "Invalid document size limit");
  if (typeof document !== "string" || document.length > maxDocumentLength)
    return failure("$", "Chart document size limit exceeded");
  let input: unknown;
  try {
    input = JSON.parse(document);
  } catch {
    return failure("$", "Invalid chart document JSON");
  }
  let result: DashboardSpecResult;
  if (input && typeof input === "object" && Object.hasOwn(input, "panels")) {
    result = parseDashboardSpec(input);
  } else {
    const chart = parseChartSpec(input);
    if (!chart.ok) return chart;
    result = parseDashboardSpec({
      version: 1,
      title: chart.spec.title,
      panels: [{ id: "chart", chart: chart.spec }],
    });
  }
  if (!result.ok) return result;
  const allowed = new Set(allowedDatasetIds);
  for (let i = 0; i < result.spec.panels.length; i++)
    if (!allowed.has(result.spec.panels[i]!.chart.dataset))
      return failure(`$.panels[${i}].chart.dataset`, "Dataset not allowed");
  return result;
};

export interface OpenUIChartHostProps {
  document: string;
  datasets: DashboardDatasets;
  allowedDatasetIds: readonly string[];
  maxDocumentLength?: number;
  limits?: DashboardLimits;
  class?: string;
  filterController?: DashboardFilterController;
  onFiltersChange?: (snapshot: DashboardFilterSnapshot) => void;
}

const bridgeLimits: Required<DashboardLimits> = {
  maxRowsPerPanel: 10_000,
  maxTotalRows: 30_000,
  maxChartValues: 50_000,
  maxWorkUnits: 500_000,
};

/** Optional, Preact-native bridge; the OpenUI runtime and dataset registry belong to the application. */
export const OpenUIChartHost = ({
  document,
  datasets,
  allowedDatasetIds,
  maxDocumentLength,
  limits,
  class: className,
  filterController,
  onFiltersChange,
}: OpenUIChartHostProps) => {
  const parsed = useMemo(
    () => parseOpenUIChartDocument(document, allowedDatasetIds, maxDocumentLength),
    [document, allowedDatasetIds, maxDocumentLength],
  );
  const allowed = useMemo(
    () =>
      Object.fromEntries(
        allowedDatasetIds
          .filter((id) => Object.hasOwn(datasets, id))
          .map((id) => [id, datasets[id]!]),
      ),
    [datasets, allowedDatasetIds],
  );
  const budget = useMemo(() => ({ ...bridgeLimits, ...limits }), [limits]);
  if (!parsed.ok)
    return (
      <div role="alert" data-kamod-openui-error="">
        {parsed.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ")}
      </div>
    );
  return (
    <DashboardRenderer
      spec={parsed.spec}
      datasets={allowed}
      limits={budget}
      class={className}
      filterController={filterController}
      onFiltersChange={onFiltersChange}
    />
  );
};
