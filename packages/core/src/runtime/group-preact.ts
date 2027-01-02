import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { CartesianActiveSelection, XViewportChangeReason } from "../charts/types";
import type { XViewportInteractionOptions } from "../charts/use-cartesian-x-viewport-gestures";
import type { ChartXViewportDomain } from "../charts/x-viewport";
import type { DomainDataAccessor } from "../core/types";
import {
  createChartGroup,
  createChartGroupXIndex,
  toChartGroupViewport,
  type ChartGroupController,
  type ChartGroupOptions,
} from "./group";

/** Options are initial values. Remount for a different scale. */
export const useChartGroup = (options: ChartGroupOptions): ChartGroupController => {
  const ref = useRef<ChartGroupController | null>(null);
  if (!ref.current) ref.current = createChartGroup(options);
  const group = ref.current;
  if (group.xScale !== options.xScale)
    throw new Error("Remount a chart group to change its X scale");
  useEffect(() => () => group.dispose(), [group]);
  return group;
};

export const useChartGroupSnapshot = (group: ChartGroupController) => {
  const [observed, setObserved] = useState(() => ({ group, snapshot: group.getSnapshot() }));
  useEffect(() => {
    const refresh = () => setObserved({ group, snapshot: group.getSnapshot() });
    const unsubscribe = group.subscribe(refresh);
    refresh();
    return unsubscribe;
  }, [group]);
  return observed.group === group ? observed.snapshot : group.getSnapshot();
};

export interface ChartGroupBindingOptions<TDatum> {
  id: string;
  data: readonly TDatum[];
  xKey?: DomainDataAccessor<TDatum>;
  /** Maximum distance to the nearest sample, in data units (milliseconds for time). */
  maxDistance?: number;
  /** Opt into shared continuous viewport gestures. Ignored on categorical scales. */
  zoom?: boolean | Omit<XViewportInteractionOptions, "extents">;
  onActiveChange?: (selection: CartesianActiveSelection) => void;
  onXViewportChange?: (domain: ChartXViewportDomain, reason: XViewportChangeReason) => void;
}

/** Independent chart data, one canonical X selection and viewport. Existing charts keep Y and legend state. */
export const useChartGroupProps = <TDatum>(
  group: ChartGroupController,
  {
    id,
    data,
    xKey,
    maxDistance,
    zoom,
    onActiveChange,
    onXViewportChange,
  }: ChartGroupBindingOptions<TDatum>,
) => {
  if (!id.trim()) throw new Error("Chart group members require a nonempty id");
  const snapshot = useChartGroupSnapshot(group);
  const index = useMemo(
    () => createChartGroupXIndex(data, xKey, group.xScale),
    [data, xKey, group],
  );
  const xDomain = useMemo(
    () => toChartGroupViewport(snapshot.xDomain, group.xScale),
    [snapshot.xDomain, group],
  );
  const extents = useMemo(
    () => toChartGroupViewport(snapshot.fullDomain, group.xScale),
    [snapshot.fullDomain, group],
  );
  const continuous = group.xScale === "time" || group.xScale === "linear";
  const handlers = useMemo(
    () => ({
      onActiveChange: (selection: CartesianActiveSelection) => {
        if (selection.source !== "external") {
          const value = selection.activeIndex == null ? null : index.valueAt(selection.activeIndex);
          if (value == null) group.clearSelection(selection.source === "keyboard" ? undefined : id);
          else group.select(value, id);
        }
        onActiveChange?.(selection);
      },
      onXViewportChange: (domain: ChartXViewportDomain, reason: XViewportChangeReason) => {
        if (reason === "reset") group.resetZoom();
        else group.setViewport(domain);
        onXViewportChange?.(domain, reason);
      },
    }),
    [group, id, index, onActiveChange, onXViewportChange],
  );
  const selectedX = snapshot.activeX;
  const inViewport =
    typeof selectedX !== "number" ||
    !snapshot.xDomain ||
    (selectedX >= snapshot.xDomain[0] && selectedX <= snapshot.xDomain[1]);
  const candidate = inViewport ? index.find(selectedX, maxDistance) : null;
  // The nearest sampled row itself must also remain inside the visible window.
  const candidateX = candidate == null ? null : index.valueAt(candidate);
  const activeIndex =
    typeof candidateX === "number" &&
    snapshot.xDomain &&
    (candidateX < snapshot.xDomain[0] || candidateX > snapshot.xDomain[1])
      ? null
      : candidate;
  return {
    data,
    xKey,
    xScale: group.xScale,
    activeIndex,
    xDomain,
    xViewportInteraction:
      continuous && zoom ? { ...(typeof zoom === "object" ? zoom : {}), extents } : undefined,
    onActiveChange: handlers.onActiveChange,
    onXViewportChange: continuous ? handlers.onXViewportChange : undefined,
  };
};
