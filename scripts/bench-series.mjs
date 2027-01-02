export const BENCH_PLOT = { width: 960, height: 320 };
export const BENCH_MARGIN = { top: 16, right: 16, bottom: 32, left: 48 };
export const BENCH_RESIZE_WIDTH = 720;
export const BENCH_INITIAL_SEED = 42;

const mulberry32 = (seed) => {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const buildBenchSeries = (pointCount, seed = BENCH_INITIAL_SEED) => {
  const random = mulberry32(seed);
  const start = Date.UTC(2024, 0, 1);
  const rows = [];
  for (let index = 0; index < pointCount; index += 1) {
    const spike = index === Math.floor(pointCount * 0.62) ? 40 : 0;
    const gap = index % 17 === 0 ? null : Math.sin(index / 8) * 12 + random() * 6 + spike;
    rows.push({
      t: start + index * 3_600_000,
      a: gap ?? 0,
      b: gap,
      c: index % 5 === 0 ? (rows[Math.max(0, index - 1)]?.c ?? 0) : Math.cos(index / 5) * 8,
    });
  }
  return rows;
};

export const benchBarRows = (rows) => {
  const stride = Math.max(1, Math.floor(rows.length / 24));
  return rows.filter((_, index) => index % stride === 0);
};

const round = (value) => Math.round(value * 1e6) / 1e6;

export const benchYDomain = (rows, keys, includeZero = false) => {
  let min = Infinity;
  let max = -Infinity;
  for (const row of rows) {
    for (const key of keys) {
      const value = row[key];
      if (typeof value === "number" && Number.isFinite(value)) {
        min = Math.min(min, value);
        max = Math.max(max, value);
      }
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return [0, 1];
  }
  if (includeZero) {
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  if (min === max) {
    return [round(min - 1), round(max + 1)];
  }
  const pad = (max - min) * 0.05;
  return [round(min - pad), round(max + pad)];
};

export const benchScenarioShape = (kind, pointCount) => {
  const rows = buildBenchSeries(pointCount, BENCH_INITIAL_SEED);
  if (kind === "bar") {
    const drawn = benchBarRows(rows);
    return {
      kind,
      rawPoints: pointCount,
      drawnPoints: drawn.length,
      seriesCount: 1,
      seriesLabels: ["A"],
      yKeys: ["a"],
      yDomain: benchYDomain(drawn, ["a"], true),
      visibleMarks: drawn.length,
    };
  }
  if (kind === "scatter") {
    return {
      kind,
      rawPoints: pointCount,
      drawnPoints: pointCount,
      seriesCount: 1,
      seriesLabels: ["A"],
      yKeys: ["a"],
      yDomain: benchYDomain(rows, ["a"], false),
      visibleMarks: pointCount,
    };
  }
  const labels = ["A", "C"];
  return {
    kind,
    rawPoints: pointCount,
    drawnPoints: pointCount,
    seriesCount: 2,
    seriesLabels: labels,
    yKeys: ["a", "c"],
    yDomain: benchYDomain(rows, ["a", "c"], false),
    visibleMarks: 2,
  };
};
