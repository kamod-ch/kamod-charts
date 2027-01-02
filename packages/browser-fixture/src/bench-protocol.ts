export const BENCH_PROTOCOL_VERSION = 2;

export type BenchPhase = "boot" | "initial-ready" | "update" | "hover" | "keyboard" | "resize";

export interface BenchRunRecord {
  runId: string;
  phase?: BenchPhase;
  updateStartAt: number | null;
  updateCompleteAt: number | null;
  signatureBefore?: string;
  signatureAfter?: string | null;
  error?: string;
}

export interface BenchScenarioMeta {
  kind: string;
  rawPoints: number;
  drawnPoints: number;
  visiblePoints: number;
  visibleMarks: number;
  seriesCount: number;
  seriesLabels: string[];
  yDomain: [number, number];
  plotWidth: number;
  plotHeight: number;
  tooltip: true;
  downsampling: "none" | "shared-bar-stride";
  animation: "off";
}

export interface BenchSnapshot {
  protocolVersion: number;
  library: "kamod";
  navigationStart: number;
  mountStartAt: number | null;
  initialReadyAt: number | null;
  meta: BenchScenarioMeta;
  runs: Record<string, BenchRunRecord>;
  pendingRunId: string | null;
}

export const createEmptySnapshot = (meta: BenchScenarioMeta): BenchSnapshot => ({
  protocolVersion: BENCH_PROTOCOL_VERSION,
  library: "kamod",
  navigationStart: performance.now(),
  mountStartAt: null,
  initialReadyAt: null,
  meta,
  runs: {},
  pendingRunId: null,
});

export const nextRunId = (counter: number) => `run-${counter}`;
