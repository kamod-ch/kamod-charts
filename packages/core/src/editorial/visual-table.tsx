import { useMemo, useState } from "preact/hooks";

export interface VisualTableRow {
  key: string;
  name: string;
  value: number | null;
  changePp?: number | null;
  series?: readonly (number | null)[];
  missingLabel?: string;
}

export type VisualTableSort = "desc" | "asc" | "name";

export interface VisualTableProps {
  rows: readonly VisualTableRow[];
  caption?: string;
  sort?: VisualTableSort;
  defaultSort?: VisualTableSort;
  onSortChange?: (sort: VisualTableSort) => void;
  search?: string;
  compact?: boolean;
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
  valueHeader?: string;
  changeHeader?: string;
  formatValue?: (value: number) => string;
}

const compareRows = (
  left: VisualTableRow,
  right: VisualTableRow,
  sort: VisualTableSort,
  originalIndex: Map<string, number>,
): number => {
  if (sort === "name") {
    return left.name.localeCompare(right.name) || left.key.localeCompare(right.key);
  }
  const leftMissing = left.value == null;
  const rightMissing = right.value == null;
  if (leftMissing !== rightMissing) {
    return leftMissing ? 1 : -1;
  }
  if (!leftMissing && !rightMissing && left.value !== right.value) {
    return sort === "asc"
      ? (left.value ?? 0) - (right.value ?? 0)
      : (right.value ?? 0) - (left.value ?? 0);
  }
  return (originalIndex.get(left.key) ?? 0) - (originalIndex.get(right.key) ?? 0);
};

export const sortVisualTableRows = (
  rows: readonly VisualTableRow[],
  sort: VisualTableSort,
): VisualTableRow[] => {
  const originalIndex = new Map(rows.map((row, index) => [row.key, index]));
  return [...rows].sort((left, right) => compareRows(left, right, sort, originalIndex));
};

const sparkline = (series: readonly (number | null)[] | undefined) => {
  if (!series || series.length === 0) {
    return null;
  }
  const values = series.filter((value): value is number => value != null);
  if (values.length === 0) {
    return null;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = series
    .map((value, index) => {
      if (value == null) {
        return null;
      }
      const x = series.length === 1 ? 20 : (index / (series.length - 1)) * 40;
      const y = 14 - ((value - min) / span) * 12;
      return `${x},${y}`;
    })
    .filter((point): point is string => point != null)
    .join(" ");
  return (
    <svg width={40} height={16} aria-hidden="true" focusable="false">
      <polyline points={points} fill="none" stroke="currentColor" stroke-width={1.25} />
    </svg>
  );
};

export const VisualTable = ({
  rows,
  caption = "Ranking",
  sort: controlledSort,
  defaultSort = "desc",
  onSortChange,
  search = "",
  compact = false,
  selectedKey = null,
  onSelect,
  valueHeader = "Value",
  changeHeader = "Change (pp)",
  formatValue = String,
}: VisualTableProps) => {
  const [uncontrolledSort, setUncontrolledSort] = useState<VisualTableSort>(defaultSort);
  const [query, setQuery] = useState(search);
  const sort = controlledSort ?? uncontrolledSort;
  const ordered = useMemo(() => sortVisualTableRows(rows, sort), [rows, sort]);
  const ranks = useMemo(() => {
    const map = new Map<string, number>();
    let rank = 0;
    for (const row of sortVisualTableRows(rows, "desc")) {
      if (row.value == null) {
        continue;
      }
      rank += 1;
      map.set(row.key, rank);
    }
    return map;
  }, [rows]);
  const numeric = rows.map((row) => row.value).filter((value): value is number => value != null);
  const min = Math.min(0, ...numeric);
  const max = Math.max(0, ...numeric);
  const span = max - min || 1;
  const zero = ((0 - min) / span) * 100;
  const showChange = !compact && rows.some((row) => row.changePp != null);
  const showSeries = !compact && rows.some((row) => row.series && row.series.length > 0);
  const needle = query.trim().toLowerCase();

  const setSort = (next: VisualTableSort) => {
    if (controlledSort == null) {
      setUncontrolledSort(next);
    }
    onSortChange?.(next);
  };

  return (
    <div
      data-kamod-visual-table=""
      data-compact={compact ? "true" : undefined}
      style={{ maxWidth: "100%", overflowX: "auto" }}
    >
      <label>
        Search
        <input
          type="search"
          value={query}
          onInput={(event) => setQuery((event.currentTarget as HTMLInputElement).value)}
        />
      </label>
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Rank</th>
            <th scope="col" aria-sort={sort === "name" ? "ascending" : "none"}>
              <button type="button" onClick={() => setSort("name")}>
                Name
              </button>
            </th>
            <th
              scope="col"
              aria-sort={sort === "desc" ? "descending" : sort === "asc" ? "ascending" : "none"}
            >
              <button type="button" onClick={() => setSort(sort === "desc" ? "asc" : "desc")}>
                {valueHeader}
              </button>
            </th>
            {showChange ? <th scope="col">{changeHeader}</th> : null}
            {showSeries ? <th scope="col">Trend</th> : null}
          </tr>
        </thead>
        <tbody>
          {ordered.map((row, order) => {
            const hidden = needle !== "" && !row.name.toLowerCase().includes(needle);
            const rank = ranks.get(row.key);
            const value = row.value;
            const width = value == null ? 0 : (Math.abs(value) / span) * 100;
            const left = value == null || value >= 0 ? zero : ((value - min) / span) * 100;
            return (
              <tr
                key={row.key}
                hidden={hidden}
                data-visual-table-key={row.key}
                data-visual-table-order={order}
                data-selected={selectedKey === row.key ? "true" : undefined}
              >
                <td>{rank ?? "—"}</td>
                <td>
                  {onSelect ? (
                    <button type="button" onClick={() => onSelect(row.key)}>
                      {row.name}
                    </button>
                  ) : (
                    row.name
                  )}
                </td>
                <td>
                  <span>
                    {value == null ? (row.missingLabel ?? "keine Meldung") : formatValue(value)}
                  </span>
                  {value != null ? (
                    <span
                      aria-hidden="true"
                      data-visual-table-bar=""
                      style={{
                        display: "inline-block",
                        marginLeft: "0.5rem",
                        width: "6rem",
                        height: "0.55rem",
                        background: "var(--muted, #e2e8f0)",
                        position: "relative",
                      }}
                    >
                      <span
                        data-visual-table-zero=""
                        style={{
                          position: "absolute",
                          left: `${zero}%`,
                          top: 0,
                          bottom: 0,
                          width: "1px",
                          background: "currentColor",
                        }}
                      />
                      <span
                        style={{
                          position: "absolute",
                          left: `${left}%`,
                          width: `${width}%`,
                          top: 0,
                          bottom: 0,
                          background: "var(--chart-1, #2563eb)",
                        }}
                      />
                    </span>
                  ) : null}
                </td>
                {showChange ? <td>{row.changePp == null ? "" : String(row.changePp)}</td> : null}
                {showSeries ? <td>{sparkline(row.series)}</td> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
      <button
        type="button"
        onClick={() => {
          setQuery("");
          setSort(defaultSort);
        }}
      >
        Reset
      </button>
    </div>
  );
};
