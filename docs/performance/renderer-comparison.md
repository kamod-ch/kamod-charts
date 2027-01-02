# Dense scatter renderer comparison

Phase 4 adds a private four-way experiment, not a public renderer option. It compares the actual Kamod ScatterChart (SVG and internal Canvas mark probe) with Apache ECharts (SVG and Canvas). The ECharts fixture uses the core directly, so the results do **not** include Vue or vue-echarts wrapper overhead. The existing Recharts comparison remains separate.

## Run on a normal workstation

From the repository root, with the project's development dependencies installed:

```bash
pnpm --filter @kamod-ch/charts-browser-fixture build
pnpm test:browser:install

# A pinned benchmark-only ECharts artifact outside the repository.
BENCH_DEPS="$(mktemp -d)"
npm install --prefix "$BENCH_DEPS" --save-exact --ignore-scripts --no-audit --no-fund echarts@6.0.0
export KAMOD_ECHARTS_DIST="$BENCH_DEPS/node_modules/echarts/dist/echarts.min.js"

# First validate the whole pipeline, then collect the full matrix.
KAMOD_RENDERER_SMOKE=1 pnpm bench:renderers
pnpm bench:renderers

# Optional Chrome CPU/rendering profiles at the largest selected size,
# collected separately so tracing overhead does not contaminate samples.
KAMOD_RENDERER_TRACE=1 pnpm bench:renderers
```

Use a trusted local ECharts build matching your application's version if preferred. The runner records its actual runtime version and SHA-256, along with the fixture build hash, browser, Git commit/dirty status, and hardware. No CDN, runtime dependency or lockfile change is needed. Requests are fulfilled from local files using Playwright routing (no separate HTTP server). The report files have unique timestamped names in `tmp/`; override with `KAMOD_RENDERER_REPORT=/path/report.raw.json`.

Default: 2,000 and 10,000 rows **per series** (4,000 and 20,000 marks); 2 warmups + 12 measured samples per scenario in each of two independent Chromium contexts, opposite scenario order in the second. Use `KAMOD_RENDERER_50K=1` to opt in to 50,000 rows per series; `KAMOD_RENDERER_SAMPLES=30` for stronger tail estimates. Smoke uses 100 rows and two measured samples and cannot qualify for the timing gate.

## What is controlled

- Identical deterministic source row values, seeds, two series, 960×320 chart and 896×272 plot, fixed UTC X/time and Y domains, 6 px diameter baseline circles, light theme and device scale 1.
- No animation, legend or grid; full-detail workload. ECharts progressive and large modes are explicitly disabled. For fixed plot geometry the fixture also disables the [ECharts 6 axis-label overflow adjustment](https://echarts.apache.org/handbook/en/basics/release-note/v6-upgrade-guide/#label-position). Its default optimized configurations should be benchmarked separately; this is **not** a comparison of defaults.
- **Update:** replace both series' data, including source generation and library-specific preparation. The initial selection is reset; the seed must change. ECharts observes its finished event; Kamod observes its committed fixture state.
- **Controlled selection:** same first-series index at a known sample, exact value in the tooltip, visible highlight for the Kamod modes. This does not compare pointer hit-testing; use the existing integrated scatter pointer experiment for that.
- Both phases finish after the observed change and two animation frames. Report median, p95, observed commit time and all raw samples. These latency observations do not establish GPU paint time.
- The runner checks measured plot size, renderer type, marked element counts (Kamod) or full configured series data (ECharts), seed and exact tooltip content. ECharts configured data plus finished rendering is not equivalent to counting its internal painted marks. Axis tick text, tooltip placement and internal emphasis implementations are intentionally not equated.
- No bundle claim: the comparison loads a full ECharts artifact versus an existing application fixture. For bundle-size publication build separate, equally tree-shaken feature-level consumers and compare against each empty baseline with the existing consumer graph methodology.

## Decision policy

The report evaluator rejects incomplete matrices, wrong sample/mark counts, wrong geometry, errors or a failed selection. Short runs are smoke-only.

The proposed diagnostic p95 targets for this workload are 100 ms for data updates and 50 ms for controlled selection; they are not product SLAs. The evaluator marks a timing candidate only when the same size and phase misses its target on SVG **and** the Canvas probe improves p95 by at least 25% in both contexts. Even then, status is `TIMING_CANDIDATE_REVIEW_REQUIRED`, not GO.

Inspect the optional Chromium trace in a performance trace viewer; phase boundaries have `scatter-update-start/end` and `scatter-selection-start/end` marks. Determine whether SVG mark/style/layout/paint work dominates the missed target rather than data projection, candidates or Preact. Verify pointer/keyboard, visual correctness at DPR 1 and 2, accessibility and exact export policy before any public Canvas contract. Otherwise retain SVG.

## Local Phase-4 verification

Browser runtime execution is **not measured** in the development sandbox: Chromium exits with `Operation not permitted`, and no installed ECharts artifact was available. The smoke runner wrote an `INCOMPLETE` report and returned nonzero; no browser numbers or comparative performance claims are published here. The evaluator, deterministic input generation, Kamod controlled-selection component test and fixture production build are verified independently. Run the smoke protocol on a normal workstation before interpreting results.
