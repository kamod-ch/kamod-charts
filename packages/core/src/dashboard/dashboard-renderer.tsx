import { useEffect, useMemo } from "preact/hooks";
import { PreparedChartView, createSpecXAccessor } from "../spec/chart-renderer";
import {
  createChartGroup,
  inferChartGroupDomain,
  mergeChartGroupDomains,
  toChartGroupViewport,
} from "../runtime/group";
import type { ChartGroupController } from "../runtime/group";
import type { DashboardSpec, DashboardDatasets, DashboardLimits } from "./types";
import { parseDashboardSpec } from "./validate";
import { prepareDashboardData, type PreparedDashboardPanel } from "./prepare";

export interface DashboardRendererProps {
  spec: unknown;
  datasets: DashboardDatasets;
  limits?: DashboardLimits;
  class?: string;
}
const error = (message: string) => (
  <div role="alert" data-kamod-dashboard-error="">
    {message}
  </div>
);

const groupDomain = (
  groupId: string,
  scale: "point" | "band" | "linear" | "time",
  panels: readonly PreparedDashboardPanel[],
) =>
  toChartGroupViewport(
    mergeChartGroupDomains(
      panels.flatMap(({ panel, rows }) =>
        panel.group === groupId && "x" in panel.chart
          ? [inferChartGroupDomain(rows, createSpecXAccessor(panel.chart), scale)]
          : [],
      ),
    ),
    scale,
  );

const DashboardView = ({
  spec,
  panels,
  class: className,
}: {
  spec: DashboardSpec;
  panels: readonly PreparedDashboardPanel[];
  class?: string;
}) => {
  // The parsed spec identity defines dashboard lifetime; data changes preserve current selection/viewport.
  const controllers = useMemo(
    () =>
      new Map(
        (spec.groups ?? []).map((g) => [
          g.id,
          createChartGroup({ xScale: g.xScale, fullDomain: groupDomain(g.id, g.xScale, panels) }),
        ]),
      ),
    [spec],
  );
  useEffect(
    () => () => {
      for (const controller of controllers.values()) controller.dispose();
    },
    [controllers],
  );
  useEffect(() => {
    for (const g of spec.groups ?? [])
      controllers.get(g.id)!.setFullDomain(groupDomain(g.id, g.xScale, panels));
  }, [controllers, panels, spec]);
  const groups = new Map((spec.groups ?? []).map((g) => [g.id, g]));
  const columns = spec.layout?.columns ?? 2;
  const minWidth = spec.layout?.minColumnWidth ?? 320;
  const gap = spec.layout?.gap ?? 16;
  return (
    <section aria-label={spec.title} class={className} data-kamod-dashboard="">
      <h2>{spec.title}</h2>
      {spec.description && <p>{spec.description}</p>}
      <div
        style={{
          display: "grid",
          gap: `${gap}px`,
          minWidth: 0,
          gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, max(${minWidth}px, calc((100% - ${gap * (columns - 1)}px) / ${columns}))), 1fr))`,
        }}
      >
        {panels.map(({ panel, rows }) => {
          const group = panel.group ? groups.get(panel.group) : undefined;
          const controller: ChartGroupController | undefined = group
            ? controllers.get(group.id)
            : undefined;
          return (
            <section
              key={panel.id}
              aria-label={panel.chart.title}
              data-kamod-dashboard-panel={panel.id}
              style={{ minWidth: 0 }}
            >
              <h3>{panel.chart.title}</h3>
              <PreparedChartView
                key={group ? `${group.id}:${group.xScale}` : "standalone"}
                spec={panel.chart}
                data={rows}
                dashboardWidth={minWidth}
                group={
                  controller && group
                    ? {
                        controller,
                        id: panel.id,
                        maxDistance: panel.maxDistance ?? group.maxDistance,
                        zoom: group.zoom ?? false,
                      }
                    : undefined
                }
              />
            </section>
          );
        })}
      </div>
    </section>
  );
};

export const DashboardRenderer = ({
  spec: input,
  datasets,
  limits,
  class: className,
}: DashboardRendererProps) => {
  const parsed = useMemo(() => parseDashboardSpec(input), [input]);
  const prepared = useMemo(
    () => (parsed.ok ? prepareDashboardData(parsed.spec, datasets, limits) : undefined),
    [parsed, datasets, limits],
  );
  if (!parsed.ok)
    return error(parsed.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "));
  if (!prepared?.ok) return error(prepared?.message ?? "Dashboard preparation failed");
  return <DashboardView spec={parsed.spec} panels={prepared.panels} class={className} />;
};
