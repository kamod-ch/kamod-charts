import type { MapGeometrySource, MapTerritory } from "./map-geometry";

export type MapValueKind = "absolute" | "relative";
export type MapRegionStatus = "value" | "zero" | "missing" | "invalid";

export interface MapDatum {
  readonly id: string;
  readonly value: number | null;
  readonly numerator?: number | null;
  readonly denominator?: number | null;
}

export interface MapJoinOptions {
  readonly territories: readonly MapTerritory[];
  readonly data: readonly MapDatum[];
  readonly geometry: MapGeometrySource;
  readonly dataStand?: string;
  readonly valueKind?: MapValueKind;
  readonly unit?: string;
  readonly referenceLabel?: string;
}

export interface JoinedMapRegion {
  readonly id: string;
  readonly name: string;
  readonly status: MapRegionStatus;
  readonly value: number | null;
  readonly numerator: number | null;
  readonly denominator: number | null;
  readonly fill: string;
}

export interface MapLegendStop {
  readonly value: number;
  readonly fill: string;
  readonly label: string;
}

export interface MapNationalValue {
  readonly value: number | null;
  readonly method: "sum" | "ratio" | "undefined";
  readonly numerator: number | null;
  readonly denominator: number | null;
  readonly note: string;
}

export interface MapJoinResult {
  readonly regions: readonly JoinedMapRegion[];
  readonly duplicates: readonly string[];
  readonly unknownIds: readonly string[];
  readonly missingIds: readonly string[];
  readonly historicalMismatch: boolean;
  readonly reported: number;
  readonly expected: number;
  readonly empty: boolean;
  readonly national: MapNationalValue;
  readonly legend: {
    readonly min: number | null;
    readonly max: number | null;
    readonly stops: readonly MapLegendStop[];
  };
  readonly valueKind: MapValueKind;
  readonly unit: string | null;
  readonly referenceLabel: string | null;
}

export const MAP_MISSING_FILL = "#cbd5e1";
export const MAP_ZERO_FILL = "#ffffff";
export const MAP_INVALID_FILL = "#fecaca";
export const MAP_EMPTY_FILL = "#e2e8f0";

const finiteOrNull = (value: number | null | undefined): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const sequentialFill = (value: number, min: number, max: number): string => {
  const span = max - min;
  const t = span === 0 ? 1 : (value - min) / span;
  const clamped = Math.min(1, Math.max(0, t));
  const start = [219, 234, 254];
  const end = [29, 78, 216];
  const channel = (index: number) =>
    Math.round(start[index]! + (end[index]! - start[index]!) * clamped);
  return `rgb(${channel(0)} ${channel(1)} ${channel(2)})`;
};

const statusOf = (
  value: number | null,
  present: boolean,
  valueKind: MapValueKind,
  denominator: number | null,
): MapRegionStatus => {
  if (!present || value == null) {
    return "missing";
  }
  if (!Number.isFinite(value)) {
    return "invalid";
  }
  if (valueKind === "relative" && (denominator == null || denominator === 0)) {
    return "invalid";
  }
  if (value === 0) {
    return "zero";
  }
  return "value";
};

const nationalAbsolute = (regions: readonly JoinedMapRegion[]): MapNationalValue => {
  const reported = regions.filter(
    (region) => region.status === "value" || region.status === "zero",
  );
  if (reported.length === 0) {
    return {
      value: null,
      method: "undefined",
      numerator: null,
      denominator: null,
      note: "Kein Landeswert ohne gemeldete Gebiete.",
    };
  }
  const sum = reported.reduce((total, region) => total + (region.value ?? 0), 0);
  return {
    value: sum,
    method: "sum",
    numerator: sum,
    denominator: null,
    note: `Summe der gemeldeten Werte · ${reported.length} von ${regions.length}`,
  };
};

