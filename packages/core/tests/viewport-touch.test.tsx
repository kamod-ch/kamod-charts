import { fireEvent, render } from "./testing-library";
import { describe, expect, it, vi } from "vitest";
import { LineChart } from "../src";

const data = [
  { date: new Date("2026-01-01T00:00:00.000Z"), revenue: 10 },
  { date: new Date("2026-01-02T00:00:00.000Z"), revenue: 20 },
  { date: new Date("2026-01-03T00:00:00.000Z"), revenue: 12 },
];

const chart = (interaction: boolean) => (
  <LineChart
    data={data}
    xKey="date"
    xScale="time"
    series={[{ key: "revenue", id: "revenue" }]}
    width={640}
    height={320}
    xViewportInteraction={interaction ? { wheelZoom: "modifier" } : undefined}
  />
);

const surfaceOf = (container: ParentNode) => {
  const surface = container.querySelector<SVGSVGElement>("[data-kamod-chart-surface]");
  if (!surface) {
    throw new Error("expected chart surface");
  }
  Object.defineProperty(surface, "getBoundingClientRect", {
    configurable: true,
    value: () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 640,
      bottom: 320,
      width: 640,
      height: 320,
      toJSON: () => ({}),
    }),
  });
  surface.setPointerCapture = vi.fn();
  surface.hasPointerCapture = () => false;
  surface.releasePointerCapture = vi.fn();
  return surface;
};

describe("touch viewport gestures", () => {
  it("lets a vertical touch pass and arms a pan only for a horizontal touch", () => {
    const { container } = render(chart(true));
    const surface = surfaceOf(container);
    expect(surface.style.touchAction).toBe("pan-y");

    fireEvent.pointerDown(surface, {
      pointerId: 1,
      pointerType: "touch",
      button: 0,
      clientX: 200,
      clientY: 120,
    });
    fireEvent.pointerMove(surface, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 204,
      clientY: 180,
    });
    expect(surface.hasAttribute("data-kamod-chart-viewport-panning")).toBe(false);
    expect(surface.setPointerCapture).not.toHaveBeenCalled();

    fireEvent.pointerDown(surface, {
      pointerId: 2,
      pointerType: "touch",
      button: 0,
      clientX: 200,
      clientY: 120,
    });
    fireEvent.pointerMove(surface, {
      pointerId: 2,
      pointerType: "touch",
      clientX: 260,
      clientY: 124,
    });
    expect(surface.hasAttribute("data-kamod-chart-viewport-panning")).toBe(true);
    expect(surface.setPointerCapture).toHaveBeenCalledWith(2);
  });

  it("does not capture a touch when viewport interaction is off", () => {
    const { container } = render(chart(false));
    const surface = surfaceOf(container);
    expect(surface.style.touchAction).toBe("pan-y");
    expect(surface.hasAttribute("data-kamod-chart-viewport-interactive")).toBe(false);
    fireEvent.pointerDown(surface, {
      pointerId: 1,
      pointerType: "touch",
      button: 0,
      clientX: 200,
      clientY: 120,
    });
    fireEvent.pointerMove(surface, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 280,
      clientY: 120,
    });
    expect(surface.setPointerCapture).not.toHaveBeenCalled();
  });

  it("captures a mouse pointer immediately when interaction is enabled", () => {
    const { container } = render(chart(true));
    const surface = surfaceOf(container);
    fireEvent.pointerDown(surface, {
      pointerId: 4,
      pointerType: "mouse",
      button: 0,
      clientX: 200,
      clientY: 120,
    });
    expect(surface.setPointerCapture).toHaveBeenCalledWith(4);
    expect(surface.hasAttribute("data-kamod-chart-viewport-panning")).toBe(true);
  });
});
