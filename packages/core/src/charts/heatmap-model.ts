export type HeatmapDuplicateStrategy = "last";

export interface HeatmapCell {
  x: string;
  y: string;
  value: number | null;
  missing: boolean;
  invalid: boolean;
  duplicate: boolean;
}

export const buildHeatmapCells = (options: {
  points: readonly { x: string; y: string; value: number | null }[];
  xOrder: readonly string[];
  yOrder: readonly string[];
  duplicate?: HeatmapDuplicateStrategy;
}): HeatmapCell[] => {
  const seen = new Map<string, { value: number | null; duplicate: boolean }>();
  for (const point of options.points) {
    const key = `${point.x}\u0000${point.y}`;
    const previous = seen.get(key);
    seen.set(key, { value: point.value, duplicate: previous != null });
  }

  return options.yOrder.flatMap((y) =>
    options.xOrder.map((x) => {
      const stored = seen.get(`${x}\u0000${y}`);
      if (!stored) {
        return { x, y, value: null, missing: true, invalid: false, duplicate: false };
      }
      const invalid = stored.value != null && !Number.isFinite(stored.value);
      return {
        x,
        y,
        value: invalid ? null : stored.value,
        missing: false,
        invalid,
        duplicate: stored.duplicate,
      };
    }),
  );
};

export const heatmapColor = (
  value: number | null,
  min: number,
  max: number,
  scale: "sequential" | "diverging",
): string => {
  if (value == null || !Number.isFinite(value) || min === max) {
    return "var(--chart-neutral, var(--muted))";
  }
  if (scale === "diverging") {
    const peak = Math.max(Math.abs(min), Math.abs(max), 1);
    const amount = Math.round((Math.abs(value) / peak) * 100);
    const token =
      value < 0
        ? "var(--chart-1)"
        : value > 0
          ? "var(--chart-2)"
          : "var(--chart-neutral, var(--muted))";
    return `color-mix(in srgb, ${token} ${amount}%, var(--chart-neutral, var(--muted)))`;
  }
  const amount = Math.round(((value - min) / (max - min)) * 100);
  return `color-mix(in srgb, var(--chart-2) ${amount}%, var(--chart-neutral, var(--muted)))`;
};
