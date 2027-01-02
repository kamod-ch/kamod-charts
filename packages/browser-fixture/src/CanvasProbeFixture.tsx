import { useEffect, useState } from "preact/hooks";

type Sample = {
  count: number;
  svgMs: number;
  canvasMs: number;
};

const counts = [2_000, 10_000, 50_000];

const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

const timeSvg = async (count: number): Promise<number> => {
  const host = document.createElement("div");
  host.style.cssText = "position:absolute;left:-9999px;width:640px;height:320px";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "640");
  svg.setAttribute("height", "320");
  host.append(svg);
  document.body.append(host);
  const started = performance.now();
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < count; index += 1) {
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", String((index * 17) % 640));
    circle.setAttribute("cy", String((index * 13) % 320));
    circle.setAttribute("r", "2");
    fragment.append(circle);
  }
  svg.append(fragment);
  await nextFrame();
  await nextFrame();
  const elapsed = performance.now() - started;
  host.remove();
  return elapsed;
};

const timeCanvas = async (count: number): Promise<number> => {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 320;
  canvas.style.cssText = "position:absolute;left:-9999px";
  document.body.append(canvas);
  const context = canvas.getContext("2d");
  const started = performance.now();
  if (context) {
    context.clearRect(0, 0, 640, 320);
    context.fillStyle = "#2563eb";
    for (let index = 0; index < count; index += 1) {
      context.beginPath();
      context.arc((index * 17) % 640, (index * 13) % 320, 2, 0, Math.PI * 2);
      context.fill();
    }
  }
  await nextFrame();
  await nextFrame();
  const elapsed = performance.now() - started;
  canvas.remove();
  return elapsed;
};

export const CanvasProbeFixture = () => {
  const [report, setReport] = useState<Sample[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const samples: Sample[] = [];
      for (const count of counts) {
        const svgMs = await timeSvg(count);
        const canvasMs = await timeCanvas(count);
        samples.push({
          count,
          svgMs: Math.round(svgMs * 10) / 10,
          canvasMs: Math.round(canvasMs * 10) / 10,
        });
      }
      if (!cancelled) {
        setReport(samples);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  return <pre data-testid="canvas-probe">{report ? JSON.stringify(report) : "running"}</pre>;
};
