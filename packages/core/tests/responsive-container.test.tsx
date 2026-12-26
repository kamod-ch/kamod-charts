import { act, render, waitFor } from "./testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Chart } from "../src/core";

class ResizeObserverMock implements ResizeObserver {
  static instances: ResizeObserverMock[] = [];

  readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    ResizeObserverMock.instances.push(this);
  }

  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn(() => []);

  emit(width: number): void {
    this.callback(
      [
        {
          contentRect: {
            width,
            height: 200,
            x: 0,
            y: 0,
            top: 0,
            right: width,
            bottom: 200,
            left: 0,
          },
        } as ResizeObserverEntry,
      ],
      this,
    );
  }
}

describe("responsive Chart", () => {
  const originalResizeObserver = globalThis.ResizeObserver;
  const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
  const originalCancelAnimationFrame = globalThis.cancelAnimationFrame;

  afterEach(() => {
    globalThis.ResizeObserver = originalResizeObserver;
    globalThis.requestAnimationFrame = originalRequestAnimationFrame;
    globalThis.cancelAnimationFrame = originalCancelAnimationFrame;
    ResizeObserverMock.instances = [];
  });

  it("measures responsive width after mount without changing initial markup contract", async () => {
    globalThis.ResizeObserver = ResizeObserverMock;
    globalThis.requestAnimationFrame = (callback: FrameRequestCallback): number => {
      callback(0);
      return 1;
    };
    globalThis.cancelAnimationFrame = vi.fn();

    const { container } = render(
      <Chart data={[{ value: 1 }]} height={180} initialWidth={320} responsive />,
    );
    const svg = () => container.querySelector("svg");

    expect(svg()?.getAttribute("width")).toBe("320");
    expect(ResizeObserverMock.instances).toHaveLength(1);

    act(() => {
      ResizeObserverMock.instances[0]?.emit(512);
    });

    await waitFor(() => {
      expect(svg()?.getAttribute("width")).toBe("512");
    });
  });

  it("does not require ResizeObserver", () => {
    globalThis.ResizeObserver = undefined as unknown as typeof ResizeObserver;

    const { container } = render(<Chart data={[]} height={180} initialWidth={300} responsive />);

    expect(container.querySelector("svg")?.getAttribute("width")).toBe("300");
  });
});

describe("responsive hidden containers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    ResizeObserverMock.instances = [];
  });

  it("retains the last measurable width in a hidden tab and recovers", () => {
    vi.stubGlobal("ResizeObserver", ResizeObserverMock);
    const { container } = render(<Chart data={[{ value: 1 }]} initialWidth={320} responsive />);
    const observer = ResizeObserverMock.instances[0]!;
    const width = () => container.querySelector("svg")?.getAttribute("width");
    act(() => observer.emit(0));
    expect(width()).toBe("320");
    act(() => observer.emit(512));
    expect(width()).toBe("512");
    act(() => observer.emit(0));
    expect(width()).toBe("512");
    act(() => observer.emit(640));
    expect(width()).toBe("640");
  });

  it("coalesces latest measurements and ignores callbacks from a disconnected observer", () => {
    vi.stubGlobal("ResizeObserver", ResizeObserverMock);
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    const cancel = vi.fn();
    vi.stubGlobal("cancelAnimationFrame", cancel);
    const { container, rerender } = render(<Chart data={[]} initialWidth={320} responsive />);
    const observer = ResizeObserverMock.instances[0]!;
    act(() => {
      observer.emit(400);
      observer.emit(520);
    });
    expect(frames).toHaveLength(1);
    act(() => frames[0]!(0));
    expect(container.querySelector("svg")?.getAttribute("width")).toBe("520");
    act(() => observer.emit(600));
    rerender(<Chart data={[]} width={700} responsive={false} />);
    expect(cancel).toHaveBeenCalledWith(2);
    act(() => {
      frames[1]!(0);
      observer.emit(900);
    });
    expect(container.querySelector("svg")?.getAttribute("width")).toBe("700");
    expect(frames).toHaveLength(2);
  });
});
