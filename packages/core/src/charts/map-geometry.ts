export type MapRing = readonly (readonly [number, number])[];

export interface MapTerritory {
  readonly id: string;
  readonly name: string;
  readonly rings: readonly MapRing[];
}

export type MapGeometryKind = "schematic" | "host";

export interface MapGeometrySource {
  readonly kind: MapGeometryKind;
  readonly stand: string;
  readonly label: string;
  readonly attribution: string;
}

export interface SwissCanton {
  readonly id: string;
  readonly number: number;
  readonly name: string;
}

/** Official BFS canton order and abbreviations. Identifiers only, not geometries. */
export const SWISS_CANTONS: readonly SwissCanton[] = [
  { id: "ZH", number: 1, name: "Zürich" },
  { id: "BE", number: 2, name: "Bern" },
  { id: "LU", number: 3, name: "Luzern" },
  { id: "UR", number: 4, name: "Uri" },
  { id: "SZ", number: 5, name: "Schwyz" },
  { id: "OW", number: 6, name: "Obwalden" },
  { id: "NW", number: 7, name: "Nidwalden" },
  { id: "GL", number: 8, name: "Glarus" },
  { id: "ZG", number: 9, name: "Zug" },
  { id: "FR", number: 10, name: "Freiburg" },
  { id: "SO", number: 11, name: "Solothurn" },
  { id: "BS", number: 12, name: "Basel-Stadt" },
  { id: "BL", number: 13, name: "Basel-Landschaft" },
  { id: "SH", number: 14, name: "Schaffhausen" },
  { id: "AR", number: 15, name: "Appenzell Ausserrhoden" },
  { id: "AI", number: 16, name: "Appenzell Innerrhoden" },
  { id: "SG", number: 17, name: "St. Gallen" },
  { id: "GR", number: 18, name: "Graubünden" },
  { id: "AG", number: 19, name: "Aargau" },
  { id: "TG", number: 20, name: "Thurgau" },
  { id: "TI", number: 21, name: "Tessin" },
  { id: "VD", number: 22, name: "Waadt" },
  { id: "VS", number: 23, name: "Wallis" },
  { id: "NE", number: 24, name: "Neuenburg" },
  { id: "GE", number: 25, name: "Genf" },
  { id: "JU", number: 26, name: "Jura" },
];

export const SCHEMATIC_MAP_SOURCE: MapGeometrySource = {
  kind: "schematic",
  stand: "schematic-test",
  label: "Schematische Testansicht",
  attribution:
    "Schematische Testgeometrie von kamod-charts. Keine amtliche Kantonsgrenze und keine Schweizer Karte.",
};

export const SCHEMATIC_MAP_VIEWBOX = { width: 700, height: 400 } as const;

const cellRing = (x: number, y: number, width: number, height: number): MapRing => [
  [x, y],
  [x + width, y],
  [x + width, y + height],
  [x, y + height],
  [x, y],
];

/** Local 26-cell grid for tests and the labeled schematic demo. Not a canton outline. */
export const schematicCantonTerritories = (): MapTerritory[] => {
  const columns = 7;
  const cellWidth = 92;
  const cellHeight = 88;
  const gap = 8;
  const originX = 12;
  const originY = 12;
  return SWISS_CANTONS.map((canton, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = originX + column * (cellWidth + gap);
    const y = originY + row * (cellHeight + gap);
    return {
      id: canton.id,
      name: canton.name,
      rings: [cellRing(x, y, cellWidth, cellHeight)],
    };
  });
};

export const ringPath = (rings: readonly MapRing[]): string =>
  rings
    .map((ring) => {
      if (ring.length === 0) {
        return "";
      }
      const [first, ...rest] = ring;
      if (!first) {
        return "";
      }
      return `M${first[0]} ${first[1]}${rest.map((point) => `L${point[0]} ${point[1]}`).join("")}Z`;
    })
    .join("");

export const territoryCentroid = (territory: MapTerritory): readonly [number, number] => {
  const points = territory.rings.flat();
  if (points.length === 0) {
    return [0, 0];
  }
  const sum = points.reduce(
    (acc, point) => [acc[0] + point[0], acc[1] + point[1]] as [number, number],
    [0, 0],
  );
  return [sum[0] / points.length, sum[1] / points.length];
};

