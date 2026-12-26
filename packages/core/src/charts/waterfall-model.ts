export type WaterfallKind = "start" | "delta" | "subtotal" | "end";

export interface WaterfallInput {
  id: string;
  label: string;
  kind: WaterfallKind;
  /** Opening amount for `start`, change for `delta`. Ignored for sums. */
  value?: number | null;
}

export interface WaterfallStep {
  id: string;
  label: string;
  kind: WaterfallKind;
  from: number;
  to: number;
  delta: number | null;
  running: number | null;
  invalid: boolean;
  gap: boolean;
  zeroChange: boolean;
  reason?: string;
}

/**
 * Sums display the current running total and do not add it again.
 * A delta before any start is invalid. A null delta is a gap and does not change the total.
 */
export const buildWaterfall = (input: readonly WaterfallInput[]): WaterfallStep[] => {
  let running: number | null = null;
  return input.map((step) => {
    if (step.kind === "start") {
      if (typeof step.value !== "number" || !Number.isFinite(step.value)) {
        return {
          ...step,
          from: 0,
          to: 0,
          delta: null,
          running,
          invalid: true,
          gap: false,
          zeroChange: false,
          reason: "start requires a finite value",
        };
      }
      running = step.value;
      return {
        ...step,
        from: 0,
        to: step.value,
        delta: step.value,
        running,
        invalid: false,
        gap: false,
        zeroChange: step.value === 0,
      };
    }

    if (step.kind === "delta") {
      if (running == null) {
        return {
          ...step,
          from: 0,
          to: 0,
          delta: null,
          running,
          invalid: true,
          gap: false,
          zeroChange: false,
          reason: "delta before start",
        };
      }
      if (step.value == null) {
        return {
          ...step,
          from: running,
          to: running,
          delta: null,
          running,
          invalid: false,
          gap: true,
          zeroChange: false,
          reason: "gap",
        };
      }
      if (!Number.isFinite(step.value)) {
        return {
          ...step,
          from: running,
          to: running,
          delta: null,
          running,
          invalid: true,
          gap: false,
          zeroChange: false,
          reason: "delta is not finite",
        };
      }
      const next = running + step.value;
      const zeroChange = step.value === 0;
      const from = running;
      running = next;
      return {
        ...step,
        from,
        to: next,
        delta: step.value,
        running,
        invalid: false,
        gap: false,
        zeroChange,
      };
    }

    if (running == null) {
      return {
        ...step,
        from: 0,
        to: 0,
        delta: null,
        running,
        invalid: true,
        gap: false,
        zeroChange: false,
        reason: `${step.kind} before start`,
      };
    }
    return {
      ...step,
      from: 0,
      to: running,
      delta: null,
      running,
      invalid: false,
      gap: false,
      zeroChange: false,
    };
  });
};
