import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gzipSync } from "node:zlib";
import {
  assertGraphIncludesImports,
  collectScenarioGraph,
  deltaFromBaseline,
  parseModuleSpecifiers,
  sumCompressed,
} from "./consumer-bundle-graph.mjs";

const files = new Map([
  [
    "index.html",
    '<link rel="stylesheet" href="./app.css"><script type="module" src="./entry.js"></script>',
  ],
  ["entry.js", 'import "./shared.js";\nimport "./a.js";\n'],
  ["a.js", 'import "./b.js";\nimport "./shared.js";\nimport "./extra.css";\n'],
  ["b.js", 'import "./a.js";\nimport("./lazy.js");\n'],
  ["shared.js", "export const shared = 1;\n"],
  ["lazy.js", 'import "./shared.js";\nimport("./late.css");\nexport const lazy = 1;\n'],
  ["app.css", "body{color:red}\n"],
  ["extra.css", ".chart{color:blue}\n"],
  ["late.css", ".late{color:green}\n"],
]);

describe("consumer bundle graph", () => {
  it("counts a shared chunk once, follows a cycle, and keeps CSS and dynamic imports apart", () => {
    const graph = collectScenarioGraph(files);

    assert.deepEqual(graph.initial, [
      "entry.js",
      "app.css",
      "shared.js",
      "a.js",
      "b.js",
      "extra.css",
    ]);
    assert.deepEqual(graph.dynamic, ["lazy.js", "late.css"]);
    assert.equal(graph.initial.filter((file) => file === "shared.js").length, 1);
    assertGraphIncludesImports(files, graph);
  });

  it("keeps a template-literal dynamic import out of the initial graph", () => {
    const parsed = parseModuleSpecifiers('import(`./png-abc.js`); import "./app.js";');
    assert.deepEqual(parsed.dynamicSpecs, ["./png-abc.js"]);
    assert.deepEqual(parsed.staticSpecs, ["./app.js"]);
  });

  it("rejects a measurement that stops at the entry", () => {
    assert.throws(
      () => assertGraphIncludesImports(files, { initial: ["entry.js"], dynamic: [] }),
      /missed \.\/shared\.js|missed shared\.js/,
    );
  });

  it("sums per-file compression and subtracts the empty-app baseline", () => {
    const bytes = new Map(
      [...files].map(([name, source]) => [name, new TextEncoder().encode(source)]),
    );
    const graph = collectScenarioGraph(files);
    const initial = sumCompressed(bytes, graph.initial);
    const manualGzip = graph.initial.reduce(
      (total, file) => total + gzipSync(bytes.get(file)).byteLength,
      0,
    );

    assert.equal(initial.gzip, manualGzip);
    assert.equal(
      initial.bytes,
      graph.initial.reduce((total, file) => total + bytes.get(file).byteLength, 0),
    );
    assert.deepEqual(deltaFromBaseline(initial, initial), { bytes: 0, gzip: 0, brotli: 0 });
    const dynamic = sumCompressed(bytes, graph.dynamic);
    assert.ok(dynamic.bytes > 0);
    assert.ok(!graph.initial.includes("lazy.js"));
  });
});
