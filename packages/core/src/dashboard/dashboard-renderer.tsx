import { useEffect, useMemo, useState } from "preact/hooks";
import { readChartField } from "../data/dataset";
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
import {
  createDashboardFilterController,
  resolveDashboardFilterSelection,
  type DashboardFilterController,
  type DashboardFilterDefinition,
  type DashboardFilterSnapshot,
  type DashboardFilterCriteria,
} from "./filters";

export interface DashboardRendererProps {
  spec: unknown;
  datasets: DashboardDatasets;
  limits?: DashboardLimits;
  class?: string;
  /** Optional caller-owned controller; its IDs must match the spec. */
  filterController?: DashboardFilterController;
  /** Called after a dashboard user action changes filters. Host mutations use controller.subscribe. */
  onFiltersChange?: (snapshot: DashboardFilterSnapshot) => void;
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

const displayCriteria = (criteria: DashboardFilterCriteria): string => {
  const display = (value: string | number | boolean | null) => JSON.stringify(value);
  if (criteria.type === "eq") return display(criteria.value);
  if (criteria.type === "in") return criteria.values.map(display).join(", ");
  const format = (n: number) => (criteria.scale === "time" ? new Date(n).toISOString() : String(n));
  return `${format(criteria.min)} – ${format(criteria.max)}`;
};

const buttonStyle = { border: "1px solid currentColor", borderRadius: "4px", padding: "4px 8px" };
const DashboardPanelView = ({
  prepared,
  definition,
  group,
  controller,
  minWidth,
  select,
  filterEnabled,
}: {
  prepared: PreparedDashboardPanel;
  definition?: DashboardFilterDefinition;
  group?: NonNullable<DashboardSpec["groups"]>[number];
  controller?: ChartGroupController;
  minWidth: number;
  select: (
    definition: DashboardFilterDefinition,
    prepared: PreparedDashboardPanel,
    index: number,
  ) => void;
  filterEnabled: boolean;
}) => {
  const { panel, rows } = prepared;
  const [inspected, setInspected] = useState<{ prepared: PreparedDashboardPanel; index: number }>();
  const explicit = !!definition && ["line", "area", "scatter"].includes(panel.chart.type);
  const index = inspected?.prepared === prepared ? inspected.index : undefined;
  const inspectedRow = index == null ? undefined : rows[index];
  const inspectedValue =
    inspectedRow && "x" in panel.chart
      ? readChartField(inspectedRow, panel.chart.x.field)
      : undefined;
  const pointLabel =
    typeof inspectedValue === "string" || typeof inspectedValue === "number"
      ? String(inspectedValue).slice(0, 128)
      : inspectedValue instanceof Date && Number.isFinite(inspectedValue.getTime())
        ? inspectedValue.toISOString()
        : undefined;
  return (
    <section
      aria-label={panel.chart.title}
      data-kamod-dashboard-panel={panel.id}
      data-kamod-dashboard-row-count={filterEnabled ? rows.length : undefined}
      style={{ minWidth: 0 }}
    >
      <h3>{panel.chart.title}</h3>
      {definition && (
        <p>
          {explicit
            ? `Inspect a point using the pointer or arrow keys, then apply it to filter by ${definition.label}.`
            : `Select a mark by click or keyboard (Enter/Space) to filter by ${definition.label}.`}
        </p>
      )}
      <PreparedChartView
        key={group ? `${group.id}:${group.xScale}` : "standalone"}
        spec={panel.chart}
        data={rows}
        dashboardWidth={minWidth}
        onSelectIndex={definition && !explicit ? (i) => select(definition, prepared, i) : undefined}
        onInspectIndex={
          explicit
            ? (i) =>
                setInspected((old) =>
                  old?.prepared === prepared && old.index === i ? old : { prepared, index: i },
                )
            : undefined
        }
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
      {explicit && definition && (
        <button
          type="button"
          style={buttonStyle}
          disabled={index == null || index < 0 || index >= rows.length}
          onClick={() => {
            if (index != null) select(definition, prepared, index);
          }}
        >
          {index == null
            ? "Apply inspected point"
            : `Apply inspected point (${pointLabel ?? `row ${index + 1}`})`}
        </button>
      )}
    </section>
  );
};

const DashboardView = ({
  spec,
  panels,
  class: className,
  snapshot,
  filterController,
  datasets,
  onFiltersChange,
}: {
  spec: DashboardSpec;
  panels: readonly PreparedDashboardPanel[];
  class?: string;
  snapshot: DashboardFilterSnapshot;
  filterController: DashboardFilterController;
  datasets: DashboardDatasets;
  onFiltersChange?: DashboardRendererProps["onFiltersChange"];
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
  const [selectionError, setSelectionError] = useState<string>();
  const change = (action: () => void) => {
    const before = filterController.getSnapshot();
    try {
      action();
      setSelectionError(undefined);
    } catch (cause) {
      setSelectionError(cause instanceof Error ? cause.message : "Filter selection failed");
      return;
    }
    const after = filterController.getSnapshot();
    if (before !== after) onFiltersChange?.(after);
  };
  const select = (
    definition: DashboardFilterDefinition,
    prepared: PreparedDashboardPanel,
    index: number,
  ) =>
    change(() =>
      filterController.toggleFilter(
        definition.id,
        resolveDashboardFilterSelection(
          definition,
          prepared,
          datasets[prepared.panel.chart.dataset]!,
          index,
        ),
      ),
    );
  const columns = spec.layout?.columns ?? 2;
  const minWidth = spec.layout?.minColumnWidth ?? 320;
  const gap = spec.layout?.gap ?? 16;
  return (
    <section aria-label={spec.title} class={className} data-kamod-dashboard="">
      <h2>{spec.title}</h2>
      {spec.description && <p>{spec.description}</p>}
      {!!spec.filters?.length && (
        <div
          data-kamod-dashboard-filters=""
          style={{
            display: "grid",
            gap: "8px",
            justifyItems: "start",
            marginBottom: "16px",
            overflowWrap: "anywhere",
          }}
        >
          <p role="status">
            {snapshot.filters.length
              ? `${snapshot.filters.length} active filters`
              : "No active filters"}
          </p>
          {snapshot.filters.map(({ id, criteria }) => {
            const label = spec.filters!.find((d) => d.id === id)!.label;
            return (
              <div key={id} data-kamod-dashboard-filter={id}>
                <span>
                  {label}: {displayCriteria(criteria)}
                </span>{" "}
                <button
                  type="button"
                  style={buttonStyle}
                  onClick={() => change(() => filterController.clearFilter(id))}
                  aria-label={`Clear ${label} filter`}
                >
                  Clear
                </button>
              </div>
            );
          })}
          {!!snapshot.filters.length && (
            <button
              type="button"
              style={buttonStyle}
              onClick={() => change(() => filterController.clear())}
            >
              Clear all filters
            </button>
          )}
          {selectionError && <p role="alert">{selectionError}</p>}
        </div>
      )}
      <div
        style={{
          display: "grid",
          gap: `${gap}px`,
          minWidth: 0,
          gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, max(${minWidth}px, calc((100% - ${gap * (columns - 1)}px) / ${columns}))), 1fr))`,
        }}
      >
        {panels.map((prepared) => {
          const { panel } = prepared;
          const group = panel.group ? groups.get(panel.group) : undefined;
          return (
            <DashboardPanelView
              key={panel.id}
              prepared={prepared}
              definition={spec.filters?.find((d) => d.source?.panel === panel.id)}
              group={group}
              controller={group ? controllers.get(group.id) : undefined}
              minWidth={minWidth}
              select={select}
              filterEnabled={!!spec.filters?.length}
            />
          );
        })}
      </div>
    </section>
  );
};

const ValidDashboard = ({
  spec,
  datasets,
  limits,
  class: className,
  filterController: external,
  onFiltersChange,
}: Omit<DashboardRendererProps, "spec"> & { spec: DashboardSpec }) => {
  const internal = useMemo(() => createDashboardFilterController(spec.filters ?? []), [spec]);
  const controller = external ?? internal;
  const [observed, setObserved] = useState(() => ({
    controller,
    snapshot: controller.getSnapshot(),
  }));
  useEffect(() => {
    const refresh = () => setObserved({ controller, snapshot: controller.getSnapshot() });
    const unsubscribe = controller.subscribe(refresh);
    refresh();
    return unsubscribe;
  }, [controller]);
  const snapshot =
    observed.controller === controller ? observed.snapshot : controller.getSnapshot();
  const ids = spec.filters?.map((d) => d.id) ?? [];
  const compatible =
    controller.filterIds.length === ids.length &&
    ids.every((id) => controller.filterIds.includes(id));
  const prepared = useMemo(
    () => (compatible ? prepareDashboardData(spec, datasets, limits, snapshot.filters) : undefined),
    [spec, datasets, limits, snapshot, compatible],
  );
  if (!compatible) return error("Dashboard filter controller IDs must match the spec");
  if (!prepared?.ok) return error(prepared?.message ?? "Dashboard preparation failed");
  return (
    <DashboardView
      spec={spec}
      panels={prepared.panels}
      class={className}
      snapshot={snapshot}
      filterController={controller}
      datasets={datasets}
      onFiltersChange={onFiltersChange}
    />
  );
};

export const DashboardRenderer = ({ spec: input, ...props }: DashboardRendererProps) => {
  const parsed = useMemo(() => parseDashboardSpec(input), [input]);
  if (!parsed.ok)
    return error(parsed.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "));
  return <ValidDashboard spec={parsed.spec} {...props} />;
};
