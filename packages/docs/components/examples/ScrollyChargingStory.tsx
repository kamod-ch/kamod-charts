import journalismRows from "../../data/journalism/journalism-rows.json";
import {
  ScrollyChargingStory as ScrollyStory,
  type ScrollyChargingStoryProps,
} from "../../../core/src/scrolly/scrolly-story";
import type { ScrollyRow } from "../../../core/src/scrolly/scrolly-state";

const rows = journalismRows as ScrollyRow[];

export function ScrollyChargingStory({
  instanceId = "scrolly",
  rows: rowsProp,
  compact = false,
}: ScrollyChargingStoryProps) {
  return <ScrollyStory instanceId={instanceId} rows={rowsProp ?? rows} compact={compact} />;
}
