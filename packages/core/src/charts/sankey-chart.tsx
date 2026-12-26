import { useState } from "preact/hooks";
import { Chart } from "../core";
import { layoutSankey, type SankeyLinkInput, type SankeyNodeInput } from "./sankey-layout";

export interface SankeyChartProps {
  nodes: readonly SankeyNodeInput[];
  links: readonly SankeyLinkInput[];
  width?: number;
  height?: number;
  title?: string;
  description?: string;
}

export const SankeyChart = ({
  nodes,
  links,
  width = 640,
  height = 360,
  title = "Sankey",
  description,
}: SankeyChartProps) => {
  const [focus, setFocus] = useState<string | null>(null);
  const layout = layoutSankey(nodes, links, width, height);
  const related = new Set<string>();
  if (focus) {
    for (const link of layout.links) {
      if (link.source === focus || link.target === focus) {
        related.add(link.id);
      }
    }
  }

  return (
    <div data-kamod-sankey="">
      {layout.errors.length > 0 ? (
        <p data-kamod-sankey-error="">{layout.errors.join("; ")}</p>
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
        {layout.links.map((link) => (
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
            fill="none"
            stroke="var(--chart-2)"
            stroke-width={Math.max(link.value > 0 ? 1 : 0, link.width)}
            opacity={focus == null || related.has(link.id) ? 0.8 : 0.15}
          />
        ))}
        {layout.nodes.map((node) => (
          <g
            key={node.id}
            data-kamod-sankey-node=""
            data-id={node.id}
            data-inflow={node.inflow}
            data-outflow={node.outflow}
            data-remainder={node.remainder}
            data-focused={focus === node.id ? "true" : "false"}
            onClick={() => setFocus(node.id)}
          >
            <rect
              x={node.x}
              y={node.y}
              width={node.width}
              height={node.height}
              fill="var(--chart-4)"
            />
            <text x={node.x} y={node.y - 2}>
              {node.label}
            </text>
          </g>
        ))}
      </Chart>
      {focus ? (
        <p data-kamod-sankey-focus="">
          {layout.links
            .filter((link) => link.source === focus || link.target === focus)
            .map((link) => `${link.source} to ${link.target}: ${link.value}`)
            .join("; ")}
        </p>
      ) : null}
      <table>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Source</th>
            <th>Target</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {links.map((link) => (
            <tr key={link.id}>
              <td>{link.source}</td>
              <td>{link.target}</td>
              <td>{link.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
