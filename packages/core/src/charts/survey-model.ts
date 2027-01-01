export type SurveyPole = "negative" | "neutral" | "positive" | "unknown";

/** Neutral answers stay whole. The diverging view does not split them across zero. */
export const SURVEY_NEUTRAL_POLICY = "unsplit" as const;

export interface SurveyOptionInput {
  key: string;
  label: string;
  /** Absolute responses. `null` means this option was not reported. */
  count: number | null;
  pole: SurveyPole;
}

export interface SurveyQuestionInput {
  key: string;
  prompt: string;
  /** Documented denominator. Shares are `count / denominator`. */
  denominator: number;
  options: readonly SurveyOptionInput[];
  period?: string;
  client?: string;
  method?: string;
  sampleLabel?: string;
}

export type SurveyShareStatus = "value" | "missing" | "undefined";

export interface SurveyOptionShare {
  readonly key: string;
  readonly label: string;
  readonly pole: SurveyPole;
  /** Unsplit original count. Never halved for a centered neutral band. */
  readonly count: number | null;
  /** Exact share of the documented denominator. `null` when the share is undefined. */
  readonly share: number | null;
  readonly status: SurveyShareStatus;
}

export interface PreparedSurveyQuestion {
  readonly key: string;
  readonly prompt: string;
  readonly denominator: number;
  readonly denominatorStatus: "documented" | "zero" | "invalid";
  readonly options: readonly SurveyOptionShare[];
  readonly reported: number;
  /** `denominator - reported` when the sample is short. Separate from «weiss nicht». */
  readonly missingCount: number | null;
  readonly missingShare: number | null;
  readonly overflow: boolean;
  /** Sum of one-decimal displayed percents. May differ from 100. */
  readonly roundedPercentSum: number | null;
  readonly period?: string;
  readonly client?: string;
  readonly method?: string;
  readonly sampleLabel?: string;
}

export interface SurveyEstimateInput {
  key: string;
  label: string;
  estimate: number | null;
  lower?: number | null;
  upper?: number | null;
  unit?: string;
  sample?: number | null;
  period?: string;
  client?: string;
  method?: string;
  /** Host-supplied level such as `95%`. Never computed here. */
  intervalLevel?: string;
}

export type SurveyEstimateStatus = "interval" | "point" | "invalid" | "missing";

export interface PreparedSurveyEstimate {
  readonly key: string;
  readonly label: string;
  readonly estimate: number | null;
  readonly lower: number | null;
  readonly upper: number | null;
  readonly unit: string | null;
  readonly sample: number | null;
  readonly period: string | null;
  readonly client: string | null;
  readonly method: string | null;
  readonly intervalLevel: string | null;
  readonly status: SurveyEstimateStatus;
  readonly issue: string | null;
}

const finite = (value: number | null | undefined): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const text = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

/** One decimal place. The stored share stays exact. */
export const roundSurveyPercent = (share: number): number => Math.round(share * 1000) / 10;

export const formatSurveyPercent = (share: number | null): string =>
  share == null ? "—" : `${roundSurveyPercent(share)}%`;

/**
 * Change between two percentages already on the 0–100 scale.
 * 23 to 27 is +4 percentage points, not a relative change.
 */
export const percentagePointChange = (
  startPercent: number | null,
  endPercent: number | null,
): number | null => {
  const start = finite(startPercent);
  const end = finite(endPercent);
  if (start == null || end == null) {
    return null;
  }
  return end - start;
};

export const formatPercentagePointChange = (delta: number | null): string => {
  if (delta == null) {
    return "nicht definiert";
  }
  const rounded = Math.round(delta * 10) / 10;
  const sign = rounded > 0 ? "+" : "";
  return `${sign}${rounded} Prozentpunkte`;
};

const denominatorStatus = (denominator: number): PreparedSurveyQuestion["denominatorStatus"] => {
  if (!Number.isFinite(denominator) || denominator < 0) {
    return "invalid";
  }
  return denominator === 0 ? "zero" : "documented";
};

