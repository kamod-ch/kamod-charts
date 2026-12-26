import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { CartesianActiveSelection, XViewportChangeReason } from "../charts/types";
import {
  inferContinuousXDomainFromData,
  isContinuousCartesianXScale,
  type ChartXViewportDomain,
} from "../charts/x-viewport";
import type { ChartCartesianScaleKind, DomainDataAccessor } from "../core/types";
import {
  createChartController,
  type ChartController,
  type ChartControllerOptions,
} from "./controller";

/** Owns one controller for this mounted component. Options are initial values. */
export const useChartController = <TDatum>(
  options: ChartControllerOptions<TDatum> = {},
): ChartController<TDatum> => {
  const ref = useRef<ChartController<TDatum> | null>(null);
  if (ref.current == null) ref.current = createChartController(options);
  const controller = ref.current;
  useEffect(() => () => controller.dispose(), [controller]);
  return controller;
};

/** Subscribes without owning or disposing a shared controller. */
export const useChartRuntimeSnapshot = <TDatum>(controller: ChartController<TDatum>) => {
  const [observed, setObserved] = useState(() => ({
    controller,
    snapshot: controller.getSnapshot(),
  }));
  useEffect(() => {
    const refresh = () => setObserved({ controller, snapshot: controller.getSnapshot() });
    const unsubscribe = controller.subscribe(refresh);
    // Catch changes between render and subscription, including a controller swap.
    refresh();
    return unsubscribe;
  }, [controller]);
  return observed.controller === controller ? observed.snapshot : controller.getSnapshot();
};

export interface ChartControllerBindingOptions<TDatum> {
  xKey?: DomainDataAccessor<TDatum>;
  xScale?: ChartCartesianScaleKind;
}

/**
 * Spread onto existing controlled Cartesian charts. Supply xKey/xScale so a reset
 * resolves the full domain on continuous axes. Bar charts only bind the row/series state.
 */
export const useChartControllerProps = <TDatum>(
  controller: ChartController<TDatum>,
  { xKey, xScale }: ChartControllerBindingOptions<TDatum> = {},
) => {
  const snapshot = useChartRuntimeSnapshot(controller);
  const continuous = isContinuousCartesianXScale(xScale);
  const fullDomain = useMemo(
    () =>
      continuous
        ? (inferContinuousXDomainFromData(snapshot.data, xKey, xScale) ?? undefined)
        : undefined,
    [continuous, snapshot.data, xKey, xScale],
  );
  const handlers = useMemo(
    () => ({
      onActiveChange: (selection: CartesianActiveSelection) =>
        controller.dispatch({ type: "select", selection }),
      onHiddenSeriesChange: controller.setHiddenSeries,
      onXViewportChange: (domain: ChartXViewportDomain, reason: XViewportChangeReason) =>
        controller.dispatch({ type: "setViewport", domain, reason }),
    }),
    [controller],
  );
  return {
    data: snapshot.data,
    activeIndex: snapshot.selection.activeIndex,
    hiddenSeriesIds: snapshot.hiddenSeriesIds,
    xDomain: continuous ? (snapshot.xDomain ?? fullDomain) : undefined,
    onActiveChange: handlers.onActiveChange,
    onHiddenSeriesChange: handlers.onHiddenSeriesChange,
    onXViewportChange: continuous ? handlers.onXViewportChange : undefined,
  };
};
