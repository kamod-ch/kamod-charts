# Numeric and domain keys

Chart props distinguish a domain field from a numeric field. `xKey`, pie `labelKey`, and reference keys accept a property whose value is `string`, `number`, `Date`, or null. `series.key`, pie `valueKey`, and scatter `sizeKey` accept a property whose value is `number`, `number | null`, or an optional number. A function accessor is still valid and is the conversion path for any other field.

`DataAccessor` stays the wide low-level type. Primitive series props such as `LineSeries` `dataKey` still accept any property name. Pass a numeric chart key into that prop; do not pass a wide `DataAccessor` back into `series.key`.

An empty `data` array does not carry a row type. Annotate it, for example `data={[] as Row[]}`, so the keys are checked against `Row`.

A generic wrapper should constrain the row or place `NoInfer` on the accessor, so a bad key is rejected instead of widening the row:

```ts
function plot<T>(data: readonly T[], key: NumericDataAccessor<NoInfer<T>>) {
  return <LineChart data={data} series={[{ key }]} />;
}
```

## Before

A string field was a valid numeric series key because every property name was accepted:

```tsx
<LineChart data={rows} xKey="week" series={[{ key: "week" }]} />
```

## After

`week: string` remains an `xKey`. The numeric series uses `revenue`, or a function that converts the string:

```tsx
<LineChart
  data={rows}
  xKey="week"
  series={[{ key: "revenue" }, { key: (row) => Number(row.week.slice(6)) }]}
/>
```

`series={[{ key: "week" }]}` is a type error. `score: number | null` and `visits?: number` remain valid series keys. A `number | string` field and a discriminant that is not numeric on every union member need a function.
