import { downsampleMinMaxSegmented } from "../performance/downsample-min-max-segmented";

export type SeriesGeometryMode = "idle" | "exact" | "reduced" | "fallback";

export interface SeriesGeometryPlan {
  mode: SeriesGeometryMode;
  rawCount: number;
  visibleCount: number;
  geometryCount: number;
  budget: number;
  /**
   * Original indices used for the path, in X order.
   * Omitted on `fallback` so the series draws every row.
   */
  indices?: readonly number[];
  /** X positions that must break the path, including nulls and explicit time gaps. */
  gapXs: readonly number[];
  /** True when mandatory segment endpoints do not fit the budget. Later segments are omitted. */
  budgetExceeded: boolean;
}

export interface PlanSeriesGeometryInput<TDatum> {
  data: readonly TDatum[];
  readX: (datum: TDatum, index: number) => number | Date | null | undefined;
  readY: (datum: TDatum, index: number) => number | null | undefined;
  plotWidth: number;
  window?: readonly [number, number] | readonly [Date, Date];
  pointsPerPixel?: number;
  maxPoints?: number;
  gapThreshold?: number;
}

interface PlacedRow {
  source: number;
  x: number;
  y: number | null;
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const readXAsNumber = <TDatum>(
  datum: TDatum,
  index: number,
  readX: PlanSeriesGeometryInput<TDatum>["readX"],
): number | null => {
  const value = readX(datum, index);
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }
  return isFiniteNumber(value) ? value : null;
};

const readYAsNumber = <TDatum>(
  datum: TDatum,
  index: number,
  readY: PlanSeriesGeometryInput<TDatum>["readY"],
): number | null => {
  const value = readY(datum, index);
  return isFiniteNumber(value) ? value : null;
};

export const geometryBudgetForWidth = (
  plotWidth: number,
  pointsPerPixel = 2,
  maxPoints?: number,
): number => {
  if (!(plotWidth > 0) || !(pointsPerPixel > 0)) {
    return 0;
  }
  const fromWidth = Math.floor(plotWidth * pointsPerPixel);
  if (maxPoints == null || !Number.isFinite(maxPoints)) {
    return fromWidth;
  }
  return Math.max(0, Math.min(fromWidth, Math.floor(maxPoints)));
};

const windowBounds = (
  window: PlanSeriesGeometryInput<unknown>["window"],
): readonly [number, number] | null => {
  if (!window) {
    return null;
  }
  const start = window[0] instanceof Date ? window[0].getTime() : window[0];
  const end = window[1] instanceof Date ? window[1].getTime() : window[1];
  if (!isFiniteNumber(start) || !isFiniteNumber(end) || start === end) {
    return null;
  }
  return start < end ? [start, end] : [end, start];
};

const placeRows = <TDatum>(input: PlanSeriesGeometryInput<TDatum>): PlacedRow[] => {
  const placed: PlacedRow[] = [];
  for (let index = 0; index < input.data.length; index += 1) {
    const datum = input.data[index]!;
    const x = readXAsNumber(datum, index, input.readX);
    if (x == null) {
      continue;
    }
    placed.push({ source: index, x, y: readYAsNumber(datum, index, input.readY) });
  }
  placed.sort((left, right) => left.x - right.x || left.source - right.source);
  return placed;
};

const clipRows = (
  placed: readonly PlacedRow[],
  bounds: readonly [number, number] | null,
): PlacedRow[] => {
  if (!bounds) {
    return [...placed];
  }
  const [start, end] = bounds;
  let first = -1;
  let last = -1;
  for (let index = 0; index < placed.length; index += 1) {
    if (placed[index]!.x >= start && placed[index]!.x <= end) {
      if (first < 0) {
        first = index;
      }
      last = index;
    }
  }
  if (first < 0 || last < 0) {
    return [];
  }
  return placed.slice(Math.max(0, first - 1), Math.min(placed.length, last + 2));
};

