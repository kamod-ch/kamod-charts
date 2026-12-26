import type { TargetedEvent, TargetedPointerEvent, TargetedWheelEvent } from "preact";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ChartCartesianScaleKind, DataAccessor } from "../core";
import {
  clampXViewportDomain,
  inferContinuousXDomainFromData,
  resolveControlledChartXDomain,
  zoomXViewportDomain,
  type ChartXViewportDomain,
} from "./x-viewport";
import { readChartPlotArea } from "../core/chart-layout";
import { invertPlotXToComparable, panDomainByPlotDelta } from "./x-viewport-coordinates";
import { resolvePointerPlot } from "./chart-pointer";

export type XViewportWheelZoomMode = "modifier" | "focus";

export interface XViewportInteractionOptions {
  wheelZoom?: boolean | XViewportWheelZoomMode;
  /** Optional shared continuous extent for coordinated charts with unequal data ranges. */
  extents?: ChartXViewportDomain;
  /** Minimum viewport span in data units (ms for time). */
  minSpan?: number;
}

export type XViewportChangeReason = "pan" | "zoom" | "reset" | "keyboard";

const TOUCH_SLOP_PX = 8;

const composeHandlers = <T extends TargetedEvent<EventTarget>>(
  first?: (event: T) => void,
  second?: (event: T) => void,
): ((event: T) => void) | undefined => {
  if (!first && !second) {
    return undefined;
  }
  return (event) => {
    first?.(event);
    second?.(event);
  };
};

