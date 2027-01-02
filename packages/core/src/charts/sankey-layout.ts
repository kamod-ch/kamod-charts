export interface SankeyNodeInput {
  id: string;
  label: string;
}

export interface SankeyLinkInput {
  id: string;
  source: string;
  target: string;
  value: number;
}

export interface SankeyLayoutNode {
  id: string;
  label: string;
  column: number;
  x: number;
  y: number;
  width: number;
  height: number;
  inflow: number;
  outflow: number;
  /** inflow − outflow. Missing flow is reported, not invented as a link. */
  remainder: number;
  labelX: number;
  labelY: number;
  labelAnchor: "start" | "middle" | "end";
}

export interface SankeyLayoutLink {
  id: string;
  source: string;
  target: string;
  value: number;
  width: number;
  path: string;
}

export interface SankeyLayout {
  nodes: SankeyLayoutNode[];
  links: SankeyLayoutLink[];
  errors: string[];
}

const hasCycle = (ids: readonly string[], links: readonly SankeyLinkInput[]): boolean => {
  const outgoing = new Map<string, string[]>();
  for (const id of ids) {
    outgoing.set(id, []);
  }
  for (const link of links) {
    outgoing.get(link.source)?.push(link.target);
  }
  const color = new Map<string, number>();
  const walk = (id: string): boolean => {
    color.set(id, 1);
    for (const next of outgoing.get(id) ?? []) {
      const state = color.get(next) ?? 0;
      if (state === 1 || (state === 0 && walk(next))) {
        return true;
      }
    }
    color.set(id, 2);
    return false;
  };
  return ids.some((id) => (color.get(id) ?? 0) === 0 && walk(id));
};

const ribbonPath = (
  x1: number,
  x2: number,
  sourceTop: number,
  sourceBottom: number,
  targetTop: number,
  targetBottom: number,
): string => {
  const mid = (x1 + x2) / 2;
  return `M${x1} ${sourceTop} C${mid} ${sourceTop} ${mid} ${targetTop} ${x2} ${targetTop} L${x2} ${targetBottom} C${mid} ${targetBottom} ${mid} ${sourceBottom} ${x1} ${sourceBottom} Z`;
};

