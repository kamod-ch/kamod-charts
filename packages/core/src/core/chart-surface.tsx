import type {
  ComponentChildren,
  CSSProperties,
  KeyboardEventHandler,
  PointerEventHandler,
} from "preact";
import { useRef } from "preact/hooks";
import {
  assignSvgRef,
  composeSvgEventHandlers,
  splitChartSvgProps,
  type ChartSurfaceSvgOptions,
} from "./chart-svg-props";
import type { ChartAccessibilityOptions, ChartRect, ChartSize } from "./types";
import { chartPlotAttribute } from "./chart-layout";

export interface ChartSurfaceProps
  extends ChartAccessibilityOptions, ChartSize, ChartSurfaceSvgOptions {
  plotArea?: ChartRect;
  children?: ComponentChildren;
  class?: string;
  style?: CSSProperties | string;
  tabIndex?: number;
  onKeyDown?: KeyboardEventHandler<SVGSVGElement>;
  onPointerMove?: PointerEventHandler<SVGSVGElement>;
  onPointerLeave?: PointerEventHandler<SVGSVGElement>;
}

export const ChartSurface = ({
  id,
  title,
  description,
  labelledBy,
  describedBy,
  role = "img",
  width,
  height,
  plotArea,
  class: className,
  style,
  tabIndex,
  onKeyDown,
  onPointerMove,
  onPointerLeave,
  svgRef,
  svgProps,
  children,
}: ChartSurfaceProps) => {
  const titleId = labelledBy ?? (title && id ? `${id}-title` : undefined);
  const descriptionId = describedBy ?? (description && id ? `${id}-description` : undefined);
  const { dataAttributes, presentation, events } = splitChartSvgProps(svgProps);
  const surfaceNode = useRef<SVGSVGElement | null>(null);
  const restoreFocus = useRef(false);
  const assignSurface = (element: SVGSVGElement | null) => {
    if (element == null) {
      restoreFocus.current =
        surfaceNode.current != null && document.activeElement === surfaceNode.current;
      surfaceNode.current = null;
    } else {
      surfaceNode.current = element;
      if (restoreFocus.current) {
        element.focus();
        restoreFocus.current = false;
      }
    }
    assignSvgRef(svgRef, element);
  };

  return (
    <svg
      ref={assignSurface}
      id={id}
      role={role}
      aria-label={presentation["aria-label"]}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      class={className}
      style={style}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio={presentation.preserveAspectRatio}
      focusable={presentation.focusable}
      data-kamod-chart-surface=""
      {...dataAttributes}
      {...(plotArea
        ? {
            [chartPlotAttribute.x]: plotArea.x,
            [chartPlotAttribute.y]: plotArea.y,
            [chartPlotAttribute.width]: plotArea.width,
            [chartPlotAttribute.height]: plotArea.height,
          }
        : {})}
      tabIndex={tabIndex}
      onKeyDown={composeSvgEventHandlers(onKeyDown, events.onKeyDown)}
      onPointerMove={composeSvgEventHandlers(onPointerMove, events.onPointerMove)}
      onPointerLeave={composeSvgEventHandlers(onPointerLeave, events.onPointerLeave)}
      onClick={events.onClick}
      onPointerDown={events.onPointerDown}
      onPointerUp={events.onPointerUp}
      onPointerCancel={events.onPointerCancel}
      onWheel={events.onWheel}
      onFocus={events.onFocus}
      onBlur={events.onBlur}
      xmlns="http://www.w3.org/2000/svg"
    >
      {title ? <title id={titleId}>{title}</title> : null}
      {description ? <desc id={descriptionId}>{description}</desc> : null}
      {children}
    </svg>
  );
};
