import { useState } from "preact/hooks";
import { Chart } from "../core";
import {
  buildHierarchy,
  findHierarchyNode,
  hierarchyPath,
  type HierarchyInput,
} from "../data/hierarchy";
import { layoutTreemap } from "./treemap-layout";

export interface TreemapChartProps {
  nodes: readonly HierarchyInput[];
  width?: number;
  height?: number;
  title?: string;
  description?: string;
  rootId?: string | null;
  onRootChange?: (id: string | null) => void;
}

export const TreemapChart = ({
  nodes,
  width = 640,
  height = 360,
  title = "Treemap",
  description,
  rootId,
  onRootChange,
}: TreemapChartProps) => {
  const [internalRoot, setInternalRoot] = useState<string | null>(null);
  const activeRoot = rootId === undefined ? internalRoot : rootId;
  const model = buildHierarchy(nodes);
  const focus = activeRoot ? findHierarchyNode(model.roots, activeRoot) : null;
  const layoutNodes = focus ? [focus] : model.roots;
  const tiles = layoutTreemap(layoutNodes, { x: 0, y: 0, width, height });
  const path = activeRoot ? hierarchyPath(model.roots, activeRoot) : [];
  const setRoot = (id: string | null) => {
    if (rootId === undefined) {
      setInternalRoot(id);
    }
    onRootChange?.(id);
  };

  return (
    <div data-kamod-treemap="">
      <nav aria-label="Treemap path">
        <button type="button" onClick={() => setRoot(null)}>
          All
        </button>
        {path.map((node) => (
          <button key={node.id} type="button" onClick={() => setRoot(node.id)}>
            {node.label}
          </button>
        ))}
      </nav>
      {model.issues.length > 0 ? (
        <p data-kamod-treemap-issues="">{model.issues.map((issue) => issue.message).join("; ")}</p>
      ) : null}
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
      >
        {tiles.map((tile) => (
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
          >
            <rect
              x={tile.x}
              y={tile.y}
              width={tile.width}
              height={tile.height}
              fill={`var(--chart-${(tile.depth % 4) + 1})`}
              stroke="var(--background, white)"
              role="button"
              tabIndex={-1}
              onClick={() => setRoot(tile.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  setRoot(tile.id);
                }
              }}
            >
              <title>{`${tile.label}: ${tile.value}`}</title>
            </rect>
            {tile.width >= 28 && tile.height >= 14 ? (
              <text x={tile.x + 4} y={tile.y + 14}>
                {tile.label}
              </text>
            ) : null}
          </g>
        ))}
      </Chart>
      <ol data-kamod-treemap-list="">
        {tiles.map((tile) => (
          <li key={tile.id}>
            <button type="button" onClick={() => setRoot(tile.id)}>
              {tile.label}: {tile.value}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
};
