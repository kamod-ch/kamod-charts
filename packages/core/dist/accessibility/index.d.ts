import * as preact from 'preact';
import { DataAccessor } from '../charts/radial-bar-chart.js';

interface ChartDescriptionInput {
    title?: string;
    description?: string;
    dataCount?: number;
    seriesCount?: number;
}
declare const buildChartDescription: ({ title, description, dataCount, seriesCount, }: ChartDescriptionInput) => string;

interface DataTableColumn<TDatum> {
    id: string;
    header: string;
    accessor: DataAccessor<TDatum, string | number | Date | null | undefined>;
    /** Localized cell text. The raw accessor value stays on `data-kamod-chart-raw`. */
    format?: (value: string | number | Date | null | undefined) => string;
}
interface DataTableProps<TDatum> {
    data: readonly TDatum[];
    columns: readonly DataTableColumn<TDatum>[];
    caption?: string;
    visuallyHidden?: boolean;
    /** Marks the row that keyboard and pointer selection share. */
    activeIndex?: number | null;
}
declare const DataTable: <TDatum>({ data, columns, caption, visuallyHidden, activeIndex, }: DataTableProps<TDatum>) => preact.JSX.Element;

export { DataTable, buildChartDescription };
export type { ChartDescriptionInput, DataTableColumn, DataTableProps };
