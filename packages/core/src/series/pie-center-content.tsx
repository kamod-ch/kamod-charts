import type { ComponentChildren, VNode } from "preact";

const SVG_CENTER_TAGS = new Set(["circle", "g", "path", "rect", "svg", "text", "tspan"]);

const isVNode = (value: ComponentChildren): value is VNode<unknown> =>
  value != null && typeof value === "object" && "type" in value;

const isSvgCenterNode = (value: ComponentChildren): boolean => {
  if (value == null || typeof value === "boolean") {
    return true;
  }
  if (typeof value === "string" || typeof value === "number") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.every((entry) => isSvgCenterNode(entry));
  }
  if (isVNode(value) && typeof value.type === "string") {
    return SVG_CENTER_TAGS.has(value.type);
  }
  return false;
};

export const PieCenterContent = ({
  content,
  transform,
  innerRadius,
}: {
  content?: ComponentChildren;
  transform?: string;
  innerRadius: number;
}) => {
  if (content == null || content === false) {
    return null;
  }

  if (typeof content === "string" || typeof content === "number") {
    return (
      <g transform={transform} data-kamod-chart-pie-center="">
        <text text-anchor="middle" dominant-baseline="middle">
          {String(content)}
        </text>
      </g>
    );
  }

  if (isSvgCenterNode(content)) {
    return (
      <g transform={transform} data-kamod-chart-pie-center="">
        {content}
      </g>
    );
  }

  const hole = Math.max(48, innerRadius * 2 - 6);
  return (
    <g transform={transform} data-kamod-chart-pie-center="">
      <foreignObject x={-hole / 2} y={-hole / 2} width={hole} height={hole}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            height: "100%",
            textAlign: "center",
            lineHeight: 1.15,
          }}
        >
          {content}
        </div>
      </foreignObject>
    </g>
  );
};
