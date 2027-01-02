import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { DataTable } from "../accessibility/data-table";
import { LineChart } from "../charts/line-chart";
import { useReducedMotion } from "../animation/reduced-motion";
import {
  createDashboardFilterController,
  type DashboardFilterDefinition,
  type DashboardFilterSnapshot,
} from "../dashboard/filters";
import {
  createChartGroup,
  useChartController,
  useChartControllerProps,
  useChartGroupSnapshot,
} from "../runtime";
import {
  INITIAL_SCROLLY_INTENT,
  SCROLLY_CANTONS,
  SCROLLY_STEPS,
  applyScrollyStep,
  applyScrollyUserCanton,
  formatScrollyValue,
  nextScrollyStep,
  prepareScrollyCantonRows,
  prepareScrollySumRows,
  prepareScrollyTable,
  previousScrollyStep,
  resetScrollyIntent,
  scrollyCantonName,
  scrollyView,
  type ScrollyIntent,
  type ScrollyRow,
  type ScrollyStepId,
} from "./scrolly-state";

const REGION_FILTER: DashboardFilterDefinition = {
  id: "region",
  label: "Kanton",
  source: { panel: "ranking", field: "canton" },
  targets: [{ panel: "trend", field: "canton" }],
};

interface ScrollyChartRow {
  readonly year: number;
  readonly total?: number | null;
  readonly ZH?: number | null;
  readonly BE?: number | null;
  readonly TI?: number | null;
}

const SUM_SERIES = [{ id: "total", key: "total", label: "Ladepunkte" }] as const;
const CANTON_SERIES = [
  { id: "ZH", key: "ZH", label: "Zürich" },
  { id: "BE", key: "BE", label: "Bern" },
  { id: "TI", key: "TI", label: "Tessin" },
] as const;

const selectedCanton = (snapshot: DashboardFilterSnapshot): string | null => {
  const filter = snapshot.filters.find((entry) => entry.id === "region");
  return filter?.criteria.type === "eq" ? String(filter.criteria.value) : null;
};

export interface ScrollyChargingStoryProps {
  instanceId?: string;
  rows?: readonly ScrollyRow[];
  /** Compact gallery embed: flow layout, smaller chart, no repeated story chrome. */
  compact?: boolean;
}

