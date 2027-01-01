import type { EditorialLabels } from "./labels";
import type { EditorialMetadata, EditorialReadiness, EditorialSource } from "./types";
import { isSafeHttpUrl } from "./urls";

export const visibleEditorialSources = (
  sources: readonly EditorialSource[] | undefined,
): EditorialSource[] =>
  (sources ?? []).filter((source) => source.label.trim() !== "" && isSafeHttpUrl(source.href));

export const evaluateEditorialReadiness = (
  metadata: EditorialMetadata,
  labels: EditorialLabels,
): EditorialReadiness => {
  const missing: string[] = [];
  if (!metadata.title?.trim()) {
    missing.push(labels.missingTitle);
  }
  if (visibleEditorialSources(metadata.sources).length === 0) {
    missing.push(labels.missingSources);
  }
  if (!metadata.dataStand?.trim()) {
    missing.push(labels.missingDataStand);
  }
  return { ready: missing.length === 0, missing };
};

export const wrapEditorialText = (text: string, maxChars: number): string[] => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars || current === "") {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
};

export const escapeXmlText = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
