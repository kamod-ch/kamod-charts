import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const BROTLI_QUALITY = 11;

/**
 * @param {string} source
 * @returns {{ staticSpecs: string[], dynamicSpecs: string[] }}
 */
export function parseModuleSpecifiers(source) {
  const dynamicSpecs = [];
  const withoutDynamic = source.replace(
    /import\s*\(\s*["'`](\.[^"'`]+)["'`]\s*\)/g,
    (_match, specifier) => {
      dynamicSpecs.push(specifier);
      return "";
    },
  );
  const staticSpecs = [];
  const staticRe = /(?:\bfrom\s*|import\s*)["'](\.[^"']+)["']/g;
  for (const match of withoutDynamic.matchAll(staticRe)) {
    staticSpecs.push(match[1]);
  }
  return { staticSpecs, dynamicSpecs };
}

/**
 * @param {string} fromFile
 * @param {string} specifier
 * @returns {string | null}
 */
export function resolveSpecifier(fromFile, specifier) {
  if (!specifier.startsWith(".")) {
    return null;
  }
  const url = new URL(specifier, `https://scenario.local/${fromFile}`);
  return decodeURIComponent(url.pathname.replace(/^\//, ""));
}

/**
 * @param {string} html
 * @returns {{ scripts: string[], styles: string[] }}
 */
export function parseHtmlAssets(html) {
  const scripts = [];
  const styles = [];
  for (const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    const resolved = resolveSpecifier("index.html", stripUrl(match[1]));
    if (resolved) {
      scripts.push(resolved);
    }
  }
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const href = tag.match(/\bhref=["']([^"']+)["']/i)?.[1];
    if (!href) {
      continue;
    }
    const resolved = resolveSpecifier("index.html", stripUrl(href));
    if (!resolved) {
      continue;
    }
    if (/\brel=["'][^"']*stylesheet/i.test(tag)) {
      styles.push(resolved);
    }
    if (/\brel=["'][^"']*modulepreload/i.test(tag)) {
      scripts.push(resolved);
    }
  }
  return { scripts, styles };
}

/**
 * @param {Map<string, string>} files
 * @returns {{ initial: string[], dynamic: string[] }}
 */
export function collectScenarioGraph(files) {
  const html = files.get("index.html");
  if (html == null) {
    throw new Error("scenario is missing index.html");
  }
  const seeds = parseHtmlAssets(html);
  const initial = [];
  const dynamic = [];
  const seenInitial = new Set();
  const seenDynamic = new Set();
  /** @type {Array<[string, "initial" | "dynamic"]>} */
  const queue = [
    ...seeds.scripts.map((file) => /** @type {[string, "initial"]} */ ([file, "initial"])),
    ...seeds.styles.map((file) => /** @type {[string, "initial"]} */ ([file, "initial"])),
  ];

  while (queue.length > 0) {
    const next = queue.shift();
    if (!next) {
      break;
    }
    const [file, mode] = next;
    if (mode === "initial") {
      if (seenInitial.has(file)) {
        continue;
      }
      seenInitial.add(file);
      initial.push(file);
    } else if (seenInitial.has(file) || seenDynamic.has(file)) {
      continue;
    } else {
      seenDynamic.add(file);
      dynamic.push(file);
    }

    const source = files.get(file);
    if (source == null) {
      throw new Error(`missing scenario file: ${file}`);
    }
    if (!file.endsWith(".js") && !file.endsWith(".css") && !file.endsWith(".mjs")) {
      continue;
    }
    const { staticSpecs, dynamicSpecs } = parseModuleSpecifiers(source);
    for (const specifier of staticSpecs) {
      const resolved = resolveSpecifier(file, specifier);
      if (resolved) {
        queue.push([resolved, mode]);
      }
    }
    for (const specifier of dynamicSpecs) {
      const resolved = resolveSpecifier(file, specifier);
      if (resolved) {
        queue.push([resolved, "dynamic"]);
      }
    }
  }

  return { initial, dynamic };
}

/**
 * @param {Map<string, string>} files
 * @param {{ initial: string[], dynamic: string[] }} graph
 */
export function assertGraphIncludesImports(files, graph) {
  const initial = new Set(graph.initial);
  for (const file of graph.initial) {
    if (!file.endsWith(".js") && !file.endsWith(".mjs")) {
      continue;
    }
    const source = files.get(file);
    if (source == null) {
      throw new Error(`missing scenario file: ${file}`);
    }
    const { staticSpecs } = parseModuleSpecifiers(source);
    for (const specifier of staticSpecs) {
      const resolved = resolveSpecifier(file, specifier);
      if (resolved && !initial.has(resolved)) {
        throw new Error(
          `measurement stopped at the entry and missed ${resolved} imported by ${file}`,
        );
      }
    }
  }
}

/**
 * @param {Map<string, Uint8Array>} bytesByFile
 * @param {string[]} paths
 */
export function sumCompressed(bytesByFile, paths) {
  let bytes = 0;
  let gzip = 0;
  let brotli = 0;
  for (const path of paths) {
    const content = bytesByFile.get(path);
    if (!content) {
      throw new Error(`missing scenario bytes: ${path}`);
    }
    bytes += content.byteLength;
    gzip += gzipSync(content).byteLength;
    brotli += brotliCompressSync(content, {
      params: { [constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY },
    }).byteLength;
  }
  return { bytes, gzip, brotli };
}

/**
 * @param {{ bytes: number, gzip: number, brotli: number }} scenario
 * @param {{ bytes: number, gzip: number, brotli: number }} baseline
 */
export function deltaFromBaseline(scenario, baseline) {
  return {
    bytes: scenario.bytes - baseline.bytes,
    gzip: scenario.gzip - baseline.gzip,
    brotli: scenario.brotli - baseline.brotli,
  };
}

export const compressionConfig = {
  perFile: true,
  gzip: "zlib gzip",
  brotliQuality: BROTLI_QUALITY,
};

/**
 * @param {string} specifier
 */
function stripUrl(specifier) {
  return specifier.split(/[?#]/, 1)[0] ?? specifier;
}
