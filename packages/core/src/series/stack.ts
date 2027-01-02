import type { DataAccessor } from "../core";
import { normalizeAccessor } from "../core";
import type { NumericDomain } from "../scales";

export type StackMissingMode = "zero" | "gap";

export interface StackSeries<TDatum> {
  id: string;
  value: DataAccessor<TDatum, number | null | undefined>;
}

export const isFiniteStackValue = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** True when every stacked series has a finite value at this row. Zero stays complete. */
export const isCompleteStackIndex = <TDatum>(
  datum: TDatum,
  index: number,
  series: readonly StackSeries<TDatum>[],
): boolean =>
  series.every((entry) => isFiniteStackValue(normalizeAccessor(entry.value)(datum, index)));

/**
 * True when this series and every series below it have a finite value.
 * A missing upper series does not hide a fully measured lower series.
 */
export const isDefinedStackSeriesIndex = <TDatum>(
  datum: TDatum,
  index: number,
  series: readonly StackSeries<TDatum>[],
  seriesIndex: number,
): boolean => {
  for (let current = 0; current <= seriesIndex; current += 1) {
    const entry = series[current];
    if (!entry || !isFiniteStackValue(normalizeAccessor(entry.value)(datum, index))) {
      return false;
    }
  }
  return seriesIndex >= 0 && seriesIndex < series.length;
};

/** True when every series below this one has a finite value. The series itself may be missing. */
export const isDefinedStackBaselineIndex = <TDatum>(
  datum: TDatum,
  index: number,
  series: readonly StackSeries<TDatum>[],
  seriesIndex: number,
): boolean => seriesIndex === 0 || isDefinedStackSeriesIndex(datum, index, series, seriesIndex - 1);

export interface StackedValue<TDatum> {
  datum: TDatum;
  index: number;
  seriesId: string;
  value: number;
  y0: number;
  y1: number;
}

export const getStackedValues = <TDatum>(
  data: readonly TDatum[],
  series: readonly StackSeries<TDatum>[],
): StackedValue<TDatum>[][] => {
  const accessors = series.map((entry) => ({ id: entry.id, read: normalizeAccessor(entry.value) }));
  const layers = series.map((): StackedValue<TDatum>[] => []);

  for (const [index, datum] of data.entries()) {
    let positive = 0;
    let negative = 0;

    accessors.forEach((entry, seriesIndex) => {
      const raw = entry.read(datum, index);
      const value = typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
      const y0 = value >= 0 ? positive : negative;
      const y1 = y0 + value;

      if (value >= 0) {
        positive = y1;
      } else {
        negative = y1;
      }

      layers[seriesIndex]?.push({ datum, index, seriesId: entry.id, value, y0, y1 });
    });
  }

  return layers;
};

export const inferStackedDomain = <TDatum>(
  data: readonly TDatum[],
  series: readonly StackSeries<TDatum>[],
  sourceIndices?: readonly number[],
  stackMissing: StackMissingMode = "zero",
): NumericDomain => {
  let min = 0;
  let max = 0;
  const accessors = series.map((entry) => normalizeAccessor(entry.value));

  for (let position = 0; position < data.length; position += 1) {
    const datum = data[position]!;
    const index = sourceIndices?.[position] ?? position;
    if (stackMissing === "gap" && !isCompleteStackIndex(datum, index, series)) {
      continue;
    }
    let positive = 0;
    let negative = 0;

    for (const read of accessors) {
      const raw = read(datum, index);
      const value = typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
      if (value >= 0) {
        positive += value;
      } else {
        negative += value;
      }
    }

    min = Math.min(min, negative);
    max = Math.max(max, positive);
  }

  if (min === max) {
    return [min - 1, max + 1];
  }

  return [min, max];
};

export const inferGroupedDomain = <TDatum>(
  data: readonly TDatum[],
  series: readonly StackSeries<TDatum>[],
  sourceIndices?: readonly number[],
): NumericDomain => {
  let min = 0;
  let max = 0;

  for (const entry of series) {
    const read = normalizeAccessor(entry.value);
    for (let position = 0; position < data.length; position += 1) {
      const datum = data[position]!;
      const index = sourceIndices?.[position] ?? position;
      const raw = read(datum, index);
      if (typeof raw === "number" && Number.isFinite(raw)) {
        min = Math.min(min, raw);
        max = Math.max(max, raw);
      }
    }
  }

  if (min === max) {
    return [min - 1, max + 1];
  }

  return [min, max];
};

export interface SignedStackPoint {
  y0: number;
  y1: number;
  value: number | null;
  /** False for null, NaN, and Infinity. Zero stays defined and does not move the baseline. */
  defined: boolean;
}

/**
 * Stack finite values with separate positive and negative baselines.
 * Missing values do not become zero and do not move either baseline.
 */
export const getSignedStackValues = <TDatum>(
  data: readonly TDatum[],
  series: readonly StackSeries<TDatum>[],
): SignedStackPoint[][] => {
  const readers = series.map((entry) => normalizeAccessor(entry.value));
  const positive = data.map(() => 0);
  const negative = data.map(() => 0);

  return series.map((_entry, seriesIndex) =>
    data.map((datum, index) => {
      const raw = readers[seriesIndex]?.(datum, index);
      const defined = typeof raw === "number" && Number.isFinite(raw);
      if (!defined) {
        return { y0: 0, y1: 0, value: null, defined: false };
      }

      if (raw > 0) {
        const y0 = positive[index] ?? 0;
        const y1 = y0 + raw;
        positive[index] = y1;
        return { y0, y1, value: raw, defined: true };
      }

      if (raw < 0) {
        const y0 = negative[index] ?? 0;
        const y1 = y0 + raw;
        negative[index] = y1;
        return { y0, y1, value: raw, defined: true };
      }

      const y0 = positive[index] ?? 0;
      return { y0, y1: y0, value: 0, defined: true };
    }),
  );
};

export const signedStackExtent = (
  layers: readonly (readonly SignedStackPoint[])[],
): NumericDomain => {
  let min = 0;
  let max = 0;

  for (const layer of layers) {
    for (const point of layer) {
      if (!point.defined) {
        continue;
      }
      min = Math.min(min, point.y0, point.y1);
      max = Math.max(max, point.y0, point.y1);
    }
  }

  if (min === max) {
    return [min - 1, max + 1];
  }

  return [min, max];
};
