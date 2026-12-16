import { describe, expect, it } from "vitest";
import { buildCartesianXIndex, findNearestIndexOnXIndex } from "../src/charts/cartesian-x-index";

describe("cartesian x index", () => {
  const data = [
    { x: 0, y: 1 },
    { x: 10, y: 2 },
    { x: 1000, y: 3 },
  ];

  it("selects the nearest datum by projected x", () => {
    const index = buildCartesianXIndex({
      data,
      xKey: "x",
      xScale: "linear",
      yDomain: [0, 4],
      plotWidth: 400,
      seriesKey: "y",
    });
    expect(index).not.toBeNull();
    expect(findNearestIndexOnXIndex(index!, 95)).toBe(1);
    expect(findNearestIndexOnXIndex(index!, 380)).toBe(2);
  });

  it("breaks ties by stable datum index order", () => {
    const dupes = [
      { x: 5, y: 1 },
      { x: 5, y: 2 },
    ];
    const index = buildCartesianXIndex({
      data: dupes,
      xKey: "x",
      xScale: "linear",
      yDomain: [0, 3],
      plotWidth: 200,
      seriesKey: "y",
    });
    expect(findNearestIndexOnXIndex(index!, 100)).toBe(0);
  });

  it("keeps the right edge on the last point when the plot is narrower than the old index", () => {
    const points = [
      { x: 0, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 3 },
    ];
    const legacy = buildCartesianXIndex({
      data: points,
      xKey: "x",
      xScale: "linear",
      yDomain: [0, 4],
      plotWidth: 576,
      seriesKey: "y",
    });
    const unit = buildCartesianXIndex({
      data: points,
      xKey: "x",
      xScale: "linear",
      yDomain: [0, 4],
      plotWidth: 1,
      seriesKey: "y",
      coordinates: "unit",
    });
    expect(findNearestIndexOnXIndex(legacy!, 256)).toBe(1);
    expect(findNearestIndexOnXIndex(unit!, 1)).toBe(2);
    expect(findNearestIndexOnXIndex(unit!, 0)).toBe(0);
    expect(findNearestIndexOnXIndex(unit!, 0.5)).toBe(1);
  });
});
