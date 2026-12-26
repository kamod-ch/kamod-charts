export interface OhlcInput {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface OhlcCandle extends OhlcInput {
  valid: boolean;
  reason?: string;
}

export const validateOhlc = (candle: OhlcInput): { valid: boolean; reason?: string } => {
  const values = [candle.open, candle.high, candle.low, candle.close, candle.time];
  if (values.some((value) => !Number.isFinite(value))) {
    return { valid: false, reason: "non-finite OHLC" };
  }
  const bodyLow = Math.min(candle.open, candle.close);
  const bodyHigh = Math.max(candle.open, candle.close);
  if (!(candle.low <= bodyLow && bodyHigh <= candle.high)) {
    return { valid: false, reason: "low <= body <= high is required" };
  }
  return { valid: true };
};

export const toCandle = (input: OhlcInput): OhlcCandle => {
  const check = validateOhlc(input);
  return { ...input, valid: check.valid, reason: check.reason };
};

/** First open, highest high, lowest low, last close. Invalid candles are skipped. */
export const aggregateOhlc = (candles: readonly OhlcCandle[]): OhlcInput | null => {
  const valid = candles.filter((candle) => candle.valid);
  const first = valid[0];
  if (!first) {
    return null;
  }
  return {
    time: first.time,
    open: first.open,
    high: Math.max(...valid.map((candle) => candle.high)),
    low: Math.min(...valid.map((candle) => candle.low)),
    close: valid[valid.length - 1]!.close,
  };
};

export const candleBodyWidth = (
  index: number,
  positions: readonly number[],
  maxWidth: number,
): number => {
  const current = positions[index];
  if (current == null) {
    return 0;
  }
  let neighbor = Number.POSITIVE_INFINITY;
  if (index > 0) {
    neighbor = Math.min(neighbor, Math.abs(current - positions[index - 1]!));
  }
  if (index < positions.length - 1) {
    neighbor = Math.min(neighbor, Math.abs(positions[index + 1]! - current));
  }
  if (!Number.isFinite(neighbor)) {
    return Math.min(maxWidth, 8);
  }
  return Math.max(1, Math.min(maxWidth, neighbor * 0.7));
};