const visibleCountFor = (
  placed: readonly PlacedRow[],
  bounds: readonly [number, number] | null,
): number => {
  if (!bounds) {
    return placed.length;
  }
  const [start, end] = bounds;
  return placed.reduce((sum, row) => (row.x >= start && row.x <= end ? sum + 1 : sum), 0);
};

const gapPositions = (rows: readonly PlacedRow[], gapThreshold: number | undefined): number[] => {
  const gaps: number[] = [];
  let previousX: number | null = null;
  const threshold =
    gapThreshold != null && Number.isFinite(gapThreshold) && gapThreshold > 0 ? gapThreshold : null;
  for (const row of rows) {
    if (row.y == null) {
      gaps.push(row.x);
      previousX = null;
      continue;
    }
    if (previousX != null && threshold != null && row.x - previousX > threshold) {
      gaps.push((previousX + row.x) / 2);
    }
    previousX = row.x;
  }
  return gaps;
};

const finiteRuns = (rows: readonly PlacedRow[]): number => {
  let runs = 0;
  let open = false;
  for (const row of rows) {
    if (row.y == null) {
      open = false;
      continue;
    }
    if (!open) {
      runs += 1;
      open = true;
    }
  }
  return runs;
};

const extremaSources = (
  rows: readonly PlacedRow[],
  bounds: readonly [number, number] | null,
): number[] => {
  let min: PlacedRow | null = null;
  let max: PlacedRow | null = null;
  for (const row of rows) {
    if (row.y == null) {
      continue;
    }
    if (bounds && (row.x < bounds[0] || row.x > bounds[1])) {
      continue;
    }
    if (!min || row.y < min.y!) {
      min = row;
    }
    if (!max || row.y > max.y!) {
      max = row;
    }
  }
  return [min?.source, max?.source].filter((value): value is number => value != null);
};

export const planSeriesGeometry = <TDatum>(
  input: PlanSeriesGeometryInput<TDatum>,
): SeriesGeometryPlan => {
  const budget = geometryBudgetForWidth(input.plotWidth, input.pointsPerPixel, input.maxPoints);
  const bounds = windowBounds(input.window);
  const placed = placeRows(input);
  const visibleCount = visibleCountFor(placed, bounds);
  const clipped = clipRows(placed, bounds);
  const gapXs = gapPositions(clipped, input.gapThreshold);
  const rawCount = input.data.length;

  if (budget <= 0) {
    return {
      mode: "idle",
      rawCount,
      visibleCount,
      geometryCount: 0,
      budget,
      indices: [],
      gapXs,
      budgetExceeded: false,
    };
  }

  const finite = clipped.filter((row) => row.y != null);
  const exceeded = finiteRuns(clipped) > budget;
  if (finite.length <= budget) {
    return {
      mode: "exact",
      rawCount,
      visibleCount,
      geometryCount: finite.length,
      budget,
      indices: finite.map((row) => row.source),
      gapXs,
      budgetExceeded: exceeded,
    };
  }

  const sampled = downsampleMinMaxSegmented(
    clipped,
    (row) => row.x,
    (row) => row.y,
    { budget, gapThreshold: input.gapThreshold },
  );
  const bySource = new Map(clipped.map((row) => [row.source, row]));
  const selected = new Set(sampled.points.map((point) => clipped[point.index]!.source));
  for (const source of extremaSources(clipped, bounds)) {
    selected.add(source);
  }
  const indices = [...selected].sort(
    (left, right) => (bySource.get(left)?.x ?? 0) - (bySource.get(right)?.x ?? 0) || left - right,
  );

  return {
    mode: "reduced",
    rawCount,
    visibleCount,
    geometryCount: indices.length,
    budget,
    indices,
    gapXs,
    budgetExceeded: exceeded,
  };
};