export function ScrollyChargingStory({
  instanceId = "scrolly",
  rows = [],
  compact = false,
}: ScrollyChargingStoryProps) {
  const [intent, setIntent] = useState<ScrollyIntent>(INITIAL_SCROLLY_INTENT);
  const [hydrated, setHydrated] = useState(false);
  const [sticky, setSticky] = useState(false);
  const reducedMotion = useReducedMotion();
  const articleRef = useRef<HTMLElement | null>(null);
  const stepRefs = useRef<Partial<Record<ScrollyStepId, HTMLElement | null>>>({});
  const filter = useMemo(() => createDashboardFilterController([REGION_FILTER]), []);
  const group = useMemo(() => createChartGroup({ xScale: "linear", fullDomain: [2024, 2026] }), []);
  const view = scrollyView(intent);
  const sumRows = useMemo(
    () => prepareScrollySumRows(rows, view.userCanton),
    [rows, view.userCanton],
  );
  const cantonRows = useMemo(() => prepareScrollyCantonRows(rows), [rows]);
  const table = useMemo(
    () => prepareScrollyTable(view, sumRows, cantonRows),
    [cantonRows, sumRows, view],
  );
  const chartRows: readonly ScrollyChartRow[] = view.chartMode === "cantons" ? cantonRows : sumRows;
  const yDomain = useMemo((): [number, number] => {
    const values = chartRows.flatMap((row) =>
      view.chartMode === "cantons" ? [row.ZH, row.BE, row.TI] : [row.total],
    );
    const max = values.reduce<number>(
      (current, value) =>
        value != null && Number.isFinite(value) ? Math.max(current, value) : current,
      0,
    );
    return [0, Math.max(10, Math.ceil(max * 1.15))];
  }, [chartRows, view.chartMode]);
  const controller = useChartController<ScrollyChartRow>({ data: chartRows });
  const chart = useChartControllerProps(controller, { xKey: "year", xScale: "linear" });
  const groupSnapshot = useChartGroupSnapshot(group);
  const missing = rows.length === 0;
  const layout = hydrated && sticky ? "sticky" : "flow";

  useEffect(() => () => group.dispose(), [group]);

  useEffect(() => {
    const refresh = () => {
      const canton = selectedCanton(filter.getSnapshot());
      setIntent((current) =>
        current.userCanton === canton ? current : { step: current.step, userCanton: canton },
      );
    };
    const unsubscribe = filter.subscribe(refresh);
    refresh();
    return unsubscribe;
  }, [filter]);

  useEffect(() => {
    setHydrated(true);
    const update = () => {
      const width = articleRef.current?.getBoundingClientRect().width ?? 0;
      const tallEnough = typeof window === "undefined" ? false : window.innerHeight >= 640;
      setSticky(!compact && width >= 640 && tallEnough);
    };
    update();
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(() => update()) : null;
    if (articleRef.current && observer) {
      observer.observe(articleRef.current);
    }
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [compact]);

  useEffect(() => {
    if (view.selectedYear != null) {
      group.select(view.selectedYear, instanceId);
      return;
    }
    group.clearSelection(instanceId);
  }, [group, instanceId, view.selectedYear]);

  useEffect(() => {
    controller.setData(chartRows);
    const year = typeof groupSnapshot.activeX === "number" ? groupSnapshot.activeX : null;
    const index = year == null ? null : chartRows.findIndex((row) => row.year === year);
    if (index != null && index >= 0) {
      controller.select(index, view.highlightCanton);
      return;
    }
    controller.clearSelection();
  }, [chartRows, controller, groupSnapshot.activeX, view.highlightCanton]);

  useEffect(() => {
    if (!hydrated || layout !== "sticky" || typeof IntersectionObserver !== "function") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => right.intersectionRatio - left.intersectionRatio)[0];
        const step = visible?.target.getAttribute("data-scrolly-step") as ScrollyStepId | null;
        if (!step) {
          return;
        }
        setIntent((current) => applyScrollyStep(current, step));
      },
      { root: null, rootMargin: "-35% 0px -35% 0px", threshold: [0.2, 0.5, 0.8] },
    );
    for (const step of SCROLLY_STEPS) {
      const node = stepRefs.current[step.id];
      if (node) {
        observer.observe(node);
      }
    }
    return () => observer.disconnect();
  }, [hydrated, layout]);

  const chooseCanton = (canton: string | null) => {
    if (canton == null) {
      filter.clear();
    } else {
      filter.setFilter("region", { type: "eq", value: canton });
    }
    setIntent((current) => applyScrollyUserCanton(current, canton));
  };

  const resetStory = () => {
    filter.clear();
    setIntent(resetScrollyIntent());
  };

  const valuesLabel = missing
    ? "Keine Daten"
    : view.chartMode === "cantons"
      ? SCROLLY_CANTONS.map((canton) => {
          const row = cantonRows.find((entry) => entry.year === 2026);
          return `${canton.id} ${formatScrollyValue(row?.[canton.id] ?? null)}`;
        }).join(" · ")
      : sumRows.map((row) => `${row.year} ${formatScrollyValue(row.total)}`).join(" · ");

  return (
    <article
      ref={articleRef}
      data-scrolly-story={instanceId}
      data-scrolly-layout={layout}
      data-scrolly-compact={compact ? "true" : "false"}
      data-scrolly-step-active={view.step}
      data-scrolly-user-canton={view.userCanton ?? ""}
      data-scrolly-highlight={view.highlightCanton ?? ""}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          setIntent((current) => nextScrollyStep(current));
        }
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          setIntent((current) => previousScrollyStep(current));
        }
        if (event.key === "Home") {
          event.preventDefault();
          resetStory();
        }
      }}
      style={{ maxWidth: "100%", outline: "none" }}
    >
      <style>
        {`
          [data-scrolly-story="${instanceId}"][data-scrolly-layout="sticky"] {
            display: grid;
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
            gap: 1.5rem;
            align-items: start;
          }
          [data-scrolly-story="${instanceId}"][data-scrolly-layout="sticky"] [data-scrolly-chrome] {
            grid-column: 1 / -1;
          }
          [data-scrolly-story="${instanceId}"][data-scrolly-layout="sticky"] [data-scrolly-chart] {
            position: sticky;
            top: 1rem;
          }
          [data-scrolly-story="${instanceId}"][data-scrolly-layout="sticky"] [data-scrolly-step] {
            min-height: 70vh;
          }
          [data-scrolly-story="${instanceId}"][data-reduced-motion="true"] * {
            transition: none !important;
            animation: none !important;
          }
        `}
      </style>
      <div data-scrolly-chrome="">
        <p data-fictional-note="">Fiktive Testdaten · drei Kantone</p>
        {compact ? null : (
          <>
            <h2>Ladeinfrastruktur in drei Schritten</h2>
            <p data-scrolly-intro="">
              Die Geschichte bleibt vollständig lesbar, auch ohne Scrollsteuerung. Vor, Zurück und
              Zurücksetzen ändern nur den Schritt. Eine bewusste Kantonswahl bleibt erhalten, bis
              Alle oder Zurücksetzen sie aufhebt. Die Hervorhebung beim Kantonsvergleich ist
              temporär.
            </p>
          </>
        )}
        <div data-scrolly-controls="" role="group" aria-label="Schritte">
          <button
            type="button"
            data-scrolly-prev=""
            onClick={() => setIntent((current) => previousScrollyStep(current))}
          >
            Zurück
          </button>
          <button
            type="button"
            data-scrolly-next=""
            onClick={() => setIntent((current) => nextScrollyStep(current))}
          >
            Vor
          </button>
          <button type="button" data-scrolly-reset="" onClick={resetStory}>
            Zurücksetzen
          </button>
          <p data-scrolly-indicator="" aria-live="polite">
            Schritt {view.stepIndex + 1} von {SCROLLY_STEPS.length}:{" "}
            {SCROLLY_STEPS[view.stepIndex]?.title}
          </p>
        </div>
        <div role="group" aria-label="Kanton" data-scrolly-canton-choice="">
          <button
            type="button"
            data-scrolly-canton="all"
            aria-pressed={view.userCanton == null}
            onClick={() => chooseCanton(null)}
          >
            Alle
          </button>
          {SCROLLY_CANTONS.map((canton) => (
            <button
              key={canton.id}
              type="button"
              data-scrolly-canton={canton.id}
              aria-pressed={view.userCanton === canton.id}
              onClick={() => chooseCanton(canton.id)}
            >
              {canton.name}
            </button>
          ))}
        </div>
      </div>
      <div
        data-scrolly-chart=""
        data-scrolly-chart-id={`${instanceId}-line`}
        data-kamod-editorial-filter=""
      >
        {missing ? (
          <p data-scrolly-missing="" role="status">
            Keine Daten
          </p>
        ) : (
          <LineChart
            id={`${instanceId}-line`}
            data={chartRows}
            xKey="year"
            xScale="linear"
            format={{ locale: "de-CH", x: { kind: "year" } }}
            height={compact ? 180 : 280}
            initialWidth={compact ? 320 : 640}
            responsive
            yDomain={yDomain}
            showPoints
            margin={{ top: 16, right: 24, bottom: 28, left: 40 }}
            series={
              view.chartMode === "cantons"
                ? [...CANTON_SERIES]
                : [
                    {
                      ...SUM_SERIES[0],
                      label: view.userCanton ? scrollyCantonName(view.userCanton) : "Alle",
                    },
                  ]
            }
            activeIndex={chart.activeIndex}
            onActiveChange={chart.onActiveChange}
            hiddenSeriesIds={chart.hiddenSeriesIds}
            onHiddenSeriesChange={chart.onHiddenSeriesChange}
            showLegend={view.chartMode === "cantons"}
            title="Ladepunkte"
          />
        )}
        <p data-scrolly-values="">{valuesLabel}</p>
        <p data-scrolly-filter="">
          {view.userCanton ? scrollyCantonName(view.userCanton) : "Alle Kantone"}
        </p>
        {missing || compact ? null : (
          <>
            <div data-scrolly-table={view.step}>
              <DataTable
                data={table.rows}
                columns={table.columns.map((column) => ({
                  id: column.id,
                  header: column.header,
                  accessor: (row: (typeof table.rows)[number]) => row[column.id],
                  format: (value) =>
                    column.id === "year"
                      ? String(value ?? "")
                      : formatScrollyValue(typeof value === "number" ? value : null),
                }))}
                caption={table.caption}
                activeIndex={table.activeIndex}
              />
            </div>
            <div data-scrolly-source="">
              <DataTable
                data={cantonRows}
                columns={[
                  { id: "year", header: "Jahr", accessor: (row) => row.year },
                  {
                    id: "ZH",
                    header: "Zürich",
                    accessor: (row) => row.ZH,
                    format: (value) => formatScrollyValue(typeof value === "number" ? value : null),
                  },
                  {
                    id: "BE",
                    header: "Bern",
                    accessor: (row) => row.BE,
                    format: (value) => formatScrollyValue(typeof value === "number" ? value : null),
                  },
                  {
                    id: "TI",
                    header: "Tessin",
                    accessor: (row) => row.TI,
                    format: (value) => formatScrollyValue(typeof value === "number" ? value : null),
                  },
                ]}
                caption="Fiktive Kantonswerte"
              />
            </div>
          </>
        )}
      </div>
      <div data-scrolly-steps="">
        {SCROLLY_STEPS.map((step) => (
          <section
            key={step.id}
            ref={(node) => {
              stepRefs.current[step.id] = node;
            }}
            data-scrolly-step={step.id}
            aria-current={view.step === step.id ? "step" : undefined}
          >
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
