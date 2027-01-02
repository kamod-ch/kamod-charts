import { useId, useMemo, useRef, useState } from "preact/hooks";
import { DataTable } from "../accessibility/data-table";
import { downloadChartDataCsv } from "../export/csv";
import { serializeEditorialCsv } from "./csv";
import { resolveEditorialLabels } from "./labels";
import { evaluateEditorialReadiness, visibleEditorialSources } from "./metadata";
import {
  downloadEditorialSvg,
  editorialCsvExportSupported,
  editorialPngExportSupported,
  editorialSvgExportSupported,
  serializeEditorialSvg,
} from "./svg-export";
import type { EditorialChartProps } from "./types";

const figureStyle = {
  margin: 0,
  padding: "1rem",
  color: "var(--foreground, #0f172a)",
  background: "var(--card, #ffffff)",
  border: "1px solid var(--border, #e2e8f0)",
  maxWidth: "100%",
  overflowWrap: "anywhere" as const,
};

const mutedStyle = {
  color: "var(--muted-foreground, #475569)",
  fontSize: "0.875rem",
  lineHeight: 1.45,
};

export const EditorialChart = <TDatum,>({
  id,
  title,
  subtitle,
  unit,
  takeaway,
  sources,
  dataStand,
  credit,
  methodology,
  correction,
  filterNote,
  status = "draft",
  children,
  table,
  labels,
  csv,
  sourceCsv,
  exportFilename = "editorial-chart",
  class: className,
}: EditorialChartProps<TDatum>) => {
  const reactId = useId();
  const rootId = id ?? `editorial-${reactId.replace(/:/g, "")}`;
  const titleId = `${rootId}-title`;
  const takeawayId = `${rootId}-takeaway`;
  const resolvedLabels = resolveEditorialLabels(labels);
  const safeSources = visibleEditorialSources(sources);
  const readiness = evaluateEditorialReadiness(
    { title, sources, dataStand, status },
    resolvedLabels,
  );
  const figureRef = useRef<HTMLElement | null>(null);
  const [exportError, setExportError] = useState("");
  const describedBy = [takeaway ? takeawayId : null].filter(Boolean).join(" ") || undefined;
  const metadata = useMemo(
    () => ({
      title,
      subtitle,
      unit,
      takeaway,
      sources: safeSources,
      dataStand,
      credit,
      methodology,
      correction,
      filterNote,
      status,
    }),
    [
      correction,
      credit,
      dataStand,
      filterNote,
      methodology,
      safeSources,
      status,
      subtitle,
      takeaway,
      title,
      unit,
    ],
  );

  const findChartSvg = (): SVGSVGElement | null =>
    figureRef.current?.querySelector("[data-kamod-chart-surface]") ??
    figureRef.current?.querySelector("svg") ??
    null;

  const showSvg = editorialSvgExportSupported();
  const showPng = editorialPngExportSupported();
  const showCsv = Boolean(csv) && editorialCsvExportSupported();
  const showSourceCsv = Boolean(sourceCsv) && editorialCsvExportSupported();

  return (
    <figure
      ref={figureRef as never}
      id={rootId}
      class={className}
      data-kamod-editorial-chart=""
      data-editorial-status={status}
      data-editorial-ready={readiness.ready ? "true" : "false"}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={describedBy}
      style={figureStyle}
    >
      {title ? (
        <h2 id={titleId} style={{ margin: "0 0 0.35rem", fontSize: "1.25rem", lineHeight: 1.3 }}>
          {title}
        </h2>
      ) : null}
      {subtitle ? <p style={{ ...mutedStyle, margin: "0 0 0.35rem" }}>{subtitle}</p> : null}
      {unit ? <p style={{ ...mutedStyle, margin: "0 0 0.35rem" }}>{unit}</p> : null}
      {takeaway ? (
        <p id={takeawayId} style={{ margin: "0 0 0.75rem", fontWeight: 550 }}>
          {takeaway}
        </p>
      ) : null}
      {status === "draft" && !readiness.ready ? (
        <p
          data-kamod-editorial-warning=""
          role="status"
          style={{ ...mutedStyle, margin: "0 0 0.75rem" }}
        >
          {resolvedLabels.draftWarning}: {readiness.missing.join(", ")}
        </p>
      ) : null}
      {status === "publication" && !readiness.ready ? (
        <p
          data-kamod-editorial-missing=""
          role="status"
          style={{ ...mutedStyle, margin: "0 0 0.75rem" }}
        >
          {resolvedLabels.draftWarning}: {readiness.missing.join(", ")}
        </p>
      ) : null}
      <div data-kamod-editorial-plot="">{children}</div>
      {table ? (
        <div data-kamod-editorial-table="" style={{ marginTop: "0.75rem", overflowX: "auto" }}>
          <DataTable
            data={table.data}
            columns={table.columns}
            caption={table.caption ?? resolvedLabels.table}
          />
        </div>
      ) : null}
      {safeSources.length > 0 ? (
        <p data-kamod-editorial-sources="" style={{ ...mutedStyle, margin: "0.75rem 0 0" }}>
          {resolvedLabels.sources}:{" "}
          {safeSources.map((source, index) => (
            <span key={`${source.href}-${index}`}>
              {index > 0 ? "; " : ""}
              <a href={source.href} rel="noopener noreferrer">
                {source.label}
              </a>
            </span>
          ))}
        </p>
      ) : null}
      {dataStand ? (
        <p data-kamod-editorial-stand="" style={{ ...mutedStyle, margin: "0.35rem 0 0" }}>
          {resolvedLabels.dataStand}: {dataStand}
        </p>
      ) : null}
      {credit ? (
        <p data-kamod-editorial-credit="" style={{ ...mutedStyle, margin: "0.35rem 0 0" }}>
          {resolvedLabels.credit}: {credit}
        </p>
      ) : null}
      {methodology ? (
        <p data-kamod-editorial-methodology="" style={{ ...mutedStyle, margin: "0.35rem 0 0" }}>
          {resolvedLabels.methodology}: {methodology}
        </p>
      ) : null}
      {correction ? (
        <p data-kamod-editorial-correction="" style={{ margin: "0.35rem 0 0" }}>
          {resolvedLabels.correction}: {correction}
        </p>
      ) : null}
      {filterNote ? (
        <p data-kamod-editorial-filter="" style={{ ...mutedStyle, margin: "0.35rem 0 0" }}>
          {resolvedLabels.filterNote}: {filterNote}
        </p>
      ) : null}
      {showSvg || showPng || showCsv || showSourceCsv ? (
        <div
          data-kamod-editorial-export=""
          style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.75rem" }}
        >
          {showSvg ? (
            <button
              type="button"
              data-kamod-editorial-export-svg=""
              onClick={() => {
                const svg = findChartSvg();
                if (!svg) {
                  setExportError("missing chart");
                  return;
                }
                downloadEditorialSvg(svg, exportFilename, { metadata, labels });
              }}
            >
              {resolvedLabels.downloadSvg}
            </button>
          ) : null}
          {showPng ? (
            <button
              type="button"
              data-kamod-editorial-export-png=""
              onClick={() => {
                const svg = findChartSvg();
                if (!svg) {
                  setExportError("missing chart");
                  return;
                }
                const markup = serializeEditorialSvg(svg, { metadata, labels });
                void import("../export/png-entry")
                  .then(async (png) => {
                    const parsed = new DOMParser().parseFromString(markup, "image/svg+xml");
                    const editorialSvg = parsed.documentElement;
                    if (!(editorialSvg instanceof SVGSVGElement)) {
                      throw new Error("missing editorial svg");
                    }
                    document.body.appendChild(editorialSvg);
                    try {
                      const pngBlob = await png.renderChartToPngBlob(editorialSvg, {
                        scale: 1,
                        devicePixelRatio: 1,
                        backgroundColor: "#ffffff",
                      });
                      const objectUrl = URL.createObjectURL(pngBlob);
                      const anchor = document.createElement("a");
                      anchor.href = objectUrl;
                      anchor.download = `${exportFilename}.png`;
                      anchor.click();
                      URL.revokeObjectURL(objectUrl);
                    } finally {
                      editorialSvg.remove();
                    }
                  })
                  .catch((error: unknown) => {
                    setExportError(error instanceof Error ? error.message : "png export failed");
                  });
              }}
            >
              {resolvedLabels.downloadPng}
            </button>
          ) : null}
          {showCsv && csv ? (
            <button
              type="button"
              data-kamod-editorial-export-csv=""
              onClick={() => {
                downloadChartDataCsv(serializeEditorialCsv(csv), `${exportFilename}.csv`);
              }}
            >
              {resolvedLabels.downloadCsv}
            </button>
          ) : null}
          {showSourceCsv && sourceCsv ? (
            <button
              type="button"
              data-kamod-editorial-export-source-csv=""
              onClick={() => {
                downloadChartDataCsv(
                  serializeEditorialCsv({ ...sourceCsv, includeSourceFields: true }),
                  `${exportFilename}-source.csv`,
                );
              }}
            >
              {resolvedLabels.downloadSourceCsv}
            </button>
          ) : null}
        </div>
      ) : null}
      {exportError ? (
        <p data-kamod-editorial-export-error="" role="alert">
          {exportError}
        </p>
      ) : null}
    </figure>
  );
};