export const layoutSankey = (
  nodeInput: readonly SankeyNodeInput[],
  linkInput: readonly SankeyLinkInput[],
  width: number,
  height: number,
): SankeyLayout => {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const node of nodeInput) {
    if (ids.has(node.id)) {
      errors.push(`Duplicate node ${node.id}`);
    }
    ids.add(node.id);
  }

  const links = linkInput.filter((link) => {
    if (link.source === link.target) {
      errors.push(`Self link ${link.id}`);
      return false;
    }
    if (!ids.has(link.source) || !ids.has(link.target)) {
      errors.push(`Unknown endpoint ${link.id}`);
      return false;
    }
    if (!Number.isFinite(link.value) || link.value < 0) {
      errors.push(`Invalid weight ${link.id}`);
      return false;
    }
    return true;
  });

  if (hasCycle([...ids], links)) {
    errors.push("Cycle detected");
    return { nodes: [], links: [], errors };
  }

  const columnOf = new Map<string, number>();
  const resolveColumn = (id: string): number => {
    const cached = columnOf.get(id);
    if (cached != null) {
      return cached;
    }
    const incoming = links.filter((link) => link.target === id);
    const column =
      incoming.length === 0
        ? 0
        : 1 + Math.max(...incoming.map((link) => resolveColumn(link.source)));
    columnOf.set(id, column);
    return column;
  };
  for (const node of nodeInput) {
    resolveColumn(node.id);
  }

  const columns = new Map<number, SankeyNodeInput[]>();
  for (const node of nodeInput) {
    const column = columnOf.get(node.id) ?? 0;
    const list = columns.get(column) ?? [];
    list.push(node);
    columns.set(column, list);
  }
  for (const list of columns.values()) {
    list.sort((left, right) => left.id.localeCompare(right.id));
  }

  const padLeft = Math.min(44, Math.max(22, width * 0.1));
  const padRight = Math.min(44, Math.max(22, width * 0.1));
  const padTop = Math.min(22, Math.max(16, height * 0.09));
  const padBottom = Math.min(14, Math.max(8, height * 0.05));
  const innerWidth = Math.max(1, width - padLeft - padRight);
  const innerHeight = Math.max(1, height - padTop - padBottom);
  const columnCount = Math.max(1, columns.size);
  const nodeWidth = Math.min(16, Math.max(8, innerWidth / (columnCount * 6)));
  const gapX =
    columnCount === 1 ? 0 : (innerWidth - columnCount * nodeWidth) / Math.max(1, columnCount - 1);
  const nodes: SankeyLayoutNode[] = [];

  for (const [column, list] of [...columns.entries()].sort((left, right) => left[0] - right[0])) {
    const measured = list.map((node) => {
      const inflow = links
        .filter((link) => link.target === node.id)
        .reduce((sum, link) => sum + link.value, 0);
      const outflow = links
        .filter((link) => link.source === node.id)
        .reduce((sum, link) => sum + link.value, 0);
      return { node, inflow, outflow, weight: Math.max(inflow, outflow) };
    });
    const total = measured.reduce((sum, item) => sum + item.weight, 0);
    const gapY = list.length > 1 ? 22 : 10;
    const usable = Math.max(1, innerHeight - gapY * Math.max(0, list.length - 1));
    let y = padTop;
    for (const item of measured) {
      const share = total === 0 ? 1 / list.length : item.weight / total;
      const barHeight = Math.max(total === 0 ? 12 : 4, share * usable);
      const x = padLeft + column * (nodeWidth + gapX);
      const isSource = column === 0;
      nodes.push({
        id: item.node.id,
        label: item.node.label,
        column,
        x,
        y,
        width: nodeWidth,
        height: barHeight,
        inflow: item.inflow,
        outflow: item.outflow,
        remainder: item.inflow - item.outflow,
        labelX: isSource ? x - 8 : x + nodeWidth + 8,
        labelY: Math.min(height - 10, Math.max(10, y + barHeight / 2)),
        labelAnchor: isSource ? "end" : "start",
      });
      y += barHeight + gapY;
    }
  }

  const byId = new Map(nodes.map((node) => [node.id, node]));
  const sourceCursor = new Map<string, number>();
  const targetCursor = new Map<string, number>();
  for (const node of nodes) {
    sourceCursor.set(node.id, node.y);
    targetCursor.set(node.id, node.y);
  }

  const orderedLinks = [...links].sort((left, right) => {
    const leftSource = byId.get(left.source);
    const rightSource = byId.get(right.source);
    const leftTarget = byId.get(left.target);
    const rightTarget = byId.get(right.target);
    return (
      (leftSource?.column ?? 0) - (rightSource?.column ?? 0) ||
      (leftSource?.y ?? 0) - (rightSource?.y ?? 0) ||
      (leftTarget?.y ?? 0) - (rightTarget?.y ?? 0) ||
      left.id.localeCompare(right.id)
    );
  });

  const layoutLinks: SankeyLayoutLink[] = orderedLinks.map((link) => {
    const source = byId.get(link.source);
    const target = byId.get(link.target);
    if (!source || !target) {
      return { ...link, width: 0, path: "" };
    }
    const sourceBasis = Math.max(source.outflow, source.inflow, link.value, 1);
    const targetBasis = Math.max(target.inflow, target.outflow, link.value, 1);
    const sourceWidth = source.height * (link.value / sourceBasis);
    const targetWidth = target.height * (link.value / targetBasis);
    const sourceTop = sourceCursor.get(source.id) ?? source.y;
    const targetTop = targetCursor.get(target.id) ?? target.y;
    sourceCursor.set(source.id, sourceTop + sourceWidth);
    targetCursor.set(target.id, targetTop + targetWidth);
    const thickness = Math.max(sourceWidth, targetWidth);
    if (link.value <= 0 || thickness <= 0) {
      return { ...link, width: 0, path: "" };
    }
    return {
      id: link.id,
      source: link.source,
      target: link.target,
      value: link.value,
      width: thickness,
      path: ribbonPath(
        source.x + source.width,
        target.x,
        sourceTop,
        sourceTop + sourceWidth,
        targetTop,
        targetTop + targetWidth,
      ),
    };
  });

  return { nodes, links: layoutLinks, errors };
};
