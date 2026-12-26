export const DEFAULT_POLAR_START = -Math.PI / 2;

export const polarPoint = (
  centerX: number,
  centerY: number,
  radius: number,
  angle: number,
): { x: number; y: number } => ({
  x: centerX + Math.cos(angle) * radius,
  y: centerY + Math.sin(angle) * radius,
});

/** Category i of n, measured from `startAngle`. Five categories are 72° apart. */
export const categoryAngle = (
  index: number,
  count: number,
  startAngle = DEFAULT_POLAR_START,
): number => startAngle + (index * Math.PI * 2) / count;

export const valueAngle = (
  value: number,
  min: number,
  max: number,
  startAngle: number,
  endAngle: number,
): { angle: number; share: number; overflow: "below" | "above" | null } => {
  const span = endAngle - startAngle;
  const share = max === min ? 0 : (value - min) / (max - min);
  const clamped = Math.min(1, Math.max(0, share));
  return {
    angle: startAngle + clamped * span,
    share,
    overflow: share < 0 ? "below" : share > 1 ? "above" : null,
  };
};

export const nonNegativeRadius = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, value) : 0;
