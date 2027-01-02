import type { PointerEventHandler } from "preact";
import { useId } from "preact/hooks";
import { createPlotClipPathId } from "./chart-clip";
import { calculatePlotArea, normalizeMargin, resolveChartSize } from "./chart-layout";
import { ChartProvider, useChartContext } from "./chart-context";
import { ChartSurface } from "./chart-surface";
import { ResponsiveContainer } from "./responsive-container";
import type { ChartContextValue, ChartRootProps } from "./types";

const EMPTY_FRAME_INSET = 12;

const DefaultEmptyState = () => {
  const { size } = useChartContext();
  const frameWidth = Math.max(0, size.width - EMPTY_FRAME_INSET * 2);
  const frameHeight = Math.max(0, size.height - EMPTY_FRAME_INSET * 2);

  return (
    <g data-kamod-chart-empty="">
      <rect
        data-kamod-chart-empty-frame=""
        x={EMPTY_FRAME_INSET}
        y={EMPTY_FRAME_INSET}
        width={frameWidth}
        height={frameHeight}
        rx={8}
      />
      <text
        data-kamod-chart-empty-label=""
        x={size.width / 2}
        y={size.height / 2}
        text-anchor="middle"
        dominant-baseline="middle"
      >
        Keine Daten verfügbar
      </text>
    </g>
  );
};

export const defaultEmptyState = <DefaultEmptyState />;

const normalizeIdPart = (value: string): string => value.replace(/[^a-zA-Z0-9_-]/g, "-");

const isInternalPlotPointerLeave = (event: {
  relatedTarget: EventTarget | null;
  currentTarget: EventTarget | null;
}): boolean => {
  const related = event.relatedTarget;
  const current = event.currentTarget;
  if (!(related instanceof Node) || !(current instanceof Element)) {
    return false;
  }

  const svg =
    current instanceof SVGElement
      ? current.ownerSVGElement
      : current.closest("[data-kamod-chart-surface]");
  return Boolean(svg?.contains(related));
};

const capturePointerLeave = (
  onPointerLeave: PointerEventHandler<SVGSVGElement>,
): PointerEventHandler<SVGRectElement> => {
  return (event) => {
    if (isInternalPlotPointerLeave(event)) {
      return;
    }
    onPointerLeave(event as unknown as Parameters<PointerEventHandler<SVGSVGElement>>[0]);
  };
};

const PlotPointerCapture = ({
  plotArea,
  enabled,
  onPointerMove,
  onPointerLeave,
}: {
  plotArea: { width: number; height: number };
  enabled: boolean;
  onPointerMove?: PointerEventHandler<SVGSVGElement>;
  onPointerLeave?: PointerEventHandler<SVGSVGElement>;
}) => {
  if (!enabled || !onPointerMove) {
    return null;
  }

  return (
    <rect
      data-kamod-chart-plot-capture=""
      x={0}
      y={0}
      width={plotArea.width}
      height={plotArea.height}
      fill="transparent"
      aria-hidden="true"
      onPointerMove={onPointerMove as unknown as PointerEventHandler<SVGRectElement>}
      onPointerLeave={onPointerLeave ? capturePointerLeave(onPointerLeave) : undefined}
    />
  );
};

export const ChartRoot = <TDatum,>({
  data,
  width,
  height,
  initialWidth = 640,
  responsive = false,
  aspectRatio,
  margin,
  xKey,
  xScale,
  id,
  title,
  description,
  labelledBy,
  describedBy,
  role = "img",
  children,
  plotLayers,
  defs,
  clipPlotArea = false,
  class: className,
  style,
  tabIndex,
  onKeyDown,
  onPointerMove,
  onPointerLeave,
  svgRef,
  svgProps,
  overlay,
  emptyState = defaultEmptyState,
}: ChartRootProps<TDatum>) => {
  const generatedId = useId();
  const rootId = id ?? `kamod-chart-${normalizeIdPart(generatedId)}`;
  const plotClipPathId = clipPlotArea ? createPlotClipPathId(rootId) : undefined;
  const hasRootDefs = Boolean(defs) || Boolean(plotClipPathId);

  return (
    <ResponsiveContainer
      width={width}
      initialWidth={initialWidth}
      responsive={responsive}
      class={responsive ? "kamod-chart-responsive" : undefined}
    >
      {({ width: resolvedWidth }) => {
        const size = resolveChartSize({
          width,
          height,
          initialWidth,
          responsive,
          aspectRatio,
          measuredWidth: responsive ? resolvedWidth : undefined,
        });
        const normalizedMargin = normalizeMargin(
          typeof margin === "function" ? margin(size) : margin,
        );
        const plotArea = calculatePlotArea(size, normalizedMargin);
        const context: ChartContextValue<TDatum> = {
          data,
          ids: {
            root: rootId,
            title: `${rootId}-title`,
            description: `${rootId}-description`,
            plotClipPath: plotClipPathId,
          },
          margin: normalizedMargin,
          size,
          plotArea,
          isEmpty: data.length === 0,
          xKey,
          xScale,
        };

        const layeredPlot = plotLayers && !context.isEmpty;
        const legacyPlot = !layeredPlot;
        const clipPathUrl = plotClipPathId ? `url(#${plotClipPathId})` : undefined;

        return (
          <ChartProvider value={context as ChartContextValue<unknown>}>
            <ChartSurface
              id={rootId}
              title={title}
              description={description}
              labelledBy={labelledBy ?? (title ? context.ids.title : undefined)}
              describedBy={describedBy ?? (description ? context.ids.description : undefined)}
              role={role}
              width={size.width}
              height={size.height}
              plotArea={plotArea}
              class={className}
              style={style}
              tabIndex={tabIndex}
              onKeyDown={onKeyDown}
              onPointerMove={layeredPlot ? onPointerMove : undefined}
              onPointerLeave={layeredPlot ? onPointerLeave : undefined}
              svgRef={svgRef}
              svgProps={svgProps}
            >
              {hasRootDefs ? (
                <defs data-kamod-chart-defs="">
                  {plotClipPathId ? (
                    <clipPath id={plotClipPathId} data-kamod-chart-plot-clip="">
                      <rect x={0} y={0} width={plotArea.width} height={plotArea.height} />
                    </clipPath>
                  ) : null}
                  {defs}
                </defs>
              ) : null}
              {context.isEmpty ? (
                emptyState
              ) : (
                <g data-kamod-chart-plot="" transform={`translate(${plotArea.x} ${plotArea.y})`}>
                  {legacyPlot ? (
                    <PlotPointerCapture
                      plotArea={plotArea}
                      enabled={Boolean(onPointerMove)}
                      onPointerMove={onPointerMove}
                      onPointerLeave={onPointerLeave}
                    />
                  ) : null}
                  {layeredPlot ? (
                    <>
                      <PlotPointerCapture
                        plotArea={plotArea}
                        enabled={Boolean(onPointerMove)}
                        onPointerMove={onPointerMove}
                        onPointerLeave={onPointerLeave}
                      />
                      <g data-kamod-chart-layer="clipped" clip-path={clipPathUrl}>
                        {plotLayers.clipped}
                      </g>
                      <g data-kamod-chart-layer="foreground">{plotLayers.foreground}</g>
                      <g data-kamod-chart-layer="axes">{plotLayers.axes}</g>
                    </>
                  ) : (
                    children
                  )}
                </g>
              )}
            </ChartSurface>
            {overlay}
          </ChartProvider>
        );
      }}
    </ResponsiveContainer>
  );
};

export const Chart = ChartRoot;
