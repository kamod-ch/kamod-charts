export interface FunnelInput {
  label: string;
  value: number | null;
}

export interface FunnelStage {
  id: string;
  label: string;
  value: number | null;
  invalid: boolean;
  /** Width relative to the largest non-negative value. The last stage stays a rectangle. */
  widthRatio: number;
  nextWidthRatio: number;
  startShare: number | null;
  previousShare: number | null;
}

const finite = (value: number | null): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/** Preserve input order. Identical labels stay distinct because ids use the index. */
export const buildFunnelStages = (rows: readonly FunnelInput[]): FunnelStage[] => {
  const values = rows.map((row) => finite(row.value));
  let max = 0;
  for (const value of values) {
    if (value != null && value > max) {
      max = value;
    }
  }
  const first = values[0];

  return rows.map((row, index) => {
    const value = values[index] ?? null;
    const invalid = value != null && value < 0;
    const usable = value != null && value >= 0 ? value : null;
    const widthRatio = max > 0 && usable != null ? usable / max : 0;
    const next = index === rows.length - 1 ? usable : values[index + 1];
    const nextUsable = next != null && next >= 0 ? next : 0;
    const nextWidthRatio = index === rows.length - 1 ? widthRatio : max > 0 ? nextUsable / max : 0;
    const previous = index === 0 ? null : values[index - 1];
    return {
      id: `funnel-${index}`,
      label: row.label,
      value,
      invalid,
      widthRatio,
      nextWidthRatio,
      startShare: first != null && first > 0 && usable != null ? usable / first : null,
      previousShare:
        index === 0 || previous == null || previous <= 0 || usable == null
          ? null
          : usable / previous,
    };
  });
};
