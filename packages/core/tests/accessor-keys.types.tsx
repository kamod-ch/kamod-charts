import type { JSX } from "preact";
import { LineChart, type NumericDataAccessor } from "../src";

type Row = {
  week: string;
  revenue: number;
  score: number | null;
  visits?: number;
};

const rows: readonly Row[] = [{ week: "2024-W1", revenue: 10, score: null, visits: 2 }];

export const domainAndNumeric: JSX.Element = (
  <LineChart data={rows} xKey="week" xScale="point" series={[{ key: "revenue" }]} />
);

export const nullableAndOptional: JSX.Element = (
  <LineChart data={rows} xKey="week" series={[{ key: "score" }, { key: "visits" }]} />
);

export const convertedWeek: JSX.Element = (
  <LineChart data={rows} xKey="week" series={[{ key: (row) => Number(row.week.slice(6)) }]} />
);

const tuple = [{ week: "2024-W1" as const, revenue: 10 }] as const;
export const tupleWeek: "2024-W1" = tuple[0].week;
export const tupleChart: JSX.Element = (
  <LineChart data={tuple} xKey="week" series={[{ key: "revenue" }]} />
);

export const numericProperty: JSX.Element = (
  <LineChart data={[{ 0: 4, label: "a" }]} xKey="label" xScale="point" series={[{ key: 0 }]} />
);

type EventRow =
  | { kind: "view"; week: string; count: number }
  | { kind: "click"; week: string; count: number };

export const sharedNumericMember: JSX.Element = (
  <LineChart data={[] as EventRow[]} xKey="week" series={[{ key: "count" }]} />
);

type SplitRow =
  | { kind: "view"; week: string; count: number }
  | { kind: "note"; week: string; text: string };

type MixedRow = { id: string; value: number | string };

export const mixedConversion: JSX.Element = (
  <LineChart
    data={[] as MixedRow[]}
    xKey="id"
    series={[{ key: (row) => (typeof row.value === "number" ? row.value : null) }]}
  />
);

function plot<T>(data: readonly T[], key: NumericDataAccessor<NoInfer<T>>): JSX.Element {
  return <LineChart data={data} series={[{ key }]} />;
}

export const wrapped = plot(rows, "revenue");

// @ts-expect-error week is a string field and cannot be a numeric series key
export const weekAsValue: JSX.Element = <LineChart data={rows} series={[{ key: "week" }]} />;

export const kindAsValue: JSX.Element = (
  <LineChart
    data={[] as EventRow[]}
    // @ts-expect-error a string discriminant is not a numeric series key
    series={[{ key: "kind" }]}
  />
);

export const splitCount: JSX.Element = (
  <LineChart
    data={[] as SplitRow[]}
    // @ts-expect-error count is not a numeric field on every union member
    series={[{ key: "count" }]}
  />
);

export const mixedAsValue: JSX.Element = (
  <LineChart
    data={[] as MixedRow[]}
    // @ts-expect-error a number | string field is not a numeric series key
    series={[{ key: "value" }]}
  />
);

// @ts-expect-error the wrapper must not accept a string field as a numeric key
export const wrappedWeek = plot(rows, "week");
