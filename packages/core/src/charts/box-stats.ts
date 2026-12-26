export interface BoxStats {
  n: number;
  q1: number;
  median: number;
  q3: number;
  iqr: number;
  whiskerLow: number;
  whiskerHigh: number;
  outliers: number[];
  method: "linear-rank-(n-1)*p";
  smallSample: boolean;
}

export interface PreparedBoxStats {
  n?: number;
  q1: number;
  median: number;
  q3: number;
  whiskerLow: number;
  whiskerHigh: number;
  outliers?: readonly number[];
}

/** Linear interpolation at rank (n−1)×p. Sorts a copy. */
export const quantile = (sorted: readonly number[], p: number): number => {
  if (sorted.length === 0) {
    return Number.NaN;
  }
  if (sorted.length === 1) {
    return sorted[0]!;
  }
  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) {
    return sorted[lower]!;
  }
  const weight = position - lower;
  return sorted[lower]! * (1 - weight) + sorted[upper]! * weight;
};

export const boxStats = (values: readonly number[]): BoxStats | null => {
  const sorted = values
    .filter((value) => Number.isFinite(value))
    .slice()
    .sort((a, b) => a - b);
  if (sorted.length === 0) {
    return null;
  }
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const lowFence = q1 - 1.5 * iqr;
  const highFence = q3 + 1.5 * iqr;
  const inside = sorted.filter((value) => value >= lowFence && value <= highFence);
  return {
    n: sorted.length,
    q1,
    median,
    q3,
    iqr,
    whiskerLow: inside[0] ?? q1,
    whiskerHigh: inside[inside.length - 1] ?? q3,
    outliers: sorted.filter((value) => value < lowFence || value > highFence),
    method: "linear-rank-(n-1)*p",
    smallSample: sorted.length < 4,
  };
};

export const preparedBoxError = (stats: PreparedBoxStats): string | null => {
  const numbers = [
    stats.whiskerLow,
    stats.q1,
    stats.median,
    stats.q3,
    stats.whiskerHigh,
    ...(stats.outliers ?? []),
  ];
  if (numbers.some((value) => !Number.isFinite(value))) {
    return "prepared box contains a non-finite value";
  }
  if (
    !(
      stats.whiskerLow <= stats.q1 &&
      stats.q1 <= stats.median &&
      stats.median <= stats.q3 &&
      stats.q3 <= stats.whiskerHigh
    )
  ) {
    return "prepared box must follow whiskerLow <= q1 <= median <= q3 <= whiskerHigh";
  }
  return null;
};
