import type { HierarchyNode } from "../data/hierarchy";

export interface TreemapBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TreemapTile extends TreemapBounds {
  id: string;
  label: string;
  value: number;
  depth: number;
}

const layoutChildren = (
  nodes: readonly HierarchyNode[],
  bounds: TreemapBounds,
  depth: number,
): TreemapTile[] => {
  const total = nodes.reduce((sum, node) => sum + Math.max(0, node.aggregated), 0);
  const horizontal = depth % 2 === 0;
  const span = horizontal ? bounds.width : bounds.height;
  let cursor = horizontal ? bounds.x : bounds.y;
  const tiles: TreemapTile[] = [];

  nodes.forEach((node, index) => {
    const share = total === 0 ? 0 : Math.max(0, node.aggregated) / total;
    const size =
      index === nodes.length - 1 && total > 0
        ? (horizontal ? bounds.x + bounds.width : bounds.y + bounds.height) - cursor
        : share * span;
    const rect: TreemapBounds = horizontal
      ? { x: cursor, y: bounds.y, width: Math.max(0, size), height: bounds.height }
      : { x: bounds.x, y: cursor, width: bounds.width, height: Math.max(0, size) };
    cursor += size;
    if (node.children.length > 0 && node.aggregated > 0) {
      tiles.push(...layoutChildren(node.children, rect, depth + 1));
      return;
    }
    tiles.push({
      ...rect,
      id: node.id,
      label: node.label,
      value: node.aggregated,
      depth,
    });
  });

  return tiles;
};

/** Slice-and-dice layout. Child order follows the hierarchy input. */
export const layoutTreemap = (
  nodes: readonly HierarchyNode[],
  bounds: TreemapBounds,
): TreemapTile[] => {
  if (nodes.length === 0) {
    return [];
  }
  if (nodes.length === 1 && nodes[0]!.children.length > 0) {
    return layoutChildren(nodes[0]!.children, bounds, 0);
  }
  return layoutChildren(nodes, bounds, 0);
};
