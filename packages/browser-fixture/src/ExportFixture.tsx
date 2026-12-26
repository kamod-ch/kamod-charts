import { useState } from "preact/hooks";
import { LineChart } from "@kamod-ch/charts";
import { serializeChartSvg } from "@kamod-ch/charts/export";
import { renderChartToPngBlob } from "@kamod-ch/charts/export/png";

export const ExportFixture = () => {
  const lineRef = { current: null as SVGSVGElement | null };
  const rectRef = { current: null as SVGSVGElement | null };
  const [result, setResult] = useState({
    width: "",
    height: "",
    red: "",
    alpha: "",
    clear: "",
    mark: "",
    clips: "",
    error: "",
  });

  const run = async () => {
    const rect = rectRef.current;
    const line = lineRef.current;
    if (!rect || !line) {
      setResult((current) => ({ ...current, error: "missing svg" }));
      return;
    }
    try {
      const markup = serializeChartSvg(line);
      const blob = await renderChartToPngBlob(rect, { scale: 1, devicePixelRatio: 1 });
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("missing canvas context");
      }
      context.drawImage(bitmap, 0, 0);
      const ink = context.getImageData(8, 8, 1, 1).data;
      const clear = context.getImageData(bitmap.width - 4, bitmap.height - 4, 1, 1).data;
      const clips = [
        ...line.querySelectorAll("clipPath"),
        ...document.querySelectorAll("#export-b clipPath"),
      ].map((node) => node.id);
      setResult({
        width: String(bitmap.width),
        height: String(bitmap.height),
        red: String(ink[0]),
        alpha: String(ink[3]),
        clear: String(clear[3]),
        mark: markup.includes("<path") ? "true" : "false",
        clips: new Set(clips).size === clips.length ? "unique" : "duplicate",
        error: "",
      });
    } catch (error) {
      setResult((current) => ({
        ...current,
        error: error instanceof Error ? error.message : "export failed",
      }));
    }
  };

  return (
    <div>
      <button type="button" data-testid="export-png" onClick={() => void run()}>
        Export PNG
      </button>
      <p
        data-testid="export-result"
        data-pixel-width={result.width}
        data-pixel-height={result.height}
        data-red={result.red}
        data-alpha={result.alpha}
        data-clear-alpha={result.clear}
        data-svg-mark={result.mark}
        data-clip-ids={result.clips}
        data-error={result.error}
      />
      <svg ref={rectRef} viewBox="0 0 200 80" width="200" height="80">
        <rect x="0" y="0" width="40" height="40" fill="#ff0000" />
      </svg>
      <LineChart
        id="export-a"
        svgRef={lineRef}
        data={[
          { x: 1, y: 2 },
          { x: 2, y: 4 },
        ]}
        xKey="x"
        series={[{ key: "y", id: "y", label: "Y" }]}
        width={200}
        height={80}
        clipPlotArea
        title="Export A"
        defs={
          <linearGradient id="export-a-gradient">
            <stop offset="0%" stop-color="var(--chart-1)" />
          </linearGradient>
        }
      />
      <LineChart
        id="export-b"
        data={[{ x: 1, y: 1 }]}
        xKey="x"
        series={[{ key: "y", id: "y" }]}
        width={200}
        height={80}
        clipPlotArea
        title="Export B"
      />
    </div>
  );
};