export const territoriesViewBox = (
  territories: readonly MapTerritory[],
  fallback = SCHEMATIC_MAP_VIEWBOX,
): { width: number; height: number } => {
  const points = territories.flatMap((territory) => territory.rings.flat());
  if (points.length === 0) {
    return fallback;
  }
  const maxX = Math.max(...points.map((point) => point[0]));
  const maxY = Math.max(...points.map((point) => point[1]));
  return {
    width: Math.max(fallback.width, Math.ceil(maxX + 12)),
    height: Math.max(fallback.height, Math.ceil(maxY + 12)),
  };
};

type GeoJsonPosition = readonly number[];
type GeoJsonRing = readonly GeoJsonPosition[];

const isPosition = (value: unknown): value is GeoJsonPosition =>
  Array.isArray(value) &&
  value.length >= 2 &&
  typeof value[0] === "number" &&
  typeof value[1] === "number";

const readRings = (geometry: unknown): GeoJsonRing[] => {
  if (!geometry || typeof geometry !== "object") {
    return [];
  }
  const record = geometry as { type?: unknown; coordinates?: unknown };
  if (record.type === "Polygon" && Array.isArray(record.coordinates)) {
    return record.coordinates.filter((ring): ring is GeoJsonRing => Array.isArray(ring));
  }
  if (record.type === "MultiPolygon" && Array.isArray(record.coordinates)) {
    return record.coordinates.flatMap((polygon) =>
      Array.isArray(polygon)
        ? polygon.filter((ring): ring is GeoJsonRing => Array.isArray(ring))
        : [],
    );
  }
  return [];
};

const projectLonLat = (
  lon: number,
  lat: number,
  bbox: { minLon: number; maxLon: number; minLat: number; maxLat: number },
  width: number,
  height: number,
  pad: number,
): readonly [number, number] => {
  const lonSpan = bbox.maxLon - bbox.minLon || 1;
  const latSpan = bbox.maxLat - bbox.minLat || 1;
  const x = pad + ((lon - bbox.minLon) / lonSpan) * (width - pad * 2);
  const y = pad + ((bbox.maxLat - lat) / latSpan) * (height - pad * 2);
  return [x, y];
};

export interface HostGeoJsonFeature {
  readonly type?: unknown;
  readonly properties?: Record<string, unknown> | null;
  readonly geometry?: unknown;
}

export interface HostGeoJsonCollection {
  readonly type?: unknown;
  readonly features?: readonly HostGeoJsonFeature[];
}

/**
 * Converts host-supplied GeoJSON polygons into map territories.
 * The host remains responsible for source, license, attribution, and stand.
 */
export const territoriesFromGeoJson = (
  collection: HostGeoJsonCollection,
  options: {
    idProperty: string;
    nameProperty?: string;
    width?: number;
    height?: number;
  },
): MapTerritory[] => {
  const features = collection.features ?? [];
  const raw = features.flatMap((feature) => {
    const properties = feature.properties ?? {};
    const id = properties[options.idProperty];
    if (typeof id !== "string" && typeof id !== "number") {
      return [];
    }
    const nameValue = options.nameProperty ? properties[options.nameProperty] : id;
    const rings = readRings(feature.geometry);
    return [
      {
        id: String(id),
        name: typeof nameValue === "string" ? nameValue : String(id),
        rings,
      },
    ];
  });
  const positions = raw.flatMap((feature) =>
    feature.rings.flatMap((ring) => ring.filter(isPosition)),
  );
  if (positions.length === 0) {
    return [];
  }
  const bbox = {
    minLon: Math.min(...positions.map((point) => point[0]!)),
    maxLon: Math.max(...positions.map((point) => point[0]!)),
    minLat: Math.min(...positions.map((point) => point[1]!)),
    maxLat: Math.max(...positions.map((point) => point[1]!)),
  };
  const width = options.width ?? SCHEMATIC_MAP_VIEWBOX.width;
  const height = options.height ?? SCHEMATIC_MAP_VIEWBOX.height;
  return raw.map((feature) => ({
    id: feature.id,
    name: feature.name,
    rings: feature.rings.map((ring) =>
      ring
        .filter(isPosition)
        .map((point) => projectLonLat(point[0]!, point[1]!, bbox, width, height, 12)),
    ),
  }));
};
