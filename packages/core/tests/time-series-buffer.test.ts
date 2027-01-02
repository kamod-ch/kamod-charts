import { describe, expect, it } from "vitest";
import { TimeSeriesBuffer } from "../src/streaming/time-series-buffer";

type Row = { t: number; v: number };

const readTime = (row: Row) => row.t;
const readNumber = (value: number) => value;

const referenceWindow = (times: readonly number[], windowMs: number, end: number): number[] => {
  const start = end - Math.max(1, windowMs);
  return times.filter((time) => time >= start && time <= end);
};

describe("TimeSeriesBuffer", () => {
  it("drops the oldest sample when appendOne exceeds capacity", () => {
    const buffer = new TimeSeriesBuffer<number>({ capacity: 2, readTime: readNumber });
    expect(buffer.appendOne(100)).toBe("accepted");
    expect(buffer.appendOne(200)).toBe("accepted");
    expect(buffer.appendOne(300)).toBe("accepted");
    expect(buffer.toArray()).toEqual([200, 300]);
    expect(buffer.size).toBe(2);
    expect(buffer.oldestTime).toBe(200);
    expect(buffer.newestTime).toBe(300);
  });

  it("keeps an inclusive trailing window instead of the buffer tail", () => {
    const buffer = new TimeSeriesBuffer<number>({ capacity: 5, readTime: readNumber });
    buffer.append([100, 200, 300, 400]);
    const view = buffer.viewTrailing(100, 200);
    expect(view.items).toEqual([100, 200]);
    expect([...view.items]).toEqual(referenceWindow([100, 200, 300, 400], 100, 200));
  });

  it("enforces capacity", () => {
    const buffer = new TimeSeriesBuffer<Row>({ capacity: 3, readTime });
    buffer.append([
      { t: 1, v: 1 },
      { t: 2, v: 2 },
      { t: 3, v: 3 },
      { t: 4, v: 4 },
    ]);
    expect(buffer.size).toBe(3);
    expect(buffer.oldestTime).toBe(2);
    expect(buffer.newestTime).toBe(4);
  });

  it("rejects duplicate timestamps by default", () => {
    const buffer = new TimeSeriesBuffer<Row>({ capacity: 10, readTime });
    const stats = buffer.append([
      { t: 5, v: 1 },
      { t: 5, v: 2 },
    ]);
    expect(stats.accepted).toBe(1);
    expect(stats.rejected).toBe(1);
    expect(buffer.size).toBe(1);
  });

  it("replaces duplicates when configured", () => {
    const buffer = new TimeSeriesBuffer<Row>({
      capacity: 10,
      readTime,
      duplicatePolicy: "replace",
    });
    const stats = buffer.append([
      { t: 5, v: 1 },
      { t: 5, v: 9 },
    ]);
    expect(stats.replaced).toBe(1);
    expect(buffer.toArray()[0]?.v).toBe(9);
  });

  it("drops out-of-order points unless reorder window applies", () => {
    const reject = new TimeSeriesBuffer<Row>({ capacity: 10, readTime });
    reject.append([
      { t: 10, v: 1 },
      { t: 8, v: 2 },
    ]);
    expect(reject.size).toBe(1);

    const windowed = new TimeSeriesBuffer<Row>({
      capacity: 10,
      readTime,
      outOfOrderPolicy: "reorder-window",
      reorderWindowMs: 5,
    });
    windowed.append([
      { t: 10, v: 1 },
      { t: 8, v: 2 },
      { t: 2, v: 3 },
    ]);
    expect(windowed.size).toBe(2);
    expect(windowed.toArray().map((row) => row.t)).toEqual([8, 10]);
  });

  it("trims by retention time", () => {
    const buffer = new TimeSeriesBuffer<Row>({
      capacity: 100,
      readTime,
      retentionMs: 10,
    });
    buffer.append([
      { t: 0, v: 1 },
      { t: 5, v: 2 },
      { t: 20, v: 3 },
    ]);
    expect(buffer.oldestTime).toBe(20);
    expect(buffer.size).toBe(1);
  });

  it("builds trailing views with clippedStart", () => {
    const buffer = new TimeSeriesBuffer<Row>({ capacity: 10, readTime });
    buffer.append([
      { t: 0, v: 1 },
      { t: 50, v: 2 },
      { t: 100, v: 3 },
    ]);
    const view = buffer.viewTrailing(55, 100);
    expect(view.items.map((row) => row.t)).toEqual([50, 100]);
    expect(view.clippedStart).toBe(true);
    expect(view.domain[0].getTime()).toBe(45);
    expect(view.domain[1].getTime()).toBe(100);
  });

  it("keeps every allowed duplicate on both window edges", () => {
    const buffer = new TimeSeriesBuffer<number>({
      capacity: 10,
      readTime: readNumber,
      duplicatePolicy: "allow",
    });
    buffer.append([100, 100, 200, 200, 300]);
    const view = buffer.viewTrailing(100, 200);
    expect(view.items).toEqual([100, 100, 200, 200]);
    expect([...view.items]).toEqual(referenceWindow(buffer.toArray(), 100, 200));
  });

  it("reports clippedStart only when history before the window is missing", () => {
    const buffer = new TimeSeriesBuffer<number>({ capacity: 2, readTime: readNumber });
    buffer.appendOne(100);
    buffer.appendOne(200);
    buffer.appendOne(300);
    const insideEviction = buffer.viewTrailing(250, 300);
    expect(insideEviction.items).toEqual([200, 300]);
    expect(insideEviction.clippedStart).toBe(false);
    const afterEviction = buffer.viewTrailing(100, 300);
    expect(afterEviction.items).toEqual([200, 300]);
    expect(afterEviction.clippedStart).toBe(true);
  });

  it("returns an empty window when the end is outside the stored range", () => {
    const buffer = new TimeSeriesBuffer<number>({ capacity: 10, readTime: readNumber });
    buffer.append([100, 200, 300]);
    const before = buffer.viewTrailing(10, 50);
    expect(before.items).toEqual([]);
    expect(before.clippedStart).toBe(false);
    expect(before.domain[1].getTime()).toBe(50);

    const after = buffer.viewTrailing(50, 1_000);
    expect(after.items).toEqual([]);
    expect(after.clippedStart).toBe(true);
    expect([...after.items]).toEqual(referenceWindow([100, 200, 300], 50, 1_000));
  });

  it("rejects non-finite timestamps and leaves the input array unchanged", () => {
    const buffer = new TimeSeriesBuffer<number>({ capacity: 5, readTime: readNumber });
    const batch = [100, Number.NaN, Number.POSITIVE_INFINITY, 50, 200];
    const stats = buffer.append(batch);
    expect(batch).toEqual([100, Number.NaN, Number.POSITIVE_INFINITY, 50, 200]);
    expect(stats).toEqual({ accepted: 2, rejected: 3, dropped: 0, replaced: 0 });
    expect(buffer.toArray()).toEqual([100, 200]);
    expect(buffer.size).toBe(2);
    expect(buffer.oldestTime).toBe(100);
    expect(buffer.newestTime).toBe(200);
  });

  it("clears eviction history with the buffer", () => {
    const buffer = new TimeSeriesBuffer<number>({ capacity: 1, readTime: readNumber });
    buffer.append([10, 20]);
    expect(buffer.viewTrailing(5, 20).clippedStart).toBe(true);
    buffer.clear();
    expect(buffer.size).toBe(0);
    expect(buffer.oldestTime).toBeNull();
    expect(buffer.newestTime).toBeNull();
    expect(buffer.viewTrailing(5, 20).clippedStart).toBe(false);
    expect(buffer.toArray()).toEqual([]);
  });

  it("applies retention after a single append and matches the filter reference", () => {
    const buffer = new TimeSeriesBuffer<number>({
      capacity: 10,
      readTime: readNumber,
      retentionMs: 10,
    });
    buffer.appendOne(0);
    buffer.appendOne(5);
    buffer.appendOne(20);
    expect(buffer.toArray()).toEqual([20]);
    expect(buffer.size).toBe(1);
    expect(buffer.oldestTime).toBe(20);
    expect(buffer.newestTime).toBe(20);
    const view = buffer.viewTrailing(5, 20);
    expect(view.items).toEqual([20]);
    expect([...view.items]).toEqual(referenceWindow([20], 5, 20));
    expect(view.clippedStart).toBe(true);
  });
});
