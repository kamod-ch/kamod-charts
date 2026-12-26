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

  const columnCount = Math.max(1, columns.size);
  const nodeWidth = Math.min(24, Math.max(8, width / (columnCount * 4)));
  const gapX =
    columnCount === 1 ? 0 : (width - columnCount * nodeWidth) / Math.max(1, columnCount - 1);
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
    const gapY = 8;
    const usable = Math.max(1, height - gapY * Math.max(0, list.length - 1));
    let y = 0;
    for (const item of measured) {
      const share = total === 0 ? 1 / list.length : item.weight / total;
      const barHeight = Math.max(total === 0 ? 12 : 4, share * usable);
      nodes.push({
        id: item.node.id,
        label: item.node.label,
        column,
        x: column * (nodeWidth + gapX),
        y,
        width: nodeWidth,
        height: barHeight,
        inflow: item.inflow,
        outflow: item.outflow,
        remainder: item.inflow - item.outflow,
      });
      y += barHeight + gapY;
    }
  }

  const byId = new Map(nodes.map((node) => [node.id, node]));
  const layoutLinks: SankeyLayoutLink[] = links.map((link) => {
    const source = byId.get(link.source);
    const target = byId.get(link.target);
    if (!source || !target) {
      return { ...link, width: 0, path: "" };
    }
    const basis = Math.max(source.outflow, source.inflow, link.value, 1);
    const stroke = source.height * (link.value / basis);
    const x1 = source.x + source.width;
    const x2 = target.x;
    const y1 = source.y + source.height / 2;
    const y2 = target.y + target.height / 2;
    const mid = (x1 + x2) / 2;
    return {
      id: link.id,
      source: link.source,
      target: link.target,
      value: link.value,
      width: stroke,
      path: `M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`,
    };
  });

  return { nodes, links: layoutLinks, errors };
};
