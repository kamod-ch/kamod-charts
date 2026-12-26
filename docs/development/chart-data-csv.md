# Chart data CSV export

`serializeChartDataCsv` and `downloadChartDataCsv` live in `@kamod-ch/charts/export`. They serialize **source rows** passed to charts, not SVG markup or downsampled geometry.

## Scope

| `scope`   | Behavior                                                          |
| --------- | ----------------------------------------------------------------- |
| `all`     | Every row that also falls inside `xWindow`, when a window is set. |
| `visible` | Those rows where `visibleRowFilter(row, sourceIndex)` is true.    |
| `series`  | The same rows, limited to `selectedSeriesKeys`.                   |

`xWindow.min` and `xWindow.max` are inclusive. A row at 300 is omitted from `[100, 200]`. `order: "x-ascending"` sorts a copy and leaves the input array unchanged. `hiddenSeriesKeys` drops columns after selection. Date cells stay UTC ISO-8601. `timeZone` is written into the optional `#` manifest so the zone of the window is explicit. `null` stays an empty cell. Finite negative numbers stay numeric (`-12`), while formula-like text such as `=HYPERLINK(1)` is prefixed. Downsampling changes only the drawn geometry, never these rows.

```ts
serializeChartDataCsv({
  data: rows,
  scope: "series",
  includeManifest: true,
  timeZone: "Europe/Zurich",
  order: "x-ascending",
  xWindow: { min: 100, max: 200, readX: (row) => row.x },
  selectedSeriesKeys: ["x", "cpu"],
  hiddenSeriesKeys: ["debug"],
  columns,
});
```

## Columns

Define stable headers, optional units, and per-row accessors:

```ts
import { serializeChartDataCsv, downloadChartDataCsv } from "@kamod-ch/charts/export";

const csv = serializeChartDataCsv({
  data: rows,
  scope: "all",
  columns: [
    { key: "t", header: "time", unit: "iso", value: (row) => row.t },
    { key: "cpu", header: "cpu", unit: "%", value: (row) => row.cpuPercent },
  ],
});

downloadChartDataCsv(csv, "metrics.csv");
```

- `null` / `undefined` / non-finite numbers → empty cells (never coerced to `0`).
- `Date` values default to ISO-8601 strings.
- RFC4180 quoting for commas, quotes, and newlines.

## Spreadsheet formula injection

Untrusted string cells that start with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed with `'` by default (`neutralizeFormulaInjection: true`). The prefix is intentional and documented so security reviewers know the transformation is applied.

Disable only for trusted, fully controlled data:

```ts
serializeChartDataCsv({ /* ... */, neutralizeFormulaInjection: false });
```

Use `neutralizeCsvFormulaCell` directly when building custom export pipelines.
