import type { DataAccessor } from "../core";
import { normalizeAccessor } from "../core";

export interface DataTableColumn<TDatum> {
  id: string;
  header: string;
  accessor: DataAccessor<TDatum, string | number | Date | null | undefined>;
  /** Localized cell text. The raw accessor value stays on `data-kamod-chart-raw`. */
  format?: (value: string | number | Date | null | undefined) => string;
}

export interface DataTableProps<TDatum> {
  data: readonly TDatum[];
  columns: readonly DataTableColumn<TDatum>[];
  caption?: string;
  visuallyHidden?: boolean;
  /** Marks the row that keyboard and pointer selection share. */
  activeIndex?: number | null;
}

const formatCell = (value: string | number | Date | null | undefined): string => {
  if (value == null) {
    return "";
  }

  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? value.toISOString() : "";
  }

  return String(value);
};

export const DataTable = <TDatum,>({
  data,
  columns,
  caption,
  visuallyHidden = false,
  activeIndex = null,
}: DataTableProps<TDatum>) => {
  const tableStyle = visuallyHidden
    ? {
        position: "absolute",
        width: "1px",
        height: "1px",
        padding: 0,
        margin: "-1px",
        overflow: "hidden",
        clip: "rect(0, 0, 0, 0)",
        clipPath: "inset(50%)",
        whiteSpace: "nowrap",
        border: 0,
      }
    : undefined;

  const table = (
    <table data-kamod-chart-data-table="" style={tableStyle}>
      {caption ? <caption>{caption}</caption> : null}
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.id} scope="col">
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((datum, rowIndex) => (
          <tr
            key={rowIndex}
            data-kamod-chart-table-row=""
            data-kamod-chart-active={activeIndex === rowIndex ? "true" : undefined}
          >
            {columns.map((column) => {
              const read = normalizeAccessor(column.accessor);
              const raw = read(datum, rowIndex);
              const display = column.format ? column.format(raw) : formatCell(raw);
              return (
                <td
                  key={column.id}
                  data-kamod-chart-raw={
                    column.format && typeof raw === "number" && Number.isFinite(raw)
                      ? String(raw)
                      : undefined
                  }
                >
                  {display}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  if (!visuallyHidden) {
    return table;
  }

  return (
    <div data-kamod-chart-data-table-clip="" style={tableStyle}>
      {table}
    </div>
  );
};
