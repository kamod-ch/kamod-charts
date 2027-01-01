import { CsvImportPanel } from "../../../core/src/csv-import/csv-import-panel";
import chartV1 from "../../data/journalism/chart.v1.json";
import rowsCsv from "../../data/journalism/rows.csv?raw";

export function CsvImportDemo({ instanceId = "csv-import" }: { instanceId?: string }) {
  return <CsvImportPanel instanceId={instanceId} chartSpec={chartV1} sampleCsv={rowsCsv} />;
}
