import { createContext } from "preact";
import type { ComponentChildren } from "preact";
import { useContext, useMemo } from "preact/hooks";
import type { ChartFormatOptions } from "../charts/types";
import {
  createChartDateFormatter,
  createChartNumberFormatter,
  mergeChartFormatOptions,
} from "./chart-format";

export type ChartFormatContextValue = ChartFormatOptions;

const ChartFormatContext = createContext<ChartFormatContextValue | null>(null);

export const ChartFormatProvider = ({
  value,
  children,
}: {
  value: ChartFormatContextValue;
  children: ComponentChildren;
}) => <ChartFormatContext.Provider value={value}>{children}</ChartFormatContext.Provider>;

export const useChartFormat = (override?: ChartFormatOptions): ChartFormatContextValue => {
  const inherited = useContext(ChartFormatContext);
  return useMemo(
    () => mergeChartFormatOptions(inherited, override),
    [inherited, override?.locale, override?.number, override?.timeZone, override?.x, override?.y],
  );
};

export { createChartDateFormatter, createChartNumberFormatter };
