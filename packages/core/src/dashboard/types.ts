import type { DashboardFilterDefinition } from "./filters";
import type { ChartSpec, ChartSpecIssue, ChartSpecScale } from "../spec/types";

export interface DashboardLayout {
  /** Maximum number of responsive columns. */
  columns?: number;
  minColumnWidth?: number;
  gap?: number;
}
export interface DashboardChartGroup {
  id: string;
  xScale: ChartSpecScale;
  /** Shared gestures for continuous groups only. Default false. */
  zoom?: boolean;
  maxDistance?: number;
}
export interface DashboardPanel {
  id: string;
  chart: ChartSpec & { dataset: string; title: string };
  group?: string;
  /** Overrides the group's sample matching tolerance for this panel. */
  maxDistance?: number;
}
export interface DashboardSpec {
  version: 1;
  title: string;
  description?: string;
  layout?: DashboardLayout;
  groups?: readonly DashboardChartGroup[];
  panels: readonly DashboardPanel[];
  filters?: readonly DashboardFilterDefinition[];
}
export type DashboardSpecResult =
  | { ok: true; spec: DashboardSpec }
  | { ok: false; issues: readonly ChartSpecIssue[] };
export type DashboardDatasets = Readonly<Record<string, readonly object[]>>;
export interface DashboardLimits {
  maxRowsPerPanel?: number;
  maxTotalRows?: number;
  maxChartValues?: number;
  maxWorkUnits?: number;
}
