import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "vite";

const root = import.meta.dirname;
export const scenarios = ["empty", "line", "bar", "donut", "dashboard", "motion-line", "editorial"];

for (const name of scenarios) {
  const scenarioDir = resolve(root, `src/scenarios/${name}`);
  const outDir = resolve(root, `dist/scenarios/${name}`);
  const moduleIds = [];
  await build({
    configFile: false,
    root: scenarioDir,
    base: "./",
    esbuild: {
      jsx: "automatic",
      jsxImportSource: "preact",
    },
    plugins: [
      {
        name: "record-consumer-modules",
        moduleParsed(info) {
          if (!info.isExternal) {
            moduleIds.push(info.id);
          }
        },
      },
    ],
    build: {
      outDir,
      emptyOutDir: true,
      minify: true,
      cssCodeSplit: true,
      modulePreload: true,
      sourcemap: false,
      reportCompressedSize: false,
      rollupOptions: {
        treeshake: true,
        input: resolve(scenarioDir, "index.html"),
      },
    },
  });
  await writeFile(resolve(outDir, "module-ids.json"), `${JSON.stringify(moduleIds, null, 2)}\n`);
}
