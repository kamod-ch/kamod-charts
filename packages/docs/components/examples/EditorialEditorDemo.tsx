import { EditorialEditorPanel } from "../../../core/src/editorial-editor/editorial-editor";
import editorialV1 from "../../data/journalism/editorial.v1.json";
import rowsCsv from "../../data/journalism/rows.csv?raw";

export function EditorialEditorDemo({ instanceId = "editorial-editor" }: { instanceId?: string }) {
  return (
    <EditorialEditorPanel instanceId={instanceId} baseSpec={editorialV1} sampleCsv={rowsCsv} />
  );
}
