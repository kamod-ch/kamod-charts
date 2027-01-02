import type { HierarchyNode } from "../data/hierarchy";

export interface SunburstArc {
  id: string;
  label: string;
  value: number;
  depth: number;
  parentId: string;
  siblingIndex: number;
  start: number;
  end: number;
  sweepDeg: number;
}

const sweepOf = (start: number, end: number): number => ((end - start) * 180) / Math.PI;

/** Splits the parent arc across children in input order. A zero total yields zero sweeps. */
export const layoutSunburst = (
  node: HierarchyNode,
  start = -Math.PI / 2,
  end = (Math.PI * 3) / 2,
  depth = 1,
): SunburstArc[] => {
  const total = node.children.reduce((sum, child) => sum + Math.max(0, child.aggregated), 0);
  const arcs: SunburstArc[] = [];
  let cursor = start;
  node.children.forEach((child, index) => {
    const remaining = end - cursor;
    const share = total === 0 ? 0 : Math.max(0, child.aggregated) / total;
    const sweep =
      index === node.children.length - 1 && total > 0 ? remaining : (end - start) * share;
    const childEnd = cursor + sweep;
    arcs.push({
      id: child.id,
      label: child.label,
      value: child.aggregated,
      depth,
      parentId: node.id,
      siblingIndex: index,
      start: cursor,
      end: childEnd,
      sweepDeg: sweepOf(cursor, childEnd),
    });
    if (child.children.length > 0) {
      arcs.push(...layoutSunburst(child, cursor, childEnd, depth + 1));
    }
    cursor = childEnd;
  });
  return arcs;
};
