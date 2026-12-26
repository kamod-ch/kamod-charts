import type { TargetedPointerEvent } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import type { ChartCartesianScaleKind, DataAccessor } from "../core";
import type { NumericDomain } from "../scales";
import { findNearestCartesianIndexByX } from "./cartesian-interaction";
import type { CartesianXIndex } from "./cartesian-x-index";
import type { ChartXViewportDomain } from "./x-viewport";
import { resolvePointerPlot } from "./chart-pointer";
import { useCartesianPointerFrame } from "./use-cartesian-pointer-frame";

export type CartesianPointerPlot = {
  plotX: number;
  plotY: number;
};

export const useCartesianPointerState = <TDatum>({
  data,
  xKey,
  xScale,
  fallbackWidth,
  height,
  xIndex,
  xDomain,
  yDomain,
  seriesKey,
  controlledActiveIndex,
  onActiveIndexChange,
}: {
  data: readonly TDatum[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ChartCartesianScaleKind;
  fallbackWidth: number;
  height: number;
  xIndex?: CartesianXIndex | null;
  xDomain?: ChartXViewportDomain;
  yDomain?: NumericDomain;
  seriesKey?: DataAccessor<TDatum, number | null | undefined>;
  controlledActiveIndex?: number | null;
  onActiveIndexChange?: (index: number | null) => void;
}) => {
  const [internalActiveIndex, setInternalActiveIndex] = useState<number | null>(null);
  const activeIndex =
    controlledActiveIndex !== undefined ? controlledActiveIndex : internalActiveIndex;
  const lastEmittedRef = useRef<number | null>(null);
  const setActiveIndex = useCallback(
    (index: number | null) => {
      lastEmittedRef.current = index;
      if (controlledActiveIndex === undefined) {
        setInternalActiveIndex(index);
      }
    },
    [controlledActiveIndex],
  );
  const [pointerPlot, setPointerPlot] = useState<CartesianPointerPlot | null>(null);

  function applyPointer({ plot, position }: ReturnType<typeof resolvePointerPlot>) {
    setPointerPlot({ plotX: position.plotX, plotY: position.plotY });
    const nextIndex = findNearestCartesianIndexByX({
      data,
      xKey,
      xScale,
      plotWidth: plot.width,
      plotX: position.plotX,
      xIndex,
      xDomain,
      yDomain,
      seriesKey,
    });
    if (lastEmittedRef.current === nextIndex) {
      setActiveIndex(nextIndex);
      return;
    }
    setActiveIndex(nextIndex);
    onActiveIndexChange?.(nextIndex);
  }

  const { schedule, cancel } = useCartesianPointerFrame(applyPointer);
  const dataRef = useRef(data);
  useEffect(() => {
    if (dataRef.current === data) {
      return;
    }
    dataRef.current = data;
    cancel();
  }, [cancel, data]);

  const onPointerMove = useCallback(
    (event: TargetedPointerEvent<Element>) => {
      // Preact clears currentTarget after dispatch. Resolve all event- and DOM-dependent
      // geometry synchronously before handing the latest sample to requestAnimationFrame.
      schedule(resolvePointerPlot(event, fallbackWidth, height));
    },
    [fallbackWidth, height, schedule],
  );

  const resetPointerPlot = useCallback(() => {
    cancel();
    setPointerPlot(null);
  }, [cancel]);

  const dismissPointer = useCallback(() => {
    const hadSelection = lastEmittedRef.current !== null;
    resetPointerPlot();
    setActiveIndex(null);
    if (hadSelection) {
      onActiveIndexChange?.(null);
    }
  }, [onActiveIndexChange, resetPointerPlot, setActiveIndex]);

  return {
    activeIndex,
    setActiveIndex,
    pointerPlot,
    onPointerMove,
    onPointerLeave: dismissPointer,
    onPointerCancel: dismissPointer,
    resetPointerPlot,
  };
};