const sharesRaster = <TDatum>(
  data: readonly TDatum[],
  reads: readonly ((datum: TDatum, index: number) => number | null | undefined)[],
  sources: readonly number[],
): boolean => {
  for (const index of sources) {
    const flags = reads.map((read) => isFiniteNumber(read(data[index]!, index)));
    const any = flags.some(Boolean);
    const all = flags.every(Boolean);
    if (any && !all) {
      return false;
    }
  }
  return true;
};

export interface PlanChartGeometryInput<TDatum> extends Omit<
  PlanSeriesGeometryInput<TDatum>,
  "readY"
> {
  readYs: readonly ((datum: TDatum, index: number) => number | null | undefined)[];
  stacked?: boolean;
  /** When set, an incomplete stack is planned as a shared gap on every series. */
  readStackComplete?: (datum: TDatum, index: number) => boolean;
}

export interface ChartGeometryPlan {
  mode: SeriesGeometryMode;
  rawCount: number;
  visibleCount: number;
  geometryCount: number;
  budget: number;
  budgetExceeded: boolean;
  /** Shared indices for stacked series. Omitted on fallback. */
  sharedIndices?: readonly number[];
  series: readonly SeriesGeometryPlan[];
}

export const planChartGeometry = <TDatum>(
  input: PlanChartGeometryInput<TDatum>,
): ChartGeometryPlan => {
  const reads = input.readYs.length > 0 ? input.readYs : [() => null];
  const plannedReads =
    input.stacked && input.readStackComplete
      ? reads.map(
          (readY) => (datum: TDatum, index: number) =>
            input.readStackComplete!(datum, index) ? readY(datum, index) : null,
        )
      : reads;
  const series = plannedReads.map((readY) =>
    planSeriesGeometry({
      ...input,
      readY,
    }),
  );
  const first = series[0]!;
  if (input.stacked) {
    const bounds = windowBounds(input.window);
    const visibleSources: number[] = [];
    for (let index = 0; index < input.data.length; index += 1) {
      const x = readXAsNumber(input.data[index]!, index, input.readX);
      if (x == null) {
        continue;
      }
      if (!bounds || (x >= bounds[0] && x <= bounds[1])) {
        visibleSources.push(index);
      }
    }
    if (!sharesRaster(input.data, plannedReads, visibleSources)) {
      return {
        mode: "fallback",
        rawCount: first.rawCount,
        visibleCount: first.visibleCount,
        geometryCount: input.data.length,
        budget: first.budget,
        budgetExceeded: false,
        series,
      };
    }
    const union = new Set<number>();
    for (const plan of series) {
      for (const index of plan.indices ?? []) {
        union.add(index);
      }
    }
    const byX = new Map<number, number>();
    for (let index = 0; index < input.data.length; index += 1) {
      const x = readXAsNumber(input.data[index]!, index, input.readX);
      if (x != null) {
        byX.set(index, x);
      }
    }
    const sharedIndices = [...union].sort(
      (left, right) => (byX.get(left) ?? 0) - (byX.get(right) ?? 0) || left - right,
    );
    const mode =
      first.mode === "idle"
        ? "idle"
        : series.some((plan) => plan.mode === "reduced")
          ? "reduced"
          : "exact";
    return {
      mode,
      rawCount: first.rawCount,
      visibleCount: first.visibleCount,
      geometryCount: sharedIndices.length,
      budget: first.budget,
      budgetExceeded: series.some((plan) => plan.budgetExceeded),
      sharedIndices,
      series,
    };
  }

  return {
    mode: series.some((plan) => plan.mode === "reduced")
      ? "reduced"
      : series.some((plan) => plan.mode === "idle")
        ? "idle"
        : "exact",
    rawCount: first.rawCount,
    visibleCount: first.visibleCount,
    geometryCount: Math.max(...series.map((plan) => plan.geometryCount)),
    budget: first.budget,
    budgetExceeded: series.some((plan) => plan.budgetExceeded),
    series,
  };
};
