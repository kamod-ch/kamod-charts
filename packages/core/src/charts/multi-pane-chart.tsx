import { useEffect, useMemo } from "preact/hooks";
import { ResponsiveContainer } from "../core/responsive-container";
import { normalizeMargin } from "../core/chart-layout";
import type { ChartMargin } from "../core/types";
import {
  inferChartGroupDomain,
  mergeChartGroupDomains,
  toChartGroupViewport,
  type ChartGroupController,
} from "../runtime/group";
import { useChartGroup, useChartGroupProps } from "../runtime/group-preact";
import type { ChartGroupBindingOptions } from "../runtime/group-preact";
import { AreaChart } from "./area-chart";
import { LineChart } from "./line-chart";
import { ScatterChart } from "./scatter-chart";
import type { AreaChartProps, LineChartProps, ScatterChartProps } from "./types";

type ManagedProps =
  | "xScale"
  | "xDomain"
  | "xViewportInteraction"
  | "onXViewportChange"
  | "activeIndex"
  | "width"
  | "initialWidth"
  | "responsive"
  | "aspectRatio"
  | "margin";

type PaneBase = {
  id: string;
  /** Gap tolerance when matching an X value against this pane. */
  maxDistance?: number;
};

export type MultiPaneChartPane<TDatum> = PaneBase &
  (
    | { type: "line"; props: Omit<LineChartProps<TDatum>, ManagedProps> }
    | { type: "area"; props: Omit<AreaChartProps<TDatum>, ManagedProps> }
    | { type: "scatter"; props: Omit<ScatterChartProps<TDatum>, ManagedProps> }
  );

export interface MultiPaneChartProps<TDatum> {
  title: string;
  panes: readonly MultiPaneChartPane<TDatum>[];
  xScale: "linear" | "time";
  width?: number;
  initialWidth?: number;
  responsive?: boolean;
  /** A common margin aligns horizontal axes across all plots. */
  margin?: Partial<ChartMargin>;
  gap?: number;
  zoom?: ChartGroupBindingOptions<TDatum>["zoom"];
  class?: string;
}

const Pane = <TDatum,>({
  pane,
  group,
  width,
  margin,
  zoom,
}: {
  pane: MultiPaneChartPane<TDatum>;
  group: ChartGroupController;
  width: number;
  margin: ChartMargin;
  zoom: MultiPaneChartProps<TDatum>["zoom"];
}) => {
  const shared = useChartGroupProps(group, {
    id: pane.id,
    data: pane.props.data,
    xKey: pane.props.xKey,
    maxDistance: pane.maxDistance,
    zoom,
    onActiveChange: pane.props.onActiveChange,
  });
  const layout = {
    ...shared,
    width,
    initialWidth: width,
    responsive: false,
    margin,
    clipPlotArea: pane.props.clipPlotArea ?? true,
  };
  switch (pane.type) {
    case "line":
      return <LineChart {...pane.props} {...layout} />;
    case "area":
      return <AreaChart {...pane.props} {...layout} />;
    case "scatter":
      return <ScatterChart {...pane.props} {...layout} />;
  }
};

const PaneGroup = <TDatum,>({
  title,
  panes,
  xScale,
  width,
  initialWidth = 640,
  responsive = true,
  margin,
  gap = 8,
  zoom = true,
  class: className,
}: MultiPaneChartProps<TDatum>) => {
  const fullDomain = useMemo(
    () =>
      toChartGroupViewport(
        mergeChartGroupDomains(
          panes.map((pane) => inferChartGroupDomain(pane.props.data, pane.props.xKey, xScale)),
        ),
        xScale,
      ),
    [panes, xScale],
  );
  const group = useChartGroup({ xScale, fullDomain });
  useEffect(() => group.setFullDomain(fullDomain), [group, fullDomain]);
  const sharedMargin = normalizeMargin(margin);
  return (
    <div class={className} role="group" aria-label={title} data-kamod-chart-multi-pane="">
      {panes.length === 0 ? (
        <div role="status">No chart panes</div>
      ) : (
        <ResponsiveContainer
          width={width}
          initialWidth={width ?? initialWidth}
          responsive={responsive}
        >
          {({ width: measuredWidth }) => (
            <div
              style={{
                display: "grid",
                gap: Math.max(0, Number.isFinite(gap) ? gap : 8),
                minWidth: 0,
              }}
            >
              {panes.map((pane) => (
                <div key={pane.id} data-kamod-chart-pane={pane.id} style={{ minWidth: 0 }}>
                  <Pane
                    pane={pane}
                    group={group}
                    width={measuredWidth}
                    margin={sharedMargin}
                    zoom={zoom}
                  />
                </div>
              ))}
            </div>
          )}
        </ResponsiveContainer>
      )}
    </div>
  );
};

/** Stacked native SVG charts with one measured width and a shared continuous X domain. */
export const MultiPaneChart = <TDatum,>(props: MultiPaneChartProps<TDatum>) => {
  const ids = new Set<string>();
  for (const pane of props.panes) {
    if (!pane.id.trim() || ids.has(pane.id))
      throw new Error("MultiPaneChart requires unique nonempty pane ids");
    ids.add(pane.id);
  }
  return <PaneGroup key={props.xScale} {...props} />;
};
