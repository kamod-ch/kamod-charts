export interface HierarchyInput {
  id: string;
  label: string;
  value?: number | null;
  children?: readonly HierarchyInput[];
}

export interface HierarchyIssue {
  id: string;
  code: "duplicate-id" | "cycle" | "negative" | "missing-value";
  message: string;
}

export interface HierarchyNode {
  id: string;
  label: string;
  leafValue: number | null;
  aggregated: number;
  invalid: boolean;
  children: HierarchyNode[];
}

export interface HierarchyModel {
  roots: HierarchyNode[];
  issues: HierarchyIssue[];
}

const visit = (
  node: HierarchyInput,
  stack: Set<HierarchyInput>,
  seenIds: Set<string>,
  issues: HierarchyIssue[],
): HierarchyNode => {
  if (stack.has(node)) {
    issues.push({ id: node.id, code: "cycle", message: `Cycle at ${node.id}` });
    return {
      id: node.id,
      label: node.label,
      leafValue: null,
      aggregated: 0,
      invalid: true,
      children: [],
    };
  }
  if (seenIds.has(node.id)) {
    issues.push({
      id: node.id,
      code: "duplicate-id",
      message: `Duplicate id ${node.id}`,
    });
  }
  seenIds.add(node.id);
  stack.add(node);
  const children = (node.children ?? []).map((child) => visit(child, stack, seenIds, issues));
  stack.delete(node);

  let aggregated = 0;
  let invalid = children.some((child) => child.invalid);
  let leafValue: number | null = null;
  if (children.length > 0) {
    aggregated = children.reduce((sum, child) => sum + child.aggregated, 0);
  } else if (typeof node.value !== "number" || !Number.isFinite(node.value)) {
    issues.push({
      id: node.id,
      code: "missing-value",
      message: `Missing value ${node.id}`,
    });
    invalid = true;
  } else if (node.value < 0) {
    issues.push({ id: node.id, code: "negative", message: `Negative size ${node.id}` });
    leafValue = node.value;
    invalid = true;
  } else {
    leafValue = node.value;
    aggregated = node.value;
  }

  return { id: node.id, label: node.label, leafValue, aggregated, invalid, children };
};

/** Copies the tree. Parent values are ignored when children exist, so leaves are not counted twice. */
export const buildHierarchy = (input: readonly HierarchyInput[]): HierarchyModel => {
  const issues: HierarchyIssue[] = [];
  const roots = input.map((node) => visit(node, new Set(), new Set(), issues));
  return { roots, issues };
};

export const findHierarchyNode = (
  nodes: readonly HierarchyNode[],
  id: string,
): HierarchyNode | null => {
  for (const node of nodes) {
    if (node.id === id) {
      return node;
    }
    const child = findHierarchyNode(node.children, id);
    if (child) {
      return child;
    }
  }
  return null;
};

export const hierarchyPath = (nodes: readonly HierarchyNode[], id: string): HierarchyNode[] => {
  const walk = (
    current: readonly HierarchyNode[],
    trail: HierarchyNode[],
  ): HierarchyNode[] | null => {
    for (const node of current) {
      const next = [...trail, node];
      if (node.id === id) {
        return next;
      }
      const child = walk(node.children, next);
      if (child) {
        return child;
      }
    }
    return null;
  };
  return walk(nodes, []) ?? [];
};
