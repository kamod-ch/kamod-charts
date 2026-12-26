import { useState } from "preact/hooks";
import { Chart } from "../core";
import {
  buildHierarchy,
  findHierarchyNode,
  hierarchyPath,
  type HierarchyInput,
  type HierarchyNode,
} from "../data/hierarchy";
import { polarPoint } from "../series/polar";
import { layoutSunburst } from "./sunburst-layout";

export interface SunburstChartProps {
  nodes: readonly HierarchyInput[];
  width?: number;
  height?: number;
  title?: string;
  description?: string;
  rootId?: string | null;
  onRootChange?: (id: string | null) => void;
}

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

export const SunburstChart = ({
  nodes,
  width = 360,
  height = 360,
  title = "Sunburst",
  description,
  rootId,
  onRootChange,
}: SunburstChartProps) => {
  const [internalRoot, setInternalRoot] = useState<string | null>(null);
  const [focus, setFocus] = useState(0);
  const activeRoot = rootId === undefined ? internalRoot : rootId;
  const model = buildHierarchy(nodes);
  const focusNode: HierarchyNode | null = activeRoot
    ? findHierarchyNode(model.roots, activeRoot)
    : (model.roots[0] ?? null);
  const arcs = focusNode ? layoutSunburst(focusNode) : [];
  const path = activeRoot ? hierarchyPath(model.roots, activeRoot) : [];
  const cx = width / 2;
  const cy = height / 2;
  const outer = Math.max(0, Math.min(width, height) / 2 - 8);
  const depths = arcs.reduce((max, arc) => Math.max(max, arc.depth), 0);
  const ring = depths === 0 ? outer : outer / depths;
  const setRoot = (id: string | null) => {
    if (rootId === undefined) {
      setInternalRoot(id);
    }
    onRootChange?.(id);
  };

  return (
    <div data-kamod-sunburst="">
      <nav aria-label="Sunburst path">
        <button type="button" onClick={() => setRoot(null)}>
          Back
        </button>
        {path.map((node) => (
          <button key={node.id} type="button" onClick={() => setRoot(node.id)}>
            {node.label}
          </button>
        ))}
      </nav>
      <Chart
        data={nodes}
        width={width}
        height={height}
        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
        title={title}
        description={description}
        role="group"
        tabIndex={nodes.length === 0 ? undefined : 0}
        aria-label={title}
        onKeyDown={(event) => {
          if (arcs.length === 0) {
            return;
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            setFocus((index) => Math.min(arcs.length - 1, index + 1));
          }
          if (event.key === "Enter") {
            const arc = arcs[focus];
            if (arc) {
              setRoot(arc.id);
            }
          }
          if (event.key === "Backspace" || event.key === "Escape") {
            const parent = path[path.length - 2];
            setRoot(parent ? parent.id : null);
          }
        }}
      >
        {arcs.map((arc, index) => {
          const inner = (arc.depth - 1) * ring;
          const arcOuter = arc.depth * ring;
          const label = arc.sweepDeg >= 12 ? arc.label : "";
          const mid = (arc.start + arc.end) / 2;
          const point = polarPoint(cx, cy, (inner + arcOuter) / 2, mid);
          return (
            <g
              key={`${arc.id}-${arc.depth}`}
              data-kamod-sunburst-arc=""
              data-id={arc.id}
              data-label={arc.label}
              data-sweep={arc.sweepDeg}
              data-depth={arc.depth}
              data-active={focus === index ? "true" : "false"}
            >
              <path
                d={arcPath(cx, cy, inner, arcOuter, arc.start, arc.end)}
                fill={`var(--chart-${(arc.depth % 4) + 1})`}
                onClick={() => setRoot(arc.id)}
              >
                <title>{`${arc.label}: ${arc.value}`}</title>
              </path>
              {label ? (
                <text x={point.x} y={point.y}>
                  {label}
                </text>
              ) : null}
            </g>
          );
        })}
      </Chart>
      <ol>
        {arcs.map((arc) => (
          <li key={`${arc.id}-${arc.depth}`} data-label={arc.label}>
            {arc.label}
          </li>
        ))}
      </ol>
    </div>
  );
};
