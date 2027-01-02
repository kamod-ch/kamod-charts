import { useRef, useState } from "preact/hooks";
import { Chart, useChartContext } from "../core";
import {
  buildHierarchy,
  findHierarchyNode,
  hierarchyPath,
  type HierarchyInput,
  type HierarchyNode,
} from "../data/hierarchy";
import { polarPoint } from "../series/polar";
import { layoutSunburst, type SunburstArc } from "./sunburst-layout";

export interface SunburstChartProps {
  nodes: readonly HierarchyInput[];
  width?: number;
  height?: number;
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  title?: string;
  description?: string;
  rootId?: string | null;
  onRootChange?: (id: string | null) => void;
}

const sunburstMargin = { top: 8, right: 8, bottom: 8, left: 8 };
const sunburstPalette = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
] as const;

const arcPath = (
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  start: number,
  end: number,
): string => {
  if (outer - inner < 1 || end - start <= 0) {
    return "";
  }
  const large = end - start > Math.PI ? 1 : 0;
  const outerStart = polarPoint(cx, cy, outer, start);
  const outerEnd = polarPoint(cx, cy, outer, end);
  const innerEnd = polarPoint(cx, cy, Math.max(inner, 0), end);
  const innerStart = polarPoint(cx, cy, Math.max(inner, 0), start);
  if (inner <= 0) {
    return `M${cx} ${cy} L${outerStart.x} ${outerStart.y} A${outer} ${outer} 0 ${large} 1 ${outerEnd.x} ${outerEnd.y} Z`;
  }
  return `M${outerStart.x} ${outerStart.y} A${outer} ${outer} 0 ${large} 1 ${outerEnd.x} ${outerEnd.y} L${innerEnd.x} ${innerEnd.y} A${inner} ${inner} 0 ${large} 0 ${innerStart.x} ${innerStart.y} Z`;
};

const formatShare = (value: number, total: number): string => {
  if (total <= 0) {
    return "0%";
  }
  return `${Math.round((value / total) * 100)}%`;
};

const sunburstColors = (arcs: readonly SunburstArc[]): Map<string, string> => {
  const colors = new Map<string, string>();
  for (const arc of arcs) {
    if (arc.depth === 1) {
      colors.set(arc.id, sunburstPalette[arc.siblingIndex % sunburstPalette.length]!);
      continue;
    }
    const parent = colors.get(arc.parentId) ?? sunburstPalette[0];
    const weight = 84 - (arc.siblingIndex % 3) * 16;
    colors.set(
      arc.id,
      `color-mix(in oklab, ${parent} ${weight}%, var(--kamod-sunburst-shade, #1a1204))`,
    );
  }
  return colors;
};

const SunburstPlot = ({
  arcs,
  colors,
  focusNode,
  focus,
  engaged,
  onFocus,
  onDrill,
}: {
  arcs: readonly SunburstArc[];
  colors: Map<string, string>;
  focusNode: HierarchyNode | null;
  focus: number;
  engaged: boolean;
  onFocus: (index: number) => void;
  onDrill: (id: string) => void;
}) => {
  const { plotArea } = useChartContext();
  const width = Math.max(plotArea.width, 1);
  const height = Math.max(plotArea.height, 1);
  const cx = width / 2;
  const cy = height / 2;
  const outer = Math.max(0, Math.min(width, height) / 2 - 4);
  const hole = outer < 48 ? 0 : Math.min(outer - 16, Math.max(28, outer * 0.34));
  const depths = arcs.reduce((max, arc) => Math.max(max, arc.depth), 0);
  const ring = depths === 0 ? 0 : Math.max(0, (outer - hole) / depths);
  const total = focusNode?.aggregated ?? 0;

  return (
    <g data-kamod-sunburst-plot="">
      {arcs.map((arc, index) => {
        const inner = hole + (arc.depth - 1) * ring;
        const arcOuter = hole + arc.depth * ring;
        const mid = (arc.start + arc.end) / 2;
        const midRadius = (inner + arcOuter) / 2;
        const point = polarPoint(cx, cy, midRadius, mid);
        const arcLength = midRadius * Math.max(0, arc.end - arc.start);
        const withValue = `${arc.label} ${arc.value}`;
        const labelText =
          arc.sweepDeg >= 28 && arcLength >= withValue.length * 6.8 + 8 ? withValue : arc.label;
        const showLabel =
          arc.sweepDeg >= 14 && arcOuter - inner >= 14 && arcLength >= labelText.length * 6.8 + 4;
        const selected = engaged && focus === index;
        return (
          <g
            key={`${arc.id}-${arc.depth}`}
            data-kamod-sunburst-arc=""
            data-id={arc.id}
            data-label={arc.label}
            data-value={arc.value}
            data-sweep={arc.sweepDeg}
            data-depth={arc.depth}
            data-active={selected ? "true" : "false"}
            onPointerEnter={() => onFocus(index)}
            onClick={() => {
              onFocus(index);
              onDrill(arc.id);
            }}
          >
            <path
              d={arcPath(cx, cy, inner, arcOuter, arc.start, arc.end)}
              fill={colors.get(arc.id) ?? sunburstPalette[0]}
              stroke={selected ? "var(--foreground, currentColor)" : "var(--background, white)"}
              stroke-width={selected ? 2 : 1.5}
            >
              <title>{`${arc.label}: ${arc.value}`}</title>
            </path>
            {showLabel ? (
              <text
                x={point.x}
                y={point.y}
                text-anchor="middle"
                dominant-baseline="middle"
                font-size={12}
                data-kamod-sunburst-label=""
              >
                {labelText}
              </text>
            ) : null}
          </g>
        );
      })}
      <circle
        cx={cx}
        cy={cy}
        r={Math.max(0, hole - 2)}
        fill="var(--background, white)"
        data-kamod-sunburst-center=""
        onClick={() => onDrill("")}
      />
      {focusNode ? (
        <>
          <text
            x={cx}
            y={cy - 8}
            text-anchor="middle"
            font-size={13}
            font-weight={600}
            data-kamod-sunburst-center-label=""
          >
            {focusNode.label}
          </text>
          <text
            x={cx}
            y={cy + 12}
            text-anchor="middle"
            font-size={12}
            data-kamod-sunburst-center-value=""
          >
            {total}
          </text>
        </>
      ) : null}
    </g>
  );
};