export const useCartesianXViewportGestures = <TDatum>({
  enabled,
  data,
  xKey,
  xScale,
  xDomain: controlledDomain,
  onXViewportChange,
  interaction = {},
  plotWidth,
  fallbackWidth,
  chartHeight,
  onPanStart,
}: {
  enabled: boolean;
  data: readonly TDatum[];
  xKey?: DataAccessor<TDatum, string | number | Date | null | undefined>;
  xScale?: ChartCartesianScaleKind;
  xDomain?: ChartXViewportDomain;
  onXViewportChange?: (domain: ChartXViewportDomain, reason: XViewportChangeReason) => void;
  interaction?: XViewportInteractionOptions;
  plotWidth: number;
  fallbackWidth: number;
  chartHeight: number;
  /** Called synchronously when a pan actually arms, including the touch slop commit. */
  onPanStart?: () => void;
}) => {
  const extents = useMemo(() => {
    const shared = interaction.extents;
    if (shared && (xScale === "linear" || xScale === "time")) {
      const [a, b] = shared;
      const start = a instanceof Date ? a.getTime() : a;
      const end = b instanceof Date ? b.getTime() : b;
      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        (xScale === "linear" && (a instanceof Date || b instanceof Date)) ||
        (xScale === "time" &&
          (!Number.isFinite(new Date(start).getTime()) ||
            !Number.isFinite(new Date(end).getTime())))
      )
        throw new RangeError("Invalid shared viewport extents");
      const min = Math.min(start, end);
      const max = Math.max(start, end);
      return xScale === "time" ? ([new Date(min), new Date(max)] as const) : ([min, max] as const);
    }
    return inferContinuousXDomainFromData(data, xKey, xScale);
  }, [data, xKey, xScale, interaction.extents]);
  const [internalDomain, setInternalDomain] = useState<ChartXViewportDomain | undefined>(undefined);
  const isControlled = controlledDomain != null;
  const lastEmittedRef = useRef<ChartXViewportDomain | undefined>(undefined);
  const panRef = useRef<{
    pointerId: number;
    startPlotX: number;
    startDomain: ChartXViewportDomain;
  } | null>(null);
  const touchCandidateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPlotX: number;
    startDomain: ChartXViewportDomain;
  } | null>(null);
  const onPanStartRef = useRef(onPanStart);
  onPanStartRef.current = onPanStart;
  const rafRef = useRef<number>(0);
  const pendingDomainRef = useRef<ChartXViewportDomain | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const baseDomain = useMemo(() => {
    if (extents == null) {
      return undefined;
    }
    const controlled = resolveControlledChartXDomain(controlledDomain, xScale);
    if (controlled) {
      return clampXViewportDomain(controlled, extents, xScale);
    }
    if (internalDomain) {
      return clampXViewportDomain(internalDomain, extents, xScale);
    }
    return extents;
  }, [controlledDomain, extents, internalDomain, xScale]);

  const applyDomain = useCallback(
    (next: ChartXViewportDomain, reason: XViewportChangeReason) => {
      if (!extents) {
        return;
      }
      const clamped = clampXViewportDomain(next, extents, xScale, interaction.minSpan);
      lastEmittedRef.current = clamped;
      if (!isControlled) {
        setInternalDomain(clamped);
      }
      onXViewportChange?.(clamped, reason);
    },
    [extents, interaction.minSpan, isControlled, onXViewportChange, xScale],
  );

  const scheduleDomain = useCallback(
    (next: ChartXViewportDomain, reason: XViewportChangeReason) => {
      pendingDomainRef.current = next;
      if (rafRef.current) {
        return;
      }
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        const pending = pendingDomainRef.current;
        pendingDomainRef.current = null;
        if (pending) {
          applyDomain(pending, reason);
        }
      });
    },
    [applyDomain],
  );

  useEffect(
    () => () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
      panRef.current = null;
      touchCandidateRef.current = null;
    },
    [],
  );

  const resetViewport = useCallback(() => {
    if (!extents) {
      return;
    }
    applyDomain(extents, "reset");
  }, [applyDomain, extents]);

  const cancelPan = useCallback(() => {
    panRef.current = null;
    touchCandidateRef.current = null;
    setIsPanning(false);
  }, []);

  const armPan = useCallback(
    (
      target: SVGSVGElement,
      pointerId: number,
      startPlotX: number,
      startDomain: ChartXViewportDomain,
    ) => {
      panRef.current = { pointerId, startPlotX, startDomain };
      if (typeof target.setPointerCapture === "function") {
        target.setPointerCapture(pointerId);
      }
      setIsPanning(true);
      onPanStartRef.current?.();
    },
    [],
  );

  const onPointerDown = useCallback(
    (event: TargetedPointerEvent<SVGSVGElement>) => {
      if (!enabled || !baseDomain || event.button !== 0 || plotWidth <= 0) {
        return;
      }
      const { plot, position } = resolvePointerPlot(event, fallbackWidth, chartHeight);
      if (plot.width <= 0) {
        return;
      }
      if (event.pointerType === "touch") {
        touchCandidateRef.current = {
          pointerId: event.pointerId,
          startClientX: event.clientX,
          startClientY: event.clientY,
          startPlotX: position.plotX,
          startDomain: baseDomain,
        };
        return;
      }
      armPan(event.currentTarget, event.pointerId, position.plotX, baseDomain);
    },
    [armPan, baseDomain, chartHeight, enabled, fallbackWidth, plotWidth],
  );

  const onPointerMove = useCallback(
    (event: TargetedPointerEvent<SVGSVGElement>) => {
      const candidate = touchCandidateRef.current;
      if (candidate && candidate.pointerId === event.pointerId && panRef.current == null) {
        const dx = event.clientX - candidate.startClientX;
        const dy = event.clientY - candidate.startClientY;
        if (Math.abs(dy) >= TOUCH_SLOP_PX && Math.abs(dy) >= Math.abs(dx)) {
          touchCandidateRef.current = null;
          return;
        }
        if (Math.abs(dx) >= TOUCH_SLOP_PX && Math.abs(dx) > Math.abs(dy)) {
          touchCandidateRef.current = null;
          armPan(event.currentTarget, event.pointerId, candidate.startPlotX, candidate.startDomain);
        } else {
          return;
        }
      }
      const pan = panRef.current;
      if (!pan || pan.pointerId !== event.pointerId) {
        return;
      }
      const { plot, position } = resolvePointerPlot(event, fallbackWidth, chartHeight);
      const delta = position.plotX - pan.startPlotX;
      if (!extents || plot.width <= 0 || Math.abs(delta) < 1) {
        return;
      }
      scheduleDomain(
        panDomainByPlotDelta(pan.startDomain, delta, plot.width, extents, xScale),
        "pan",
      );
    },
    [armPan, chartHeight, extents, fallbackWidth, scheduleDomain, xScale],
  );

  const onPointerUp = useCallback(
    (event: TargetedPointerEvent<SVGSVGElement>) => {
      if (touchCandidateRef.current?.pointerId === event.pointerId) {
        touchCandidateRef.current = null;
      }
      const pan = panRef.current;
      if (!pan || pan.pointerId !== event.pointerId) {
        return;
      }
      if (
        typeof event.currentTarget.hasPointerCapture === "function" &&
        event.currentTarget.hasPointerCapture(event.pointerId)
      ) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      cancelPan();
    },
    [cancelPan],
  );

  const onPointerCancel = useCallback(
    (event: TargetedPointerEvent<SVGSVGElement>) => {
      if (touchCandidateRef.current?.pointerId === event.pointerId) {
        touchCandidateRef.current = null;
      }
      if (panRef.current?.pointerId === event.pointerId) {
        cancelPan();
      }
    },
    [cancelPan],
  );

  const isPanActive = useCallback(() => panRef.current != null, []);

  const wheelMode: XViewportWheelZoomMode | false = useMemo(() => {
    if (!enabled || interaction.wheelZoom === false) {
      return false;
    }
    if (interaction.wheelZoom === true || interaction.wheelZoom === "focus") {
      return "focus";
    }
    return interaction.wheelZoom ?? "modifier";
  }, [enabled, interaction.wheelZoom]);

  const onWheel = useCallback(
    (event: TargetedWheelEvent<SVGSVGElement>) => {
      if (!wheelMode || !baseDomain || !extents || plotWidth <= 0) {
        return;
      }
      if (wheelMode === "modifier" && !event.altKey) {
        return;
      }
      if (wheelMode === "focus" && !isFocused) {
        return;
      }
      const { plot, position } = resolvePointerPlot(event, fallbackWidth, chartHeight);
      if (plot.width <= 0) {
        return;
      }
      event.preventDefault();
      const anchor =
        invertPlotXToComparable(position.plotX, {
          data,
          xKey,
          xScale,
          xDomain: baseDomain,
          plotWidth: plot.width,
        }) ??
        (baseDomain[0] instanceof Date
          ? (baseDomain[0] as Date).getTime()
          : (baseDomain[0] as number));
      const factor = event.deltaY > 0 ? 1.12 : 1 / 1.12;
      const anchorValue = baseDomain[0] instanceof Date ? new Date(anchor) : (anchor as number);
      const zoomed = zoomXViewportDomain(
        baseDomain,
        factor,
        anchorValue instanceof Date ? anchorValue.getTime() : anchorValue,
        extents,
        xScale,
      );
      scheduleDomain(zoomed, "zoom");
    },
    [
      baseDomain,
      chartHeight,
      data,
      extents,
      fallbackWidth,
      isFocused,
      plotWidth,
      scheduleDomain,
      wheelMode,
      xKey,
      xScale,
    ],
  );

  const onFocus = useCallback(() => setIsFocused(true), []);
  const onBlur = useCallback(() => setIsFocused(false), []);

  const handleViewportKeyboard = useCallback(
    (event: KeyboardEvent): boolean => {
      if (!enabled || !baseDomain || !extents) {
        return false;
      }
      if (event.key === "Escape") {
        cancelPan();
        return true;
      }
      if (event.key === "r" && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        resetViewport();
        return true;
      }
      if (!event.altKey) {
        return false;
      }
      const keyboardPlotWidth = readChartPlotArea(event.currentTarget)?.width ?? plotWidth;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        if (keyboardPlotWidth <= 0) {
          return true;
        }
        event.preventDefault();
        const delta = (event.key === "ArrowLeft" ? -1 : 1) * keyboardPlotWidth * 0.08;
        scheduleDomain(
          panDomainByPlotDelta(baseDomain, delta, keyboardPlotWidth, extents, xScale),
          "keyboard",
        );
        return true;
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        const anchor =
          baseDomain[0] instanceof Date
            ? ((baseDomain[0] as Date).getTime() + (baseDomain[1] as Date).getTime()) / 2
            : ((baseDomain[0] as number) + (baseDomain[1] as number)) / 2;
        scheduleDomain(zoomXViewportDomain(baseDomain, 0.85, anchor, extents, xScale), "keyboard");
        return true;
      }
      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        const anchor =
          baseDomain[0] instanceof Date
            ? ((baseDomain[0] as Date).getTime() + (baseDomain[1] as Date).getTime()) / 2
            : ((baseDomain[0] as number) + (baseDomain[1] as number)) / 2;
        scheduleDomain(zoomXViewportDomain(baseDomain, 1.15, anchor, extents, xScale), "keyboard");
        return true;
      }
      if (event.key === "Home") {
        event.preventDefault();
        resetViewport();
        return true;
      }
      return false;
    },
    [baseDomain, cancelPan, enabled, extents, plotWidth, resetViewport, scheduleDomain, xScale],
  );

  const svgProps = useMemo(
    (): Record<string, unknown> =>
      enabled
        ? {
            "data-kamod-chart-viewport-interactive": "",
            "data-kamod-chart-viewport-panning": isPanning ? "" : undefined,
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onPointerCancel,
            onWheel,
            onFocus,
            onBlur,
            "aria-keyshortcuts": "Alt+ArrowLeft Alt+ArrowRight Alt+= Alt+- R Home",
          }
        : {},
    [
      enabled,
      isPanning,
      onBlur,
      onFocus,
      onPointerCancel,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onWheel,
    ],
  );

  return {
    effectiveXDomain: baseDomain,
    isPanning,
    isPanActive,
    resetViewport,
    handleViewportKeyboard,
    svgProps,
    composeHandlers,
  };
};
