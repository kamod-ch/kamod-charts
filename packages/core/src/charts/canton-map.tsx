import { useMemo, useRef, useState } from "preact/hooks";
import { serializeChartDataCsv } from "../export/csv";
import { serializeChartSvg } from "../export/serialize";
import {
  SCHEMATIC_MAP_SOURCE,
  SCHEMATIC_MAP_VIEWBOX,
  ringPath,
  schematicCantonTerritories,
  territoriesViewBox,
  territoryCentroid,
  type MapGeometrySource,
  type MapTerritory,
} from "./map-geometry";
import {
  MAP_MISSING_FILL,
  MAP_ZERO_FILL,
  formatMapValue,
  joinMapData,
  type MapDatum,
  type MapJoinResult,
  type MapValueKind,
} from "./map-model";

export interface CantonMapProps {
  territories?: readonly MapTerritory[];
  geometry?: MapGeometrySource;
  data: readonly MapDatum[];
  dataStand?: string;
  valueKind?: MapValueKind;
  unit?: string;
  referenceLabel?: string;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  width?: number;
  height?: number;
  title?: string;
}

export {
  SCHEMATIC_MAP_SOURCE,
  SCHEMATIC_MAP_VIEWBOX,
  SWISS_CANTONS,
  ringPath,
  schematicCantonTerritories,
  territoriesFromGeoJson,
  territoriesViewBox,
  territoryCentroid,
} from "./map-geometry";
export type {
  HostGeoJsonCollection,
  HostGeoJsonFeature,
  MapGeometryKind,
  MapGeometrySource,
  MapRing,
  MapTerritory,
  SwissCanton,
} from "./map-geometry";
export {
  MAP_EMPTY_FILL,
  MAP_INVALID_FILL,
  MAP_MISSING_FILL,
  MAP_ZERO_FILL,
  formatMapValue,
  joinMapData,
} from "./map-model";
export type {
  JoinedMapRegion,
  MapDatum,
  MapJoinOptions,
  MapJoinResult,
  MapLegendStop,
  MapNationalValue,
  MapRegionStatus,
  MapValueKind,
} from "./map-model";

