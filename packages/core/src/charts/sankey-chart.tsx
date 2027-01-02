import { useState } from "preact/hooks";
import { DataTable } from "../accessibility/data-table";
import { Chart, useChartContext } from "../core";
import { layoutSankey, type SankeyLinkInput, type SankeyNodeInput } from "./sankey-layout";

export interface SankeyChartProps {
  nodes: readonly SankeyNodeInput[];
  links: readonly SankeyLinkInput[];
  width?: number;
  height?: number;
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  title?: string;
  description?: string;
}

const nodeFill = (column: number): string => `var(--chart-${(column % 4) + 1})`;
const sankeyMargin = { top: 0, right: 0, bottom: 0, left: 0 };

const SankeyPlot = ({
  nodes,
  links,
  focus,
  onFocus,
}: {
  nodes: readonly SankeyNodeInput[];
  links: readonly SankeyLinkInput[];
  focus: string | null;
  onFocus: (id: string) => void;
}) => {
  const { size } = useChartContext();
  const layout = layoutSankey(nodes, links, size.width, size.height);
  const related = new Set<string>();
  if (focus) {
    for (const link of layout.links) {
      if (link.source === focus || link.target === focus) {
        related.add(link.id);
      }
    }
  }

  return (
    <>
      {layout.links.map((link) => {
        const source = layout.nodes.find((node) => node.id === link.source);
        return (
          <path
            key={link.id}
            data-kamod-sankey-link=""
            data-id={link.id}
            data-source={link.source}
            data-target={link.target}
            data-value={link.value}
            data-width={link.width}
            data-related={focus == null || related.has(link.id) ? "true" : "false"}
            d={link.path}
            fill={nodeFill(source?.column ?? 0)}
          />
        );
      })}
      {layout.nodes.map((node) => (
        <g
          key={node.id}
          data-kamod-sankey-node=""
          data-id={node.id}
          data-inflow={node.inflow}
          data-outflow={node.outflow}
          data-remainder={node.remainder}
          data-focused={focus === node.id ? "true" : "false"}
          tabIndex={0}
          role="button"
          aria-pressed={focus === node.id}
          aria-label={`${node.label}, inflow ${node.inflow}, outflow ${node.outflow}`}
          onClick={() => onFocus(node.id)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onFocus(node.id);
            }
          }}
        >
          <rect
            x={node.x}
            y={node.y}
            width={node.width}
            height={node.height}
            rx={3}
            fill={nodeFill(node.column)}
          />
          <text
            data-kamod-sankey-label=""
            x={node.labelX}
            y={node.labelY}
            text-anchor={node.labelAnchor}
            dominant-baseline="middle"
          >
            {node.label}
          </text>
        </g>
      ))}
    </>
  );
};

export const SankeyChart = ({
  nodes,
  links,
  width = 640,
  height = 360,
  initialWidth,
  responsive = false,
  aspectRatio,
  title = "Sankey",
  description,
}: SankeyChartProps) => {
  const [focus, setFocus] = useState<string | null>(null);
  const layout = layoutSankey(nodes, links, initialWidth ?? width, height);
  const focusedNode = layout.nodes.find((node) => node.id === focus) ?? null;
  const focusSummary = focusedNode
    ? layout.links
        .filter((link) => link.source === focusedNode.id || link.target === focusedNode.id)
        .map((link) => `${link.source} to ${link.target}: ${link.value}`)
        .join("; ")
    : "";

  return (
    <div
      data-kamod-sankey=""
      data-responsive={responsive ? "true" : "false"}
      style={{
        position: "relative",
        display: "grid",
        gap: "0.55rem",
        width: responsive ? "100%" : undefined,
        maxWidth: "100%",
        minWidth: 0,
      }}
    >
      {layout.errors.length > 0 ? (
        <p data-kamod-sankey-error="">{layout.errors.join("; ")}</p>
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
        margin={sankeyMargin}
        title={title}
        description={description}
        role="group"
        tabIndex={nodes.length === 0 ? undefined : 0}
        aria-label={title}
      >
        <SankeyPlot
          nodes={nodes}
          links={links}
          focus={focus}
          onFocus={(id) => setFocus((current) => (current === id ? null : id))}
        />
      </Chart>
      {focusedNode ? (
        <p data-kamod-sankey-focus="">
          {focusedNode.label}
          {focusSummary ? ` · ${focusSummary}` : ""}
        </p>
      ) : (
        <p data-kamod-sankey-focus="" data-empty="true">
          Select a node to highlight its flow.
        </p>
      )}
      <DataTable
        data={links}
        visuallyHidden
        caption={title}
        columns={[
          { id: "source", header: "Source", accessor: (link) => link.source },
          { id: "target", header: "Target", accessor: (link) => link.target },
          { id: "value", header: "Value", accessor: (link) => link.value },
        ]}
      />
    </div>
  );
};
