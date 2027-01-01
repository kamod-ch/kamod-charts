import type { ComponentChildren } from "preact";
import { chartFormatIsActive } from "../formatting/chart-format";
import { ChartFormatProvider } from "../formatting/chart-format-context";
import type { ChartFormatOptions } from "./types";

export const CartesianChartFrame = ({
  format,
  children,
}: {
  format?: ChartFormatOptions;
  children: ComponentChildren;
}) => {
  if (!chartFormatIsActive(format) || !format) {
    return <>{children}</>;
  }
  return <ChartFormatProvider value={format}>{children}</ChartFormatProvider>;
};
