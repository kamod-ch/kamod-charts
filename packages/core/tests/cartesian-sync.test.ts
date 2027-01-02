import { describe, expect, it } from "vitest";
import { findNearestDatumIndexByX } from "../src/charts/cartesian-sync";

describe("findNearestDatumIndexByX", () => {
  const data = [
    { t: new Date("2024-01-01T00:00:00Z"), v: 1 },
    { t: new Date("2024-01-01T01:00:00Z"), v: 2 },
    { t: new Date("2024-01-01T03:00:00Z"), v: 3 },
  ];

  it("picks nearest timestamp within maxDeltaMs", () => {
    const index = findNearestDatumIndexByX(data, "t", new Date("2024-01-01T01:10:00Z"), {
      xScale: "time",
      maxDeltaMs: 60 * 60 * 1000,
    });
    expect(index).toBe(1);
  });

  it("returns null when outside maxDeltaMs", () => {
    const index = findNearestDatumIndexByX(data, "t", new Date("2024-01-01T02:00:00Z"), {
      xScale: "time",
      maxDeltaMs: 15 * 60 * 1000,
    });
    expect(index).toBeNull();
  });

  it("does not parse year labels as dates on point or band scales", () => {
    const years = [{ label: "2025" }, { label: "2027" }];
    expect(findNearestDatumIndexByX(years, "label", "2026", { xScale: "point" })).toBeNull();
    expect(findNearestDatumIndexByX(years, "label", "2026", { xScale: "band" })).toBeNull();
    expect(findNearestDatumIndexByX(years, "label", "2025", { xScale: "point" })).toBe(0);
  });

  it("matches numeric categories exactly and keeps the first duplicate", () => {
    const rows = [{ x: 2025 }, { x: 2025 }, { x: 2027 }];
    expect(findNearestDatumIndexByX(rows, "x", 2026, { xScale: "point" })).toBeNull();
    expect(findNearestDatumIndexByX(rows, "x", 2025, { xScale: "band" })).toBe(0);
    expect(findNearestDatumIndexByX(rows, "x", "2025", { xScale: "point" })).toBe(0);
  });

  it("uses numeric distance for linear scales and ignores invalid rows", () => {
    const rows = [{ x: Number.NaN }, { x: 0 }, { x: 10 }, { x: 10 }];
    expect(findNearestDatumIndexByX(rows, "x", 9, { xScale: "linear" })).toBe(2);
    expect(findNearestDatumIndexByX(rows, "x", 10, { xScale: "linear" })).toBe(2);
    expect(findNearestDatumIndexByX(rows, "x", 9, { xScale: "linear", maxDeltaMs: 0 })).toBe(2);
  });

  it("skips invalid timestamps and reports a gap beyond maxDeltaMs", () => {
    const rows = [{ t: Number.NaN }, { t: 0 }, { t: 10_000 }];
    expect(
      findNearestDatumIndexByX(rows, "t", 5_000, { xScale: "time", maxDeltaMs: 1_000 }),
    ).toBeNull();
    expect(
      findNearestDatumIndexByX(rows, "t", new Date(Number.NaN), { xScale: "time" }),
    ).toBeNull();
    expect(findNearestDatumIndexByX(rows, "t", 4_000, { xScale: "time" })).toBe(1);
  });

  it("keeps the omitted-scale fallback that parses date strings", () => {
    const years = [{ label: "2025" }, { label: "2027" }];
    expect(findNearestDatumIndexByX(years, "label", "2026")).toBe(0);
    expect(
      findNearestDatumIndexByX(data, "t", "2024-01-01T01:10:00Z", { maxDeltaMs: 60 * 60 * 1000 }),
    ).toBe(1);
  });
});
