import { serializeChartSvg } from "../export/serialize";
import { resolveEditorialLabels, type EditorialLabels } from "./labels";
import { escapeXmlText, visibleEditorialSources, wrapEditorialText } from "./metadata";
import type { EditorialMetadata } from "./types";

const FONT = "IBM Plex Sans, Segoe UI, sans-serif";

export interface SerializeEditorialSvgOptions {
  metadata: EditorialMetadata;
  labels?: Partial<EditorialLabels>;
  width?: number;
  backgroundColor?: string;
}

const textBlock = (
  lines: readonly string[],
  x: number,
  startY: number,
  size: number,
  weight: number,
  fill: string,
): { markup: string; nextY: number } => {
  let y = startY;
  const markup = lines
    .map((line) => {
      const node = `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}">${escapeXmlText(line)}</text>`;
      y += size + 6;
      return node;
    })
    .join("");
  return { markup, nextY: y };
};

export const serializeEditorialSvg = (
  chartSvg: SVGSVGElement,
  options: SerializeEditorialSvgOptions,
): string => {
  const labels = resolveEditorialLabels(options.labels);
  const metadata = options.metadata;
  const chartMarkup = serializeChartSvg(chartSvg, {
    backgroundColor: options.backgroundColor,
  });
  const chartWidth = Number.parseFloat(chartSvg.getAttribute("width") ?? "") || 640;
  const chartHeight = Number.parseFloat(chartSvg.getAttribute("height") ?? "") || 320;
  const width = Math.max(options.width ?? chartWidth + 48, 320);
  const pad = 24;
  const maxChars = Math.max(24, Math.floor((width - pad * 2) / 8));
  const fill = "#0f172a";
  const muted = "#475569";
  let y = 32;
  const parts: string[] = [];

  if (metadata.title) {
    const block = textBlock(wrapEditorialText(metadata.title, maxChars), pad, y, 20, 650, fill);
    parts.push(block.markup);
    y = block.nextY + 4;
  }
  if (metadata.subtitle) {
    const block = textBlock(wrapEditorialText(metadata.subtitle, maxChars), pad, y, 14, 500, muted);
    parts.push(block.markup);
    y = block.nextY;
  }
  if (metadata.unit) {
    const block = textBlock(wrapEditorialText(metadata.unit, maxChars), pad, y, 12, 400, muted);
    parts.push(block.markup);
    y = block.nextY;
  }
  if (metadata.takeaway) {
    const block = textBlock(wrapEditorialText(metadata.takeaway, maxChars), pad, y, 14, 500, fill);
    parts.push(block.markup);
    y = block.nextY + 8;
  }

  const chartY = y;
  const nested = chartMarkup
    .replace(/^<\?xml[^>]*>/, "")
    .replace("<svg", `<svg x="${pad}" y="${chartY}" width="${chartWidth}" height="${chartHeight}"`);
  parts.push(nested);
  y = chartY + chartHeight + 24;

  const sources = visibleEditorialSources(metadata.sources);
  if (sources.length > 0) {
    const sourceText = `${labels.sources}: ${sources.map((source) => `${source.label} (${source.href})`).join("; ")}`;
    const block = textBlock(wrapEditorialText(sourceText, maxChars), pad, y, 12, 400, muted);
    parts.push(block.markup);
    y = block.nextY;
  }
  if (metadata.dataStand) {
    const block = textBlock(
      wrapEditorialText(`${labels.dataStand}: ${metadata.dataStand}`, maxChars),
      pad,
      y,
      12,
      400,
      muted,
    );
    parts.push(block.markup);
    y = block.nextY;
  }
  if (metadata.credit) {
    const block = textBlock(
      wrapEditorialText(`${labels.credit}: ${metadata.credit}`, maxChars),
      pad,
      y,
      12,
      400,
      muted,
    );
    parts.push(block.markup);
    y = block.nextY;
  }
  if (metadata.methodology) {
    const block = textBlock(
      wrapEditorialText(`${labels.methodology}: ${metadata.methodology}`, maxChars),
      pad,
      y,
      12,
      400,
      muted,
    );
    parts.push(block.markup);
    y = block.nextY;
  }
  if (metadata.correction) {
    const block = textBlock(
      wrapEditorialText(`${labels.correction}: ${metadata.correction}`, maxChars),
      pad,
      y,
      12,
      500,
      fill,
    );
    parts.push(block.markup);
    y = block.nextY;
  }
  if (metadata.filterNote) {
    const block = textBlock(
      wrapEditorialText(`${labels.filterNote}: ${metadata.filterNote}`, maxChars),
      pad,
      y,
      12,
      400,
      muted,
    );
    parts.push(block.markup);
    y = block.nextY;
  }

  const height = Math.ceil(y + 16);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`,
    metadata.title ? `<title>${escapeXmlText(metadata.title)}</title>` : "",
    `<rect width="${width}" height="${height}" fill="${options.backgroundColor ?? "#ffffff"}"/>`,
    ...parts,
    "</svg>",
  ].join("");
};

export const downloadEditorialSvg = (
  chartSvg: SVGSVGElement,
  filename: string,
  options: SerializeEditorialSvgOptions,
): void => {
  if (typeof globalThis.document === "undefined" || typeof URL.createObjectURL !== "function") {
    throw new Error("[kamod-charts] downloadEditorialSvg requires a browser environment.");
  }
  const markup = serializeEditorialSvg(chartSvg, options);
  const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const safe =
    filename
      .trim()
      .replace(/\.svg$/i, "")
      .replace(/[^a-zA-Z0-9._-]+/g, "-") || "editorial-chart";
  anchor.href = objectUrl;
  anchor.download = `${safe}.svg`;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  globalThis.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
};

export const editorialSvgExportSupported = (): boolean =>
  typeof globalThis.document !== "undefined" &&
  typeof globalThis.XMLSerializer !== "undefined" &&
  typeof globalThis.URL?.createObjectURL === "function";

export const editorialPngExportSupported = (): boolean =>
  editorialSvgExportSupported() && typeof globalThis.createImageBitmap === "function";

export const editorialCsvExportSupported = (): boolean =>
  typeof globalThis.document !== "undefined" &&
  typeof globalThis.URL?.createObjectURL === "function";