/** Shares use the documented denominator. A zero denominator stays undefined. */
export const prepareSurveyQuestion = (input: SurveyQuestionInput): PreparedSurveyQuestion => {
  const status = denominatorStatus(input.denominator);
  const usable = status === "documented";
  let reported = 0;
  const options = input.options.map((option) => {
    const count = finite(option.count);
    if (count == null || count < 0) {
      return {
        key: option.key,
        label: option.label,
        pole: option.pole,
        count: count != null && count < 0 ? count : null,
        share: null,
        status: "missing" as const,
      };
    }
    reported += count;
    return {
      key: option.key,
      label: option.label,
      pole: option.pole,
      count,
      share: usable ? count / input.denominator : null,
      status: usable ? ("value" as const) : ("undefined" as const),
    };
  });
  const overflow = usable && reported > input.denominator;
  const missingCount = usable && !overflow ? input.denominator - reported : null;
  const missingShare = missingCount == null || !usable ? null : missingCount / input.denominator;
  const roundedParts = options.flatMap((option) =>
    option.share == null ? [] : [roundSurveyPercent(option.share)],
  );
  if (missingShare != null) {
    roundedParts.push(roundSurveyPercent(missingShare));
  }
  return {
    key: input.key,
    prompt: input.prompt,
    denominator: input.denominator,
    denominatorStatus: status,
    options,
    reported,
    missingCount,
    missingShare,
    overflow,
    roundedPercentSum:
      roundedParts.length === 0
        ? null
        : Math.round(roundedParts.reduce((sum, part) => sum + part, 0) * 10) / 10,
    period: text(input.period),
    client: text(input.client),
    method: text(input.method),
    sampleLabel: text(input.sampleLabel),
  };
};

export const prepareSurveyQuestions = (
  input: readonly SurveyQuestionInput[],
): readonly PreparedSurveyQuestion[] => input.map(prepareSurveyQuestion);

const optionalFinite = (value: number | null | undefined): number | null | "bad" => {
  if (value == null) {
    return null;
  }
  return Number.isFinite(value) ? value : "bad";
};

/** Host values only. This function does not invent a confidence interval. */
export const prepareSurveyEstimate = (input: SurveyEstimateInput): PreparedSurveyEstimate => {
  const estimate = optionalFinite(input.estimate);
  const lower = optionalFinite(input.lower);
  const upper = optionalFinite(input.upper);
  const base = {
    key: input.key,
    label: input.label,
    estimate: estimate === "bad" ? null : estimate,
    lower: lower === "bad" ? null : lower,
    upper: upper === "bad" ? null : upper,
    unit: text(input.unit) ?? null,
    sample: finite(input.sample),
    period: text(input.period) ?? null,
    client: text(input.client) ?? null,
    method: text(input.method) ?? null,
    intervalLevel: text(input.intervalLevel) ?? null,
  };
  if (estimate === "bad" || lower === "bad" || upper === "bad") {
    return { ...base, status: "invalid", issue: "nicht endlich" };
  }
  if (estimate == null) {
    return { ...base, status: "missing", issue: "keine Schätzung" };
  }
  if (lower == null && upper == null) {
    return { ...base, status: "point", issue: "kein Intervall" };
  }
  if (lower == null || upper == null) {
    return { ...base, status: "invalid", issue: "Intervall unvollständig" };
  }
  if (lower > upper || lower > estimate || estimate > upper) {
    return { ...base, status: "invalid", issue: "Grenzen ungültig" };
  }
  return { ...base, status: "interval", issue: null };
};

export const prepareSurveyEstimates = (
  input: readonly SurveyEstimateInput[],
): readonly PreparedSurveyEstimate[] => input.map(prepareSurveyEstimate);

export const surveyEstimateDomain = (
  rows: readonly PreparedSurveyEstimate[],
): { min: number; max: number } => {
  const values = rows.flatMap((row) =>
    row.status === "interval" || row.status === "point"
      ? [row.estimate, row.lower, row.upper].flatMap((value) => (value == null ? [] : [value]))
      : [],
  );
  if (values.length === 0) {
    return { min: 0, max: 1 };
  }
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  return min === max ? { min: min - 1, max: max + 1 } : { min, max };
};

export const surveyMetadataLine = (parts: {
  sample?: number | null;
  sampleLabel?: string | null;
  period?: string | null;
  client?: string | null;
  method?: string | null;
  intervalLevel?: string | null;
  unit?: string | null;
}): string => {
  const items = [
    parts.sampleLabel
      ? parts.sampleLabel
      : parts.sample != null
        ? `Stichprobe ${parts.sample}`
        : null,
    parts.period ? `Zeitraum ${parts.period}` : null,
    parts.client ? `Auftraggeber ${parts.client}` : null,
    parts.method ? `Methode ${parts.method}` : null,
    parts.intervalLevel ? `Intervallniveau ${parts.intervalLevel}` : null,
    parts.unit ? `Einheit ${parts.unit}` : null,
  ].filter((item): item is string => Boolean(item));
  return items.join(" · ");
};
