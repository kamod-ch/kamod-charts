import { AccessibilityIcon, ComponentIcon, LineChartIcon } from "@kamod-ch/icons/shadcn";
import { Badge, Button, Input } from "@kamod-ch/ui";
import { cn } from "@kamod-ch/ui/lib/utils";
import { useMemo, useState } from "preact/hooks";
import type { JSX } from "preact";
import { docsUrl } from "../shared/docs-url";
import { type ChartKind, galleryExamples } from "../../data/gallery";
import { ChartCard } from "../shared/ChartCard";
import { GalleryPreview } from "./gallery-previews";

const kindLabels: Record<ChartKind, string> = {
  line: "Line",
  area: "Area",
  bar: "Bar",
  pie: "Pie",
  donut: "Donut",
  scatter: "Scatter",
  composed: "Composed",
  funnel: "Funnel",
  heatmap: "Heatmap",
  radar: "Radar",
  "radial-bar": "Radial bar",
  gauge: "Gauge",
  treemap: "Treemap",
  waterfall: "Waterfall",
  candlestick: "Candlestick",
  sankey: "Sankey",
  sunburst: "Sunburst",
  "box-plot": "Box plot",
  "calendar-heatmap": "Calendar",
};

const galleryKinds = [...new Set(galleryExamples.map((example) => example.kind))];

const filters: Array<{ id: "all" | ChartKind; label: string }> = [
  { id: "all", label: "All" },
  ...galleryKinds.map((kind) => ({ id: kind, label: kindLabels[kind] })),
];

export function GalleryPage(): JSX.Element {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | ChartKind>("all");

  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return galleryExamples.filter((example) => {
      const matchesFilter = filter === "all" || example.kind === filter;
      const matchesQuery =
        !normalized ||
        example.title.toLowerCase().includes(normalized) ||
        example.description.toLowerCase().includes(normalized) ||
        example.kind.includes(normalized) ||
        example.tags.some((tag) => tag.includes(normalized));
      return matchesFilter && matchesQuery;
    });
  }, [filter, query]);

  const resetDisabled = query.trim() === "" && filter === "all";

  return (
    <div class="mx-auto w-full max-w-[var(--docs-gallery-max)] space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      <section class="space-y-5">
        <p class="text-xs font-semibold tracking-[0.14em] text-[color:var(--chart-2)] uppercase">
          Kitchen sink
        </p>
        <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div class="space-y-3">
            <h1 class="max-w-3xl text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Every chart. Every state.
            </h1>
            <p class="max-w-2xl text-base text-muted-foreground sm:text-lg">
              Explore the complete @kamod-ch/charts surface in one place — Preact-native, SVG-first,
              and built for accessible dashboards.
            </p>
            <div class="flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                class="bg-[color:var(--brand)] text-[color:var(--brand-foreground)] hover:bg-[color:var(--brand-hover)]"
              >
                <a href={docsUrl("/getting-started/")}>Get started</a>
              </Button>
              <Button variant="outline" asChild>
                <a href={docsUrl("/playground/")}>Open playground</a>
              </Button>
            </div>
          </div>
          <div class="rounded-xl border border-border bg-muted/40 px-4 py-3 font-mono text-sm">
            <span class="text-[color:var(--brand)]">pnpm add @kamod-ch/charts</span>
          </div>
        </div>
        <div class="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-3 sm:grid-cols-3">
          <div class="flex items-center gap-2 px-2 py-1 text-sm">
            <LineChartIcon class="size-4 text-[color:var(--brand)]" />
            <span>5 charts</span>
          </div>
          <div class="flex items-center gap-2 border-border px-2 py-1 text-sm sm:border-l">
            <ComponentIcon class="size-4 text-[color:var(--brand)]" />
            <span>Composable</span>
          </div>
          <div class="flex items-center gap-2 border-border px-2 py-1 text-sm sm:border-l">
            <AccessibilityIcon class="size-4 text-[color:var(--brand)]" />
            <span>Accessible</span>
          </div>
        </div>
      </section>

      <section class="space-y-4" aria-label="Gallery filters">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Input
            value={query}
            onInput={(event) => setQuery((event.currentTarget as HTMLInputElement).value)}
            placeholder="Filter examples..."
            aria-label="Filter examples"
            class="max-w-md"
          />
          <div class="flex flex-wrap gap-2">
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                class={cn(
                  "hit-target inline-flex items-center rounded-full border px-3 text-sm font-medium transition-colors",
                  filter === item.id
                    ? "border-transparent bg-[color:var(--brand)] text-[color:var(--brand-foreground)]"
                    : "border-border bg-background text-foreground hover:bg-muted",
                )}
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div class="flex items-center justify-between gap-3">
          <p class="text-sm text-muted-foreground">
            Showing {visible.length} example{visible.length === 1 ? "" : "s"}
          </p>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="hit-target inline-flex items-center rounded-full border border-border px-3 text-sm font-medium disabled:opacity-50"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
              disabled={resetDisabled}
            >
              Reset
            </button>
            <Badge variant="outline">{galleryExamples.length} total</Badge>
          </div>
        </div>
      </section>

      {visible.length === 0 ? (
        <p
          class="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground"
          data-gallery-empty=""
        >
          No examples match this filter.
        </p>
      ) : (
        <section
          class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          aria-label="Chart gallery"
        >
          {visible.map((example) => (
            <div
              key={example.id}
              id={example.id}
              data-gallery-id={example.id}
              data-gallery-kind={example.kind}
              class="scroll-mt-24"
            >
              <ChartCard
                title={example.title}
                description={example.description}
                kind={example.kind}
                href={docsUrl(example.href)}
              >
                <GalleryPreview id={example.id} />
              </ChartCard>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
