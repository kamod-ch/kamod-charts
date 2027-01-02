import { evaluateChartCompleteness } from "../data/completeness";

export const SCROLLY_YEARS = [2024, 2025, 2026] as const;

export const SCROLLY_CANTONS = [
  { id: "ZH", name: "Zürich" },
  { id: "BE", name: "Bern" },
  { id: "TI", name: "Tessin" },
] as const;

export const SCROLLY_STEPS = [
  {
    id: "overall",
    title: "Gesamtentwicklung",
    body: "Alle drei Kantone: 2024 = 100, 2025 = Lücke (2 von 3 gemeldet), 2026 = 160.",
  },
  {
    id: "gap-2025",
    title: "Lücke 2025",
    body: "Für 2025 fehlt die Meldung aus Bern. Die Teilsumme 80 wird nicht als vollständige Summe gezeigt.",
  },
  {
    id: "cantons",
    title: "Kantonsvergleich",
    body: "Zürich 60 / 75 / 90, Bern 40 / keine Meldung / 60, Tessin 0 / 5 / 10.",
  },
] as const;

export type ScrollyStepId = (typeof SCROLLY_STEPS)[number]["id"];
export type ScrollyCantonId = (typeof SCROLLY_CANTONS)[number]["id"];

export interface ScrollyRow {
  readonly year: number;
  readonly canton: string;
  readonly points: number | null;
}

export interface ScrollyIntent {
  readonly step: ScrollyStepId;
  /** Conscious canton choice. Scroll highlighting never writes this field. */
  readonly userCanton: string | null;
}

export interface ScrollyView {
  readonly step: ScrollyStepId;
  readonly stepIndex: number;
  readonly userCanton: string | null;
  readonly highlightCanton: string | null;
  readonly selectedYear: number | null;
  readonly selectedIndex: number | null;
  readonly chartMode: "sum" | "cantons";
}

export interface ScrollySumRow {
  readonly year: number;
  readonly total: number | null;
  readonly valid: number;
  readonly expected: number;
  readonly message: string | null;
}

export interface ScrollyCantonChartRow {
  readonly year: number;
  readonly ZH: number | null;
  readonly BE: number | null;
  readonly TI: number | null;
}

export const INITIAL_SCROLLY_INTENT: ScrollyIntent = Object.freeze({
  step: "overall",
  userCanton: null,
});

export const scrollyCantonName = (id: string): string =>
  SCROLLY_CANTONS.find((canton) => canton.id === id)?.name ?? id;

export const scrollyStepIndex = (step: ScrollyStepId): number =>
  SCROLLY_STEPS.findIndex((entry) => entry.id === step);

export const scrollyStepByIndex = (index: number): ScrollyStepId => {
  const clamped = Math.max(0, Math.min(SCROLLY_STEPS.length - 1, index));
  return SCROLLY_STEPS[clamped]!.id;
};

/**
 * Chart copy and selection are a pure function of the step and the conscious
 * canton choice. Re-entering a step, going backward, or skipping yields the
 * same view as opening that step directly.
 */
export const scrollyView = (intent: ScrollyIntent): ScrollyView => {
  const stepIndex = scrollyStepIndex(intent.step);
  const selectedYear = intent.step === "gap-2025" ? 2025 : intent.step === "cantons" ? 2026 : null;
  return {
    step: intent.step,
    stepIndex,
    userCanton: intent.userCanton,
    highlightCanton: intent.userCanton == null && intent.step === "cantons" ? "BE" : null,
    selectedYear,
    selectedIndex: selectedYear == null ? null : SCROLLY_YEARS.indexOf(selectedYear),
    chartMode: intent.step === "cantons" && intent.userCanton == null ? "cantons" : "sum",
  };
};

export const applyScrollyStep = (intent: ScrollyIntent, step: ScrollyStepId): ScrollyIntent =>
  intent.step === step ? intent : { step, userCanton: intent.userCanton };

export const applyScrollyUserCanton = (
  intent: ScrollyIntent,
  userCanton: string | null,
): ScrollyIntent => (intent.userCanton === userCanton ? intent : { step: intent.step, userCanton });

export const resetScrollyIntent = (): ScrollyIntent => INITIAL_SCROLLY_INTENT;

