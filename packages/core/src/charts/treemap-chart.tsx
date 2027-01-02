import { useRef, useState } from "preact/hooks";
import { Chart, useChartContext } from "../core";
import {
  buildHierarchy,
  findHierarchyNode,
  hierarchyPath,
  type HierarchyInput,
  type HierarchyNode,
} from "../data/hierarchy";
import { layoutTreemap, type TreemapTile } from "./treemap-layout";

export interface TreemapChartProps {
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

const treemapPalette = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
] as const;

const formatShare = (value: number, total: number): string => {
  if (total <= 0) {
    return "0%";
  }
  return `${Math.round((value / total) * 100)}%`;
};

const TreemapPlot = ({
  layoutNodes,
  focus,
  engaged,
  onFocus,
  onDrill,
}: {
  layoutNodes: readonly HierarchyNode[];
  focus: number;
  engaged: boolean;
  onFocus: (index: number) => void;
  onDrill: (id: string) => void;
}) => {
  const { plotArea } = useChartContext();
  const tiles = layoutTreemap(layoutNodes, {
    x: 0,
    y: 0,
    width: Math.max(plotArea.width, 1),
    height: Math.max(plotArea.height, 1),
  });

  return (
    <g data-kamod-treemap-plot="">
      {tiles.map((tile, index) => {
        const selected = engaged && focus === index;
        const showLabel = tile.width >= 36 && tile.height >= 16;
        const showValue = tile.width >= 44 && tile.height >= 32;
        return (
          <g
            key={tile.id}
            data-kamod-treemap-tile=""
            data-id={tile.id}
            data-label={tile.label}
            data-value={tile.value}
            data-area={tile.width * tile.height}
            data-x={tile.x}
            data-y={tile.y}
            data-width={tile.width}
            data-height={tile.height}
            data-active={selected ? "true" : "false"}
            onPointerEnter={() => onFocus(index)}
            onClick={() => {
              onFocus(index);
              onDrill(tile.id);
            }}
          >
            <rect
              x={tile.x}
              y={tile.y}
              width={tile.width}
              height={tile.height}
              fill={treemapPalette[index % treemapPalette.length]}
              stroke={selected ? "var(--foreground, currentColor)" : "var(--background, white)"}
              stroke-width={selected ? 2 : 1.5}
              role="button"
              tabIndex={-1}
            >
              <title>{`${tile.label}: ${tile.value}`}</title>
            </rect>
            {showLabel ? (
              <text x={tile.x + 6} y={tile.y + 16} font-size={12} data-kamod-treemap-label="">
                {tile.label}
              </text>
            ) : null}
            {showValue ? (
              <text x={tile.x + 6} y={tile.y + 32} font-size={11} data-kamod-treemap-value="">
                {tile.value}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
};

export const TreemapChart = ({
  nodes,
  width = 640,
  height = 280,
  initialWidth,
  responsive = false,
  aspectRatio,
  title = "Treemap",
  description,
  rootId,
  onRootChange,
}: TreemapChartProps) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [internalRoot, setInternalRoot] = useState<string | null>(null);
  const [focus, setFocus] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const activeRoot = rootId === undefined ? internalRoot : rootId;
  const model = buildHierarchy(nodes);
  const focusNode: HierarchyNode | null = activeRoot
    ? findHierarchyNode(model.roots, activeRoot)
    : (model.roots[0] ?? null);
  const layoutNodes = focusNode ? [focusNode] : model.roots;
  const path = activeRoot ? hierarchyPath(model.roots, activeRoot) : [];
  const crumbs = path.length > 0 ? path : focusNode ? [focusNode] : [];
  const previewTiles = layoutTreemap(layoutNodes, { x: 0, y: 0, width, height });
  const focused = previewTiles[focus];
  const total = focusNode?.aggregated ?? previewTiles.reduce((sum, tile) => sum + tile.value, 0);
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
      data-kamod-treemap=""
      style={{
        display: "grid",
        gap: "0.65rem",
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
      }}
    >
      <nav
        aria-label="Treemap path"
        data-kamod-treemap-nav=""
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
      {model.issues.length > 0 ? (
        <p data-kamod-treemap-issues="" style={{ margin: 0, fontSize: "0.75rem" }}>
          {model.issues.map((issue) => issue.message).join("; ")}
        </p>
      ) : null}
      <Chart
        data={nodes}
        width={responsive ? undefined : width}
        height={height}
        initialWidth={initialWidth ?? width}
        responsive={responsive}
        aspectRatio={
          responsive ? (aspectRatio ?? (initialWidth ?? width) / Math.max(height, 1)) : aspectRatio
        }
        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
        title={title}
        description={
          description ?? "Leaf values are summed once. Area follows the aggregated size."
        }
        role="group"
        tabIndex={nodes.length === 0 ? undefined : 0}
        aria-label={title}
        svgRef={svgRef}
        onKeyDown={(event) => {
          if (previewTiles.length === 0) {
            return;
          }
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            setEngaged(true);
            setFocus((index) => Math.min(previewTiles.length - 1, index + 1));
          }
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            setEngaged(true);
            setFocus((index) => Math.max(0, index - 1));
          }
          if (event.key === "Enter") {
            const tile = previewTiles[focus];
            if (tile) {
              drill(tile.id);
            }
          }
          if (event.key === "Backspace" || event.key === "Escape") {
            const parent = path[path.length - 2];
            setRoot(parent ? parent.id : null);
          }
        }}
      >
        <TreemapPlot
          layoutNodes={layoutNodes}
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
          data-kamod-treemap-status=""
          style={{ margin: 0, fontSize: "0.75rem", lineHeight: 1.35 }}
        >
          {`${focused.label} · ${focused.value} · ${formatShare(focused.value, total)}`}
        </p>
      ) : null}
      <ol
        data-kamod-treemap-list=""
        style={{
          display: "grid",
          gap: "0.3rem",
          margin: 0,
          padding: 0,
          listStyle: "none",
          fontSize: "0.75rem",
        }}
      >
        {previewTiles.map((tile: TreemapTile, index) => (
          <li
            key={tile.id}
            style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem" }}
          >
            <button
              type="button"
              onClick={() => {
                moveFocus(index);
                drill(tile.id);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                border: 0,
                background: "transparent",
                color: "inherit",
                padding: 0,
                font: "inherit",
                cursor: "pointer",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: "0.55rem",
                  height: "0.55rem",
                  borderRadius: "999px",
                  background: treemapPalette[index % treemapPalette.length],
                  flex: "0 0 auto",
                }}
              />
              {tile.label}
            </button>
            <span>
              {tile.value} · {formatShare(tile.value, total)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};