export const SunburstChart = ({
  nodes,
  width = 360,
  height = 360,
  initialWidth,
  responsive = false,
  aspectRatio,
  title = "Sunburst",
  description,
  rootId,
  onRootChange,
}: SunburstChartProps) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [internalRoot, setInternalRoot] = useState<string | null>(null);
  const [focus, setFocus] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const activeRoot = rootId === undefined ? internalRoot : rootId;
  const model = buildHierarchy(nodes);
  const focusNode: HierarchyNode | null = activeRoot
    ? findHierarchyNode(model.roots, activeRoot)
    : (model.roots[0] ?? null);
  const arcs = focusNode ? layoutSunburst(focusNode) : [];
  const colors = sunburstColors(arcs);
  const path = activeRoot ? hierarchyPath(model.roots, activeRoot) : [];
  const crumbs = path.length > 0 ? path : focusNode ? [focusNode] : [];
  const focused = arcs[focus];
  const total = focusNode?.aggregated ?? 0;
  const focusChart = () => {
    svgRef.current?.focus();
  };
  const setRoot = (id: string | null) => {
    if (rootId === undefined) {
      setInternalRoot(id);
    }
    onRootChange?.(id);
    setFocus(0);
    setEngaged(false);
    focusChart();
  };
  const drill = (id: string) => {
    if (!id) {
      const parent = path[path.length - 2];
      setRoot(parent ? parent.id : null);
      return;
    }
    const node = findHierarchyNode(model.roots, id);
    if (node && node.children.length > 0) {
      setRoot(id);
    }
  };
  const moveFocus = (index: number) => {
    setEngaged(true);
    setFocus(index);
  };

  return (
    <div
      data-kamod-sunburst=""
      style={{
        display: "grid",
        gap: "0.65rem",
        width: "100%",
        maxWidth: responsive ? "26rem" : undefined,
        minWidth: 0,
        marginInline: responsive ? "auto" : undefined,
      }}
    >
      <nav
        aria-label="Sunburst path"
        data-kamod-sunburst-nav=""
        style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem", alignItems: "center" }}
      >
        <button type="button" onClick={() => setRoot(null)} disabled={!activeRoot}>
          All
        </button>
        {crumbs.map((node, index) => (
          <button
            key={node.id}
            type="button"
            onClick={() => setRoot(index === 0 && !activeRoot ? null : node.id)}
            disabled={index === crumbs.length - 1}
            aria-current={index === crumbs.length - 1 ? "page" : undefined}
          >
            {node.label}
          </button>
        ))}
      </nav>
      <Chart
        data={nodes}
        width={responsive ? undefined : width}
        height={height}
        initialWidth={initialWidth ?? width}
        responsive={responsive}
        aspectRatio={responsive ? (aspectRatio ?? 1) : aspectRatio}
        margin={sunburstMargin}
        title={title}
        description={description ?? "Child angles split the parent arc in input order."}
        role="group"
        tabIndex={nodes.length === 0 ? undefined : 0}
        aria-label={title}
        svgRef={svgRef}
        onKeyDown={(event) => {
          if (arcs.length === 0) {
            return;
          }
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            setEngaged(true);
            setFocus((index) => Math.min(arcs.length - 1, index + 1));
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            setEngaged(true);
            setFocus((index) => Math.max(0, index - 1));
          }
          if (event.key === "Enter") {
            const arc = arcs[focus];
            if (arc) {
              drill(arc.id);
            }
          }
          if (event.key === "Backspace" || event.key === "Escape") {
            const parent = path[path.length - 2];
            setRoot(parent ? parent.id : null);
          }
        }}
      >
        <SunburstPlot
          arcs={arcs}
          colors={colors}
          focusNode={focusNode}
          focus={focus}
          engaged={engaged}
          onFocus={moveFocus}
          onDrill={(id) => {
            focusChart();
            drill(id);
          }}
        />
      </Chart>
      {focused ? (
        <p
          data-kamod-sunburst-status=""
          style={{ margin: 0, fontSize: "0.75rem", lineHeight: 1.35 }}
        >
          {`${focused.label} · ${focused.value} · ${formatShare(focused.value, total)}`}
        </p>
      ) : null}
      <ol
        data-kamod-sunburst-list=""
        style={{
          display: "grid",
          gap: "0.3rem",
          margin: 0,
          padding: 0,
          listStyle: "none",
          fontSize: "0.75rem",
        }}
      >
        {arcs.map((arc) => (
          <li
            key={`${arc.id}-${arc.depth}`}
            data-label={arc.label}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "0.75rem",
              paddingLeft: `${(arc.depth - 1) * 0.85}rem`,
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
              <span
                aria-hidden="true"
                data-kamod-sunburst-swatch=""
                style={{
                  width: "0.55rem",
                  height: "0.55rem",
                  borderRadius: "999px",
                  background: colors.get(arc.id) ?? sunburstPalette[0],
                  flex: "0 0 auto",
                }}
              />
              {arc.label}
            </span>
            <span>
              {arc.value} · {formatShare(arc.value, total)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};
