import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { clampDimension } from "./chart-layout";

export interface ResponsiveContainerRenderState {
  width: number;
  containerRef: (element: HTMLDivElement | null) => void;
}

export interface ResponsiveContainerProps {
  width?: number;
  initialWidth: number;
  responsive?: boolean;
  class?: string;
  children: (state: ResponsiveContainerRenderState) => ComponentChildren;
}

const canUseResizeObserver = (): boolean =>
  typeof globalThis.ResizeObserver !== "undefined" &&
  typeof globalThis.ResizeObserver === "function";

const requestFrame = (callback: () => void): number => {
  if (typeof globalThis.requestAnimationFrame === "function") {
    return globalThis.requestAnimationFrame(callback);
  }

  callback();
  return 0;
};

const cancelFrame = (frame: number): void => {
  if (frame !== 0 && typeof globalThis.cancelAnimationFrame === "function") {
    globalThis.cancelAnimationFrame(frame);
  }
};

export const ResponsiveContainer = ({
  width,
  initialWidth,
  responsive = false,
  class: className,
  children,
}: ResponsiveContainerProps) => {
  const elementRef = useRef<HTMLDivElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState(() =>
    clampDimension(responsive ? initialWidth : (width ?? initialWidth)),
  );

  const containerRef = (element: HTMLDivElement | null) => {
    elementRef.current = element;
  };

  useEffect(() => {
    if (!responsive) {
      setMeasuredWidth(clampDimension(width ?? initialWidth));
      return;
    }

    const element = elementRef.current;
    if (!element || !canUseResizeObserver()) {
      return;
    }

    let active = true;
    let pending: { frame?: number } | undefined;
    let latestWidth: number | undefined;
    const observer = new globalThis.ResizeObserver((entries) => {
      if (!active) return;
      const nextWidth = entries[0]?.contentRect.width;
      // Hidden tabs/dialogs are not measurable. Preserve the last real width
      // (or SSR initialWidth) until the observer reports recovery.
      if (typeof nextWidth !== "number" || !Number.isFinite(nextWidth) || nextWidth <= 0) {
        return;
      }
      latestWidth = Math.max(1, Math.round(nextWidth));
      if (pending) return;
      const work: { frame?: number } = {};
      pending = work;
      work.frame = requestFrame(() => {
        if (!active || pending !== work) return;
        pending = undefined;
        const next = latestWidth;
        if (next != null) setMeasuredWidth((current) => (current === next ? current : next));
      });
    });

    observer.observe(element);

    return () => {
      active = false;
      const frame = pending?.frame;
      pending = undefined;
      if (frame != null) cancelFrame(frame);
      observer.disconnect();
    };
  }, [initialWidth, responsive, width]);

  return (
    <div
      class={className}
      data-kamod-chart-container=""
      ref={containerRef}
      style={{ position: "relative" }}
    >
      {children({ width: measuredWidth, containerRef })}
    </div>
  );
};
