export const domainKey = (
  value: string | number | Date | null | undefined,
  index: number,
): string => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? `index:${index}` : value.toISOString();
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return `n:${value}`;
  }

  if (typeof value === "string" && value.length > 0) {
    return `s:${value}`;
  }

  return `index:${index}`;
};

export const uniquifyKeys = (keys: readonly string[]): string[] => {
  const seen = new Map<string, number>();

  return keys.map((key) => {
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    return count === 0 ? key : `${key}#${count}`;
  });
};

/**
 * Scatter identity. A finite number or non-empty string is the stable id and
 * does not include Y. Missing ids keep the x/index/y fallback.
 * Duplicate ids are disambiguated later by {@link uniquifyKeys}.
 */
export const scatterPointKey = (
  seriesId: string,
  xValue: string | number | Date | null | undefined,
  index: number,
  yValue: number | null | undefined,
  pointId?: string | number | null,
): string => {
  if (typeof pointId === "number" && Number.isFinite(pointId)) {
    return pointKey(seriesId, pointId, index);
  }

  if (typeof pointId === "string" && pointId.length > 0) {
    return pointKey(seriesId, pointId, index);
  }

  return pointKey(
    seriesId,
    xValue,
    index,
    typeof yValue === "number" && Number.isFinite(yValue) ? yValue : null,
  );
};

export const pointKey = (
  seriesId: string,
  xValue: string | number | Date | null | undefined,
  index: number,
  yValue?: number | null,
): string => {
  const base = `${seriesId}::${domainKey(xValue, index)}`;
  if (yValue == null || !Number.isFinite(yValue)) {
    return base;
  }

  return `${base}::n:${yValue}`;
};

export const barKey = (seriesId: string, category: string): string => `${seriesId}::${category}`;

export const sliceKey = (label: string, index: number): string =>
  label.length > 0 ? `s:${label}` : `slice-${index}`;