const downloadFile = (contents: string, filename: string, type: string) => {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export const serializeCantonMapCsv = (
  joined: MapJoinResult,
  geometry: MapGeometrySource,
): string => {
  const rows = joined.regions.map((region) => ({
    id: region.id,
    name: region.name,
    value: region.value,
    numerator: region.numerator,
    denominator: region.denominator,
    status: region.status,
    stand: geometry.stand,
    attribution: geometry.attribution,
  }));
  return serializeChartDataCsv({
    data: rows,
    columns: [
      { key: "id", header: "id", value: (row) => row.id },
      { key: "name", header: "name", value: (row) => row.name },
      { key: "value", header: "value", value: (row) => row.value },
      { key: "numerator", header: "numerator", value: (row) => row.numerator },
      { key: "denominator", header: "denominator", value: (row) => row.denominator },
      { key: "status", header: "status", value: (row) => row.status },
      { key: "stand", header: "stand", value: (row) => row.stand },
      { key: "attribution", header: "attribution", value: (row) => row.attribution },
    ],
  });
};

const diagnosisText = (joined: MapJoinResult, geometry: MapGeometrySource): string[] => {
  const lines: string[] = [];
  if (joined.empty) {
    lines.push("Keine Daten.");
  }
  if (joined.missingIds.length > 0) {
    lines.push(`${joined.missingIds.length} fehlende Gebiete`);
  }
  if (joined.unknownIds.length > 0) {
    lines.push(`Unbekannte IDs: ${joined.unknownIds.join(", ")}`);
  }
  if (joined.duplicates.length > 0) {
    lines.push(`Doppelte IDs: ${joined.duplicates.join(", ")}`);
  }
  if (joined.historicalMismatch) {
    lines.push(`Gebietsstand ${geometry.stand} weicht vom Datenstand ab`);
  }
  return lines;
};

export const CantonMap = ({
  territories = schematicCantonTerritories(),
  geometry = SCHEMATIC_MAP_SOURCE,
  data,
  dataStand,
  valueKind = "absolute",
  unit,
  referenceLabel,
  selectedId = null,
  onSelect,
  width = 700,
  height = 400,
  title = "Schematische Kantonsansicht",
}: CantonMapProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const joined = useMemo(
    () =>
      joinMapData({
        territories,
        data,
        geometry,
        dataStand,
        valueKind,
        unit,
        referenceLabel,
      }),
    [territories, data, geometry, dataStand, valueKind, unit, referenceLabel],
  );
  const viewBox = territoriesViewBox(territories, SCHEMATIC_MAP_VIEWBOX);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  const csv = serializeCantonMapCsv(joined, geometry);
  const diagnosis = diagnosisText(joined, geometry);
  const active = joined.regions[activeIndex] ?? joined.regions[0];

  const setActive = (index: number) => {
    activeIndexRef.current = index;
    setActiveIndex(index);
  };

  const select = (id: string | null) => {
    onSelect?.(id);
  };

  return (
    <div
      ref={rootRef}
      data-kamod-canton-map=""
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          setActive(Math.min(joined.regions.length - 1, activeIndexRef.current + 1));
        }
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          setActive(Math.max(0, activeIndexRef.current - 1));
        }
        if (event.key === "Enter" || event.key === " ") {
          const target = event.target as HTMLElement | SVGElement;
          if (target.closest("button")) {
            return;
          }
          event.preventDefault();
          const current = joined.regions[activeIndexRef.current];
          if (current) {
            select(selectedId === current.id ? null : current.id);
          }
        }
        if (event.key === "Escape") {
          event.preventDefault();
          select(null);
        }
      }}
      data-map-kind={geometry.kind}
      data-map-stand={geometry.stand}
      data-map-empty={joined.empty ? "true" : "false"}
      data-map-reported={joined.reported}
      data-map-expected={joined.expected}
      data-map-missing={joined.missingIds.length}
      data-map-selected={selectedId ?? ""}
    >
      <p data-map-geometry-label="">{geometry.label}</p>
      {geometry.kind === "schematic" ? (
        <p data-map-schematic-note="">
          Diese Ansicht ist ein beschriftetes Testraster. Sie zeigt keine Schweizer Kantonsgrenzen.
        </p>
      ) : null}
      {valueKind === "relative" ? (
        <p data-map-reference="">
          Bezugsgrösse: {referenceLabel ?? "relativer Wert"}
          {joined.national.denominator != null ? ` · Nenner ${joined.national.denominator}` : ""}
          {" · Kantonsquoten werden nicht gemittelt"}
        </p>
      ) : null}
      <p data-map-national="" data-national-method={joined.national.method}>
        Landeswert: {joined.national.value == null ? "nicht definiert" : joined.national.value}
        {` · ${joined.national.note}`}
      </p>
      {diagnosis.length > 0 ? (
        <ul data-map-diagnosis="">
          {diagnosis.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      <svg
        data-kamod-chart-surface=""
        data-kamod-canton-map-svg=""
        role="group"
        tabindex={0}
        aria-label={title}
        width={width}
        height={height}
        viewBox={`0 0 ${viewBox.width} ${viewBox.height}`}
      >
        <title>{title}</title>
        <desc>{geometry.attribution}</desc>
        <defs>
          <pattern id="kamod-map-missing" width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill={MAP_MISSING_FILL} />
            <path d="M0 8 L8 0" stroke="#64748b" stroke-width="1" />
          </pattern>
        </defs>
        {territories.map((territory, index) => {
          const region = joined.regions[index];
          if (!region) {
            return null;
          }
          const [cx, cy] = territoryCentroid(territory);
          const selected = selectedId === territory.id;
          const focused = activeIndex === index;
          return (
            <g
              key={territory.id}
              data-map-region={territory.id}
              data-map-status={region.status}
              data-map-value={region.value ?? ""}
            >
              <path
                d={ringPath(territory.rings)}
                fill={region.status === "missing" ? "url(#kamod-map-missing)" : region.fill}
                stroke={selected || focused ? "#0f172a" : "#334155"}
                stroke-width={selected || focused ? 3 : 1}
                tabindex={0}
                role="button"
                aria-pressed={selected}
                aria-label={`${territory.name}: ${formatMapValue(region, unit)}`}
                onClick={() => select(selected ? null : territory.id)}
                onFocus={() => setActive(index)}
              />
              <text x={cx} y={cy} text-anchor="middle" dominant-baseline="middle" font-size="12">
                {territory.id}
              </text>
            </g>
          );
        })}
        <text data-map-attribution="" x="12" y={viewBox.height - 8} font-size="11">
          {geometry.attribution}
        </text>
      </svg>
      <ul data-map-legend="">
        <li data-map-legend-missing="">
          <span style={{ background: MAP_MISSING_FILL }} /> fehlende Meldung
        </li>
        <li data-map-legend-zero="">
          <span style={{ background: MAP_ZERO_FILL, border: "1px solid #334155" }} /> 0
        </li>
        {joined.legend.stops.map((stop) => (
          <li key={stop.label} data-map-legend-stop={stop.label}>
            <span style={{ background: stop.fill }} /> {stop.label}
            {unit ? ` ${unit}` : ""}
          </li>
        ))}
      </ul>
      <p data-map-active="" aria-live="polite">
        {active ? `${active.name}: ${formatMapValue(active, unit)}` : ""}
      </p>
      <div role="group" aria-label="Kanton" data-canton-choice="">
        <button type="button" data-canton="all" onClick={() => select(null)}>
          Alle Kantone
        </button>
        {joined.regions.map((region) => (
          <button
            key={region.id}
            type="button"
            data-canton={region.id}
            aria-pressed={selectedId === region.id}
            onClick={() => select(region.id)}
          >
            {region.name}
          </button>
        ))}
        <button type="button" data-canton="reset" onClick={() => select(null)}>
          Reset
        </button>
      </div>
      <ol data-kamod-canton-map-list="">
        {joined.regions.map((region) => (
          <li
            key={region.id}
            data-map-list-id={region.id}
            data-map-status={region.status}
            data-map-value={region.value ?? ""}
          >
            <button type="button" data-canton={region.id} onClick={() => select(region.id)}>
              {region.name}: {formatMapValue(region, unit)}
              {region.denominator != null ? ` · Nenner ${region.denominator}` : ""}
            </button>
          </li>
        ))}
      </ol>
      <table data-kamod-canton-map-table="">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Kanton</th>
            <th scope="col">Wert</th>
            <th scope="col">Status</th>
            {valueKind === "relative" ? <th scope="col">Nenner</th> : null}
          </tr>
        </thead>
        <tbody>
          {joined.regions.map((region) => (
            <tr
              key={region.id}
              data-map-row={region.id}
              data-map-status={region.status}
              data-map-value={region.value ?? ""}
            >
              <th scope="row">{region.name}</th>
              <td>{formatMapValue(region, unit)}</td>
              <td>{region.status === "missing" ? "fehlende Meldung" : region.status}</td>
              {valueKind === "relative" ? <td>{region.denominator ?? "—"}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      <p data-map-attribution-text="">{geometry.attribution}</p>
      <div data-kamod-canton-map-export="">
        <button
          type="button"
          data-map-export-svg=""
          onClick={() => {
            const svg = rootRef.current?.querySelector<SVGSVGElement>("[data-kamod-chart-surface]");
            if (!svg) {
              return;
            }
            downloadFile(serializeChartSvg(svg), "canton-map.svg", "image/svg+xml");
          }}
        >
          Download SVG
        </button>
        <button
          type="button"
          data-map-export-csv=""
          onClick={() => downloadFile(csv, "canton-map.csv", "text/csv")}
        >
          Download CSV
        </button>
      </div>
      <pre data-map-csv="" hidden>
        {csv}
      </pre>
    </div>
  );
};