const nationalRelative = (regions: readonly JoinedMapRegion[]): MapNationalValue => {
  const usable = regions.filter(
    (region) =>
      (region.status === "value" || region.status === "zero") &&
      region.numerator != null &&
      region.denominator != null &&
      region.denominator !== 0,
  );
  if (usable.length === 0) {
    return {
      value: null,
      method: "undefined",
      numerator: null,
      denominator: null,
      note: "Landeswert braucht Zähler und Nenner. Kantonsquoten werden nicht gemittelt.",
    };
  }
  const numerator = usable.reduce((total, region) => total + (region.numerator ?? 0), 0);
  const denominator = usable.reduce((total, region) => total + (region.denominator ?? 0), 0);
  if (denominator === 0) {
    return {
      value: null,
      method: "undefined",
      numerator,
      denominator,
      note: "Nenner 0. Relativer Landeswert ist nicht definiert.",
    };
  }
  return {
    value: numerator / denominator,
    method: "ratio",
    numerator,
    denominator,
    note: `Summe der Zähler / Summe der Nenner · ${numerator} / ${denominator}`,
  };
};

export const joinMapData = (options: MapJoinOptions): MapJoinResult => {
  const valueKind = options.valueKind ?? "absolute";
  const seen = new Map<string, MapDatum>();
  const duplicates: string[] = [];
  const unknownIds: string[] = [];
  const territoryIds = new Set(options.territories.map((territory) => territory.id));

  for (const datum of options.data) {
    if (seen.has(datum.id)) {
      if (!duplicates.includes(datum.id)) {
        duplicates.push(datum.id);
      }
    }
    seen.set(datum.id, datum);
    if (!territoryIds.has(datum.id) && !unknownIds.includes(datum.id)) {
      unknownIds.push(datum.id);
    }
  }

  const provisional = options.territories.map((territory) => {
    const datum = seen.get(territory.id);
    const present = datum != null;
    const denominator = finiteOrNull(datum?.denominator);
    const numerator = finiteOrNull(datum?.numerator);
    let value = finiteOrNull(datum?.value ?? null);
    if (valueKind === "relative" && value == null && numerator != null && denominator) {
      value = numerator / denominator;
    }
    const status = statusOf(datum?.value ?? value, present, valueKind, denominator);
    return {
      id: territory.id,
      name: territory.name,
      status: present ? status : "missing",
      value: present ? value : null,
      numerator: present ? numerator : null,
      denominator: present ? denominator : null,
    };
  });

  const finiteValues = provisional.flatMap((region) =>
    region.status === "value" || region.status === "zero" ? [region.value ?? 0] : [],
  );
  const min = finiteValues.length === 0 ? null : Math.min(...finiteValues);
  const max = finiteValues.length === 0 ? null : Math.max(...finiteValues);

  const regions: JoinedMapRegion[] = provisional.map((region) => {
    let fill = MAP_MISSING_FILL;
    if (region.status === "zero") {
      fill = MAP_ZERO_FILL;
    } else if (region.status === "invalid") {
      fill = MAP_INVALID_FILL;
    } else if (region.status === "value" && region.value != null && min != null && max != null) {
      fill = sequentialFill(region.value, min, max);
    } else if (options.data.length === 0) {
      fill = MAP_EMPTY_FILL;
    }
    return { ...region, fill };
  });

  const missingIds = regions
    .filter((region) => region.status === "missing")
    .map((region) => region.id);
  const reported = regions.filter(
    (region) => region.status === "value" || region.status === "zero",
  ).length;
  const historicalMismatch =
    options.geometry.kind === "host" &&
    options.dataStand != null &&
    options.dataStand !== "" &&
    options.geometry.stand !== options.dataStand;

  const stops: MapLegendStop[] =
    min == null || max == null
      ? []
      : [
          { value: min, fill: sequentialFill(min, min, max), label: String(min) },
          { value: max, fill: sequentialFill(max, min, max), label: String(max) },
        ];

  return {
    regions,
    duplicates,
    unknownIds,
    missingIds,
    historicalMismatch,
    reported,
    expected: regions.length,
    empty: options.data.length === 0,
    national: valueKind === "relative" ? nationalRelative(regions) : nationalAbsolute(regions),
    legend: { min, max, stops },
    valueKind,
    unit: options.unit ?? null,
    referenceLabel: options.referenceLabel ?? null,
  };
};

export const formatMapValue = (
  region: Pick<JoinedMapRegion, "status" | "value">,
  unit?: string | null,
): string => {
  if (region.status === "missing") {
    return "fehlende Meldung";
  }
  if (region.status === "invalid") {
    return "ungültig";
  }
  if (region.value == null) {
    return "fehlende Meldung";
  }
  return unit ? `${region.value} ${unit}` : String(region.value);
};
