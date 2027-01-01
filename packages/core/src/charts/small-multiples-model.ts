export interface SmallMultipleRow {
  year: number;
  value: number | null;
}

export interface SmallMultiplePanel {
  id: string;
  title: string;
  rows: readonly SmallMultipleRow[];
}

export interface SmallMultipleLongRow {
  year: number;
  key: string;
  title: string;
  value: number | null;
}

export interface SmallMultipleDomain {
  readonly min: number;
  readonly max: number;
}

export type SmallMultipleYearStatus = "value" | "missing" | "absent";

const finite = (value: number | null | undefined): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const finiteYear = (value: number): number | null =>
  Number.isInteger(value) && Number.isFinite(value) ? value : null;

/** Keep each panel's row order. Missing values stay null. */
export const prepareSmallMultiplePanels = (
  rows: readonly SmallMultipleLongRow[],
): readonly SmallMultiplePanel[] => {
  const order: string[] = [];
  const panels = new Map<string, { id: string; title: string; rows: SmallMultipleRow[] }>();
  for (const row of rows) {
    const year = finiteYear(row.year);
    if (year == null || !row.key.trim()) {
      continue;
    }
    const current = panels.get(row.key);
    const next: SmallMultipleRow = { year, value: finite(row.value) };
    if (!current) {
      order.push(row.key);
      panels.set(row.key, { id: row.key, title: row.title, rows: [next] });
      continue;
    }
    current.rows.push(next);
    current.title = row.title;
  }
  return order.flatMap((key) => {
    const panel = panels.get(key);
    return panel ? [panel] : [];
  });
};

export const smallMultipleYears = (panels: readonly SmallMultiplePanel[]): readonly number[] => {
  const years = new Set<number>();
  for (const panel of panels) {
    for (const row of panel.rows) {
      years.add(row.year);
    }
  }
  return [...years].sort((left, right) => left - right);
};

export const smallMultipleYearStatus = (
  panel: SmallMultiplePanel,
  year: number | null,
): { status: SmallMultipleYearStatus; value: number | null; index: number | null } => {
  if (year == null) {
    return { status: "absent", value: null, index: null };
  }
  const index = panel.rows.findIndex((row) => row.year === year);
  if (index < 0) {
    return { status: "absent", value: null, index: null };
  }
  const value = panel.rows[index]?.value ?? null;
  return { status: value == null ? "missing" : "value", value, index };
};

const valuesOf = (panels: readonly SmallMultiplePanel[]): number[] =>
  panels.flatMap((panel) => panel.rows.flatMap((row) => (row.value == null ? [] : [row.value])));

const domainFrom = (values: readonly number[]): SmallMultipleDomain => {
  if (values.length === 0) {
    return { min: 0, max: 1 };
  }
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  return min === max ? { min, max: min + 1 } : { min, max };
};

/** One Y extent for every panel. Includes 0 so a measured zero stays comparable. */
export const sharedSmallMultipleDomain = (
  panels: readonly SmallMultiplePanel[],
): SmallMultipleDomain => domainFrom(valuesOf(panels));

export const panelSmallMultipleDomain = (panel: SmallMultiplePanel): SmallMultipleDomain =>
  domainFrom(valuesOf([panel]));

const NAMES = [
  "Zürich",
  "Berne",
  "Ticino",
  "Genève",
  "Basel",
  "Luzern",
  "St. Gallen",
  "Aargau",
  "Thurgau",
  "Vaud",
  "Valais",
  "Fribourg",
  "Neuchâtel",
  "Jura",
  "Schaffhausen",
  "Solothurn",
  "Schwyz",
  "Zug",
  "Uri",
  "Obwalden",
  "Nidwalden",
  "Glarus",
  "Appenzell Ausserrhoden",
  "Appenzell Innerrhoden",
  "Graubünden",
  "Wallis",
] as const;

/** Deterministic panels with gaps, reversed rows, and multilingual titles. */
export const syntheticSmallMultiples = (count = 26): readonly SmallMultiplePanel[] => {
  const total = Math.max(0, Math.min(count, NAMES.length));
  return NAMES.slice(0, total).map((title, index) => {
    const rows: SmallMultipleRow[] = [
      { year: 2024, value: index % 7 === 0 ? null : index * 3 },
      { year: 2025, value: 10 + index },
      { year: 2026, value: 40 + index * 2 },
    ];
    if (index % 5 === 0) {
      rows.splice(1, 1);
    }
    if (index % 3 === 0) {
      rows.reverse();
    }
    return { id: `panel-${index + 1}`, title, rows };
  });
};