export const nextScrollyStep = (intent: ScrollyIntent): ScrollyIntent =>
  applyScrollyStep(intent, scrollyStepByIndex(scrollyStepIndex(intent.step) + 1));

export const previousScrollyStep = (intent: ScrollyIntent): ScrollyIntent =>
  applyScrollyStep(intent, scrollyStepByIndex(scrollyStepIndex(intent.step) - 1));

const sourceIndicesFor = (
  rows: readonly ScrollyRow[],
  year: number,
  userCanton: string | null,
): number[] =>
  rows.flatMap((row, index) =>
    row.year === year && (userCanton == null || row.canton === userCanton) ? [index] : [],
  );

export const prepareScrollySumRows = (
  rows: readonly ScrollyRow[],
  userCanton: string | null,
): readonly ScrollySumRow[] => {
  const expectedKeys = userCanton ? [userCanton] : SCROLLY_CANTONS.map((canton) => canton.id);
  return SCROLLY_YEARS.map((year) => {
    const sourceIndices = sourceIndicesFor(rows, year, userCanton);
    const slice = sourceIndices.map((index) => rows[index]!);
    const valid = slice.filter((row) => row.points != null).length;
    const partial = slice.reduce<number | null>((sum, row) => {
      if (row.points == null) {
        return sum;
      }
      return (sum ?? 0) + row.points;
    }, null);
    const completeness = evaluateChartCompleteness(
      [
        {
          year,
          total: partial,
          valid,
          expected: expectedKeys.length,
        },
      ],
      {
        periodField: "year",
        valueField: "total",
        validField: "valid",
        expectedField: "expected",
        keyField: "canton",
        expectedKeys,
        sourceRows: rows,
        sourceIndices: [sourceIndices],
      },
    )[0]!;
    return {
      year,
      total: completeness.value,
      valid: completeness.valid,
      expected: completeness.expected,
      message: completeness.message,
    };
  });
};

export const prepareScrollyCantonRows = (
  rows: readonly ScrollyRow[],
): readonly ScrollyCantonChartRow[] =>
  SCROLLY_YEARS.map((year) => {
    const value = (canton: ScrollyCantonId) =>
      rows.find((row) => row.year === year && row.canton === canton)?.points ?? null;
    return {
      year,
      ZH: value("ZH"),
      BE: value("BE"),
      TI: value("TI"),
    };
  });

export const formatScrollyValue = (value: number | null): string =>
  value == null ? "Lücke" : String(value);

export interface ScrollyTableColumn {
  readonly id: string;
  readonly header: string;
}

export interface ScrollyTableModel {
  readonly caption: string;
  readonly columns: readonly ScrollyTableColumn[];
  readonly rows: readonly Readonly<Record<string, string | number | null>>[];
  readonly activeIndex: number | null;
}

/** Table, chart and step text share the same step and canton intent. */
export const prepareScrollyTable = (
  view: ScrollyView,
  sumRows: readonly ScrollySumRow[],
  cantonRows: readonly ScrollyCantonChartRow[],
): ScrollyTableModel => {
  const step = SCROLLY_STEPS[view.stepIndex]!;
  const choice = view.userCanton ? scrollyCantonName(view.userCanton) : "Alle Kantone";
  const highlight = view.highlightCanton
    ? ` · Hervorgehoben: ${scrollyCantonName(view.highlightCanton)}`
    : "";
  const caption = `Schritt ${view.stepIndex + 1}: ${step.title} · ${choice}${highlight}`;
  if (view.chartMode === "cantons") {
    return {
      caption,
      columns: [
        { id: "year", header: "Jahr" },
        ...SCROLLY_CANTONS.map((canton) => ({ id: canton.id, header: canton.name })),
      ],
      rows: cantonRows.map((row) => ({
        year: row.year,
        ZH: row.ZH,
        BE: row.BE,
        TI: row.TI,
      })),
      activeIndex: view.selectedIndex,
    };
  }
  return {
    caption,
    columns: [
      { id: "year", header: "Jahr" },
      {
        id: "total",
        header: view.userCanton ? scrollyCantonName(view.userCanton) : "Ladepunkte",
      },
    ],
    rows: sumRows.map((row) => ({ year: row.year, total: row.total })),
    activeIndex: view.selectedIndex,
  };
};
