import { AreaChart } from "@kamod-ch/charts/area";
import { ComposedChart } from "@kamod-ch/charts/composed";
import { BarChart } from "@kamod-ch/charts/bar";
import { DonutChart } from "@kamod-ch/charts/donut";
import { LineChart } from "@kamod-ch/charts/line";
import { Sparkline } from "@kamod-ch/charts";
import { PieChart } from "@kamod-ch/charts/pie";
import { FunnelChart } from "@kamod-ch/charts/funnel";
import { GaugeChart } from "@kamod-ch/charts/gauge";
import { HeatmapChart } from "@kamod-ch/charts/heatmap";
import { RadarChart } from "@kamod-ch/charts/radar";
import { RadialBarChart } from "@kamod-ch/charts/radial-bar";
import { TreemapChart } from "@kamod-ch/charts/treemap";
import { WaterfallChart } from "@kamod-ch/charts/waterfall";
import { CandlestickChart } from "@kamod-ch/charts/candlestick";
import { SankeyChart } from "@kamod-ch/charts/sankey";
import { SunburstChart } from "@kamod-ch/charts/sunburst";
import { BoxPlotChart } from "@kamod-ch/charts/box-plot";
import { CalendarHeatmap } from "@kamod-ch/charts/calendar-heatmap";
import { ScatterChart } from "@kamod-ch/charts/scatter";
import type { BarDatumContext } from "@kamod-ch/charts";
import type { JSX } from "preact";
import {
  acquisitionChannels,
  cashflowLedger,
  productMix,
  shipmentWeeks,
} from "../../data/bar-datasets";
import {
  chartColors,
  conversionPoints,
  emptyMetrics,
  halfYearMetrics,
  monthlyMetrics,
  trafficSources,
  weeklyDeployments,
} from "../../data/datasets";
import { halfYearProgress, revenueSegments, storageQuota } from "../../data/donut-datasets";
import type { GalleryExampleId } from "../../data/gallery";
import { formatNumber } from "../../data/formatters";
import { airCargoLanes, airCargoRegions } from "../../data/scatter-datasets";
import { carrierCapacityMix, regionalParcelVolumes } from "../../data/pie-datasets";
import { HistogramLatencyExample } from "../examples/HistogramLatencyExample";
import { ScrollyChargingStory } from "../examples/ScrollyChargingStory";

const palette = [
  chartColors.primary,
  chartColors.secondary,
  chartColors.tertiary,
  chartColors.quaternary,
];

const frame = {
  height: 180,
  initialWidth: 420,
  responsive: true as const,
};

function signedFill(context: BarDatumContext<{ period: string; balance: number }>): string {
  return context.value >= 0 ? "var(--chart-1)" : "var(--chart-3)";
}

const monitoringSamples = [
  { minute: "0", cpu: 22, ram: 48, net: 12 },
  { minute: "5", cpu: 31, ram: 51, net: 18 },
  { minute: "10", cpu: 28, ram: 49, net: 15 },
  { minute: "15", cpu: 41, ram: 55, net: 27 },
  { minute: "20", cpu: 36, ram: 53, net: 21 },
];

const monitoringLatest = monitoringSamples[monitoringSamples.length - 1]!;

const monitoringRows = [
  {
    key: "cpu" as const,
    label: "CPU",
    value: `${monitoringLatest.cpu}%`,
    color: chartColors.primary,
  },
  {
    key: "ram" as const,
    label: "RAM",
    value: `${monitoringLatest.ram}%`,
    color: chartColors.secondary,
  },
  {
    key: "net" as const,
    label: "Network",
    value: String(monitoringLatest.net),
    color: chartColors.tertiary,
  },
];

function MonitoringGalleryPreview(): JSX.Element {
  return (
    <div class="grid min-w-0 gap-2.5" data-kamod-monitoring-gallery="">
      {monitoringRows.map((row) => (
        <div
          key={row.key}
          class="grid min-w-0 grid-cols-[4.5rem_2.75rem_minmax(0,1fr)] items-center gap-2"
          data-kamod-monitoring-kpi={row.key}
        >
          <span class="text-xs font-medium text-foreground">{row.label}</span>
          <span class="text-xs tabular-nums text-muted-foreground">{row.value}</span>
          <Sparkline
            data={monitoringSamples}
            xKey="minute"
            xScale="point"
            valueKey={row.key}
            label={`${row.label} sparkline`}
            trendSummary={`${row.label} latest ${row.value}`}
            color={row.color}
            height={36}
            initialWidth={160}
            responsive
            class="min-w-0"
          />
        </div>
      ))}
    </div>
  );
}

export const galleryPreviews: Record<GalleryExampleId, () => JSX.Element> = {
  "line-basic": () => (
    <LineChart
      {...frame}
      height={220}
      margin={{ top: 16, right: 16, bottom: 28, left: 40 }}
      data={halfYearMetrics}
      xKey="month"
      xScale="point"
      yDomain={[25000, 52000]}
      series={[{ key: "revenue", label: "Revenue", color: chartColors.primary }]}
      showGrid
      showPoints
      tooltip
      title="Revenue over time"
    />
  ),
  "line-multi": () => (
    <LineChart
      {...frame}
      data={halfYearMetrics}
      xKey="month"
      xScale="point"
      series={[
        { key: "revenue", label: "Revenue", color: chartColors.primary },
        { key: "costs", label: "Costs", color: chartColors.secondary },
      ]}
      showGrid
      showLegend
      tooltip
      curve="monotoneX"
      title="Revenue vs costs"
    />
  ),
  "area-basic": () => (
    <AreaChart
      {...frame}
      data={monthlyMetrics.slice(0, 8)}
      xKey="month"
      xScale="point"
      series={[{ key: "revenue", label: "Revenue", color: chartColors.primary }]}
      showGrid
      outline
      opacity={0.28}
      curve="monotoneX"
      title="Usage area"
    />
  ),
  "area-stacked": () => (
    <AreaChart
      {...frame}
      data={halfYearMetrics}
      xKey="month"
      xScale="point"
      series={[
        { key: "revenue", label: "Revenue", color: chartColors.primary },
        { key: "costs", label: "Costs", color: chartColors.secondary },
      ]}
      showGrid
      stacked
      outline
      showLegend
      tooltip
      title="Stacked costs"
    />
  ),
  "area-gradient": () => (
    <AreaChart
      {...frame}
      data={monthlyMetrics.slice(0, 8)}
      xKey="month"
      xScale="point"
      series={[{ key: "revenue", label: "Revenue", color: chartColors.primary }]}
      fill={{ type: "gradient", fromOpacity: 0.4, toOpacity: 0 }}
      title="Gradient fill"
    />
  ),
  "area-markers": () => (
    <AreaChart
      {...frame}
      data={halfYearMetrics}
      xKey="month"
      xScale="point"
      series={[{ key: "revenue", label: "Revenue", color: chartColors.primary }]}
      showPoints
      outline
      tooltip
      title="Markers on"
    />
  ),
  "bar-sized-vertical": () => (
    <BarChart
      {...frame}
      data={weeklyDeployments}
      xKey="day"
      series={[{ key: "deploys", label: "Deploys", color: chartColors.primary }]}
      maxBarSize={32}
      radius={6}
      showGrid
      title="Daily deploy volume"
      description="Vertical bars limited to 32px width with rounded corners."
    />
  ),
  "bar-horizontal-labels": () => (
    <BarChart
      {...frame}
      height={220}
      data={acquisitionChannels}
      xKey="channel"
      series={[{ key: "signups", label: "Signups", color: chartColors.primary }]}
      orientation="horizontal"
      radius={4}
      showGrid
      tooltip
      title="Acquisition channels"
      description="Horizontal layout keeps lengthy category names readable."
    />
  ),
  "bar-grouped-legend": () => (
    <BarChart
      {...frame}
      height={220}
      data={productMix}
      xKey="segment"
      yDomain={[0, 450]}
      series={[
        { key: "units", id: "units", label: "Units shipped", color: chartColors.primary },
        {
          key: "returns",
          id: "returns",
          label: "Returns",
          color: chartColors.secondary,
        },
      ]}
      grouped
      showGrid
      showLegend
      tooltip
      radius={4}
      tickCollision="rotate"
      title="Product mix by segment"
      description="Grouped bars with legend toggles."
    />
  ),
  "bar-stacked": () => (
    <BarChart
      {...frame}
      data={shipmentWeeks}
      xKey="week"
      series={[
        { key: "onTime", label: "On time", color: chartColors.primary },
        { key: "late", label: "Late", color: chartColors.secondary },
        { key: "damaged", label: "Damaged", color: chartColors.tertiary },
      ]}
      stacked
      tooltip
      radius={4}
      title="Shipment outcome mix"
      description="Stacked segments per carrier week."
    />
  ),
  "bar-signed-fill": () => (
    <BarChart
      {...frame}
      height={220}
      data={cashflowLedger}
      xKey="period"
      series={[
        {
          key: "balance",
          label: "Net cashflow",
          color: chartColors.primary,
          fill: signedFill,
        },
      ]}
      valueLabels={{
        position: "outside",
        format: (value) => (value >= 0 ? `+${value}` : `−${Math.abs(value)}`),
      }}
      showGrid
      tooltip
      radius={4}
      title="Monthly net cashflow"
      description="Explicit plus or minus prefixes; color does not replace the sign."
    />
  ),
  "bar-value-labels": () => (
    <BarChart
      {...frame}
      data={weeklyDeployments}
      xKey="day"
      series={[{ key: "deploys", label: "Deploys", color: chartColors.primary }]}
      valueLabels={{
        position: "outside",
        offset: 8,
        color: "currentColor",
        format: (value) => (value == null ? null : formatNumber(value)),
      }}
      radius={4}
      showGrid
      title="Deploy count labels"
      description="Outside labels with compact number formatting."
    />
  ),
  "bar-stacked-compact": () => (
    <BarChart
      data={productMix}
      xKey="segment"
      series={[
        { key: "units", label: "Units", color: chartColors.primary },
        { key: "returns", label: "Returns", color: chartColors.secondary },
      ]}
      stacked
      showLegend
      tooltip={{ mode: "nearest" }}
      radius={3}
      height={168}
      initialWidth={420}
      responsive
      showGrid
      title="Units and returns"
      description="Compact stacked tile with legend and nearest tooltips."
    />
  ),
  "bar-carrier-mtd": () => (
    <BarChart
      {...frame}
      height={200}
      margin={{ top: 22, right: 12, bottom: 28, left: 36 }}
      yDomain={[0, 1100]}
      data={shipmentWeeks}
      xKey="week"
      series={[
        { key: "onTime", label: "On time", color: chartColors.primary },
        { key: "late", label: "Late", color: chartColors.secondary },
      ]}
      grouped
      showLegend
      tooltip
      radius={4}
      referenceAreas={[
        {
          id: "mtd-window",
          x1: "W01",
          x2: "W03",
          label: "MTD window",
          fill: "var(--chart-reference-area)",
          fillOpacity: 0.4,
        },
      ]}
      title="Carrier SLA review"
      description="Month-to-date category band behind grouped shipment bars."
    />
  ),
  "pie-basic": () => (
    <PieChart
      {...frame}
      data={trafficSources}
      valueKey="value"
      labelKey="name"
      colors={palette}
      showLegend
      tooltip
      title="Regional parcel share"
    />
  ),
  "pie-donut": () => (
    <PieChart
      {...frame}
      height={240}
      data={trafficSources}
      valueKey="value"
      labelKey="name"
      colors={palette}
      innerRadius={34}
      padAngle={0.02}
      cornerRadius={3}
      labels="outside"
      title="Acquisition mix"
    />
  ),
  "pie-rose": () => (
    <PieChart
      {...frame}
      data={regionalParcelVolumes}
      valueKey="value"
      labelKey="name"
      colors={palette}
      height={260}
      rose
      labels="none"
      showLegend
      tooltip
      title="Regional volumes"
    />
  ),
  "pie-carrier": () => (
    <PieChart
      {...frame}
      data={carrierCapacityMix}
      valueKey="parcels"
      labelKey="lane"
      colors={[chartColors.primary, chartColors.tertiary, chartColors.secondary]}
      innerRadius={36}
      labels="none"
      showLegend
      title="Hub capacity"
      centerContent={<span class="text-sm font-semibold">79%</span>}
    />
  ),
  "donut-revenue": () => (
    <DonutChart
      {...frame}
      data={revenueSegments}
      valueKey="revenue"
      labelKey="product"
      colors={palette}
      labels="none"
      tooltip
      showLegend
      title="Revenue split"
    />
  ),
  "donut-kpi": () => (
    <DonutChart
      {...frame}
      data={storageQuota}
      valueKey="gigabytes"
      labelKey="label"
      colors={[chartColors.primary, chartColors.quaternary]}
      labels="none"
      showLegend
      showTotal={false}
      centerContent="68%"
      title="Storage utilization"
    />
  ),
  "donut-half": () => (
    <DonutChart
      {...frame}
      data={halfYearProgress}
      valueKey="amount"
      labelKey="quarter"
      colors={[chartColors.primary, chartColors.secondary]}
      variant="half"
      labels="none"
      tooltip
      showLegend
      title="Half-year progress"
    />
  ),
  "scatter-basic": () => (
    <ScatterChart
      {...frame}
      data={conversionPoints}
      xKey="visitors"
      xScale="linear"
      series={[{ key: "conversion", label: "Conversion", color: chartColors.primary }]}
      showGrid
      tooltip
      title="Basic scatter"
    />
  ),
  "scatter-bubble": () => (
    <ScatterChart
      {...frame}
      data={conversionPoints}
      xKey="visitors"
      xScale="linear"
      series={[{ key: "conversion", label: "Conversion", color: chartColors.primary }]}
      sizeKey="visitors"
      pointRadiusRange={[4, 14]}
      showGrid
      tooltip
      title="Sized bubbles"
    />
  ),
  "scatter-cargo": () => (
    <ScatterChart
      {...frame}
      data={airCargoLanes}
      xKey="transitDays"
      xScale="linear"
      series={[{ key: "rateUsdPerKg", label: "Rate", color: chartColors.primary }]}
      sizeKey="tonnage"
      categoryKey="region"
      categories={[...airCargoRegions]}
      showGrid
      showLegend
      tooltip
      title="Air cargo lanes"
    />
  ),
  "line-empty": () => (
    <LineChart
      {...frame}
      data={emptyMetrics}
      xKey="month"
      xScale="point"
      series={[{ key: "revenue", label: "Revenue" }]}
      title="Empty state"
    />
  ),
  "line-responsive": () => (
    <LineChart
      {...frame}
      data={halfYearMetrics}
      xKey="month"
      xScale="point"
      series={[{ key: "revenue", label: "Revenue", color: chartColors.primary }]}
      showGrid
      tooltip
      title="Responsive line"
    />
  ),
  "bar-colors": () => (
    <BarChart
      {...frame}
      height={220}
      margin={{ top: 22, right: 12, bottom: 28, left: 32 }}
      data={weeklyDeployments}
      xKey="day"
      series={[
        { key: "deploys", label: "Deploys", color: chartColors.primary },
        { key: "failures", label: "Failures", color: chartColors.quaternary },
      ]}
      grouped
      showGrid
      showLegend
      tooltip={{
        placement: "top",
        render: (context) => (
          <div>
            {context.xLabel}
            {context.seriesValues.map((entry) => (
              <div key={entry.id}>
                {entry.label}: {entry.displayValue ?? entry.value ?? "–"}
              </div>
            ))}
          </div>
        ),
      }}
      radius={4}
      title="Custom palette"
    />
  ),
  "histogram-latency": () => <HistogramLatencyExample compact />,
  scrollytelling: () => <ScrollyChargingStory instanceId="gallery" compact />,
  "monitoring-demo": () => <MonitoringGalleryPreview />,
  "composed-recruiting": () => (
    <ComposedChart
      {...frame}
      data={[
        { month: "Jan", calls: 42, applications: 18 },
        { month: "Feb", calls: 36, applications: 22 },
        { month: "Mar", calls: 51, applications: 28 },
      ]}
      xKey="month"
      series={[
        {
          type: "area",
          key: "applications",
          label: "Applications",
          color: chartColors.secondary,
          opacity: 0.42,
        },
        { type: "bar", key: "calls", label: "Calls", color: chartColors.primary, barSize: 28 },
        { type: "line", key: () => 30, id: "target", label: "Target", color: chartColors.tertiary },
      ]}
      showGrid
      showLegend
      tooltip
      title="Calls, applications, and target"
    />
  ),
  "devjobs-dashboard": () => (
    <ComposedChart
      {...frame}
      height={240}
      margin={{ top: 16, right: 48, bottom: 56, left: 52 }}
      data={[
        { week: "KW 48", calls: 1200, rate: 48 / 1200 },
        { week: "KW 49", calls: 1500, rate: 75 / 1500 },
        { week: "KW 50", calls: 1800, rate: 81 / 1800 },
        { week: "KW 51", calls: 0, rate: null },
      ]}
      xKey="week"
      format={{ locale: "de-DE" }}
      yAxes={[
        {
          id: "calls",
          orientation: "left",
          domain: [0, 2000],
          ticks: [0, 1000, 2000],
          format: { locale: "de-DE" },
        },
        {
          id: "rate",
          orientation: "right",
          domain: [0.038, 0.052],
          ticks: [0.04, 0.045, 0.05],
          format: { locale: "de-DE", number: { style: "percent", maximumFractionDigits: 1 } },
        },
      ]}
      series={[
        { type: "bar", key: "calls", id: "calls", label: "Calls", yAxisId: "calls" },
        { type: "line", key: "rate", id: "rate", label: "Rate", yAxisId: "rate" },
      ]}
      showGrid
      showLegend
      tooltip
      tickCollision="rotate"
      tickRotation={-40}
      title="Devjobs"
    />
  ),
  "funnel-hiring": () => (
    <FunnelChart
      data={[
        { label: "Impressions", value: 1000 },
        { label: "Clicks", value: 200 },
        { label: "Applications", value: 50 },
      ]}
      labelKey="label"
      valueKey="value"
      height={180}
      initialWidth={420}
      responsive
    />
  ),
  "heatmap-latency": () => (
    <HeatmapChart
      data={[
        { day: "Mon", hour: "9", latency: 20 },
        { day: "Mon", hour: "10", latency: 80 },
        { day: "Tue", hour: "9", latency: 0 },
      ]}
      xKey="hour"
      yKey="day"
      valueKey="latency"
      xOrder={["9", "10", "11"]}
      yOrder={["Mon", "Tue"]}
      height={180}
      initialWidth={320}
      responsive
      title="API latency"
    />
  ),
  "radar-quality": () => (
    <RadarChart
      data={[
        { axis: "Clarity", score: 4 },
        { axis: "Speed", score: 3 },
        { axis: "Access", score: 5 },
        { axis: "Trust", score: 4 },
      ]}
      categoryKey="axis"
      series={[{ id: "quality", label: "Quality", key: "score" }]}
      height={320}
      initialWidth={320}
      responsive
      title="Quality"
    />
  ),
  "radial-storage": () => (
    <RadialBarChart
      series={[
        { id: "laptop", label: "Laptop", value: 72 },
        { id: "phone", label: "Phone", value: 40 },
      ]}
      height={320}
      initialWidth={320}
      responsive
      title="Storage use"
    />
  ),
  "gauge-syncding": () => (
    <GaugeChart
      value={75}
      min={50}
      max={100}
      unit="%"
      label="Syncding"
      status="in range"
      height={180}
      initialWidth={320}
      responsive
    />
  ),
  "treemap-storage": () => (
    <TreemapChart
      nodes={[
        {
          id: "disk",
          label: "Disk",
          children: [
            {
              id: "logs",
              label: "Logs",
              children: [
                { id: "app", label: "App", value: 4 },
                { id: "sys", label: "Sys", value: 2 },
              ],
            },
            { id: "cache", label: "Cache", value: 3 },
            { id: "tmp", label: "Temp", value: 1 },
          ],
        },
      ]}
      height={180}
      initialWidth={320}
      responsive
      title="Folder sizes"
    />
  ),
  "waterfall-revenue": () => (
    <WaterfallChart
      steps={[
        { id: "start", label: "Start", kind: "start", value: 100 },
        { id: "up", label: "Gain", kind: "delta", value: 30 },
        { id: "down", label: "Loss", kind: "delta", value: -50 },
        { id: "mid", label: "Subtotal", kind: "subtotal" },
        { id: "end", label: "End", kind: "end" },
      ]}
      height={200}
      initialWidth={320}
      responsive
      title="Revenue bridge"
    />
  ),
  "candlestick-session": () => (
    <CandlestickChart
      candles={[
        { time: Date.UTC(2024, 0, 2), open: 10, high: 14, low: 9, close: 12 },
        { time: Date.UTC(2024, 0, 4), open: 12, high: 15, low: 8, close: 11 },
        { time: Date.UTC(2024, 0, 5), open: 11, high: 13, low: 10, close: 13 },
        { time: Date.UTC(2024, 0, 8), open: 13, high: 16, low: 12, close: 15 },
      ]}
      height={180}
      initialWidth={320}
      responsive
      aspectRatio={1.8}
      timeZone="UTC"
      title="Synthetic session"
    />
  ),
  "sankey-flow": () => (
    <SankeyChart
      nodes={[
        { id: "A", label: "A" },
        { id: "B", label: "B" },
        { id: "C", label: "C" },
        { id: "D", label: "D" },
      ]}
      links={[
        { id: "ab", source: "A", target: "B", value: 6 },
        { id: "ac", source: "A", target: "C", value: 4 },
        { id: "bd", source: "B", target: "D", value: 6 },
        { id: "cd", source: "C", target: "D", value: 4 },
      ]}
      height={200}
      initialWidth={320}
      responsive
      title="Flow"
    />
  ),
  "sunburst-storage": () => (
    <SunburstChart
      nodes={[
        {
          id: "disk",
          label: "Disk",
          children: [
            {
              id: "logs",
              label: "Logs",
              children: [
                { id: "app", label: "App", value: 4 },
                { id: "sys", label: "Sys", value: 2 },
              ],
            },
            { id: "cache", label: "Cache", value: 3 },
            { id: "tmp", label: "Temp", value: 1 },
          ],
        },
      ]}
      height={240}
      initialWidth={240}
      responsive
      title="Storage sunburst"
    />
  ),
  "box-latency": () => (
    <BoxPlotChart
      boxes={[
        {
          id: "mon",
          label: "Mon",
          source: "raw",
          values: [18, 21, 22, 24, 25, 27, 29, 31, 34, 96],
        },
        {
          id: "tue",
          label: "Tue",
          source: "raw",
          values: [16, 19, 20, 22, 23, 24, 26, 28, 30, 33],
        },
        {
          id: "wed",
          label: "Wed",
          source: "raw",
          values: [20, 22, 25, 27, 28, 30, 32, 35, 38, 41, 110],
        },
      ]}
      height={200}
      initialWidth={320}
      responsive
      title="API latency"
    />
  ),
  "calendar-activity": () => (
    <CalendarHeatmap
      year={2024}
      timeZone="UTC"
      height={132}
      initialWidth={420}
      responsive
      events={Array.from({ length: 366 }, (_, index) => {
        const date = new Date(Date.UTC(2024, 0, 1 + index, 12));
        if (index % 4 === 0) {
          return null;
        }
        return {
          at: date.toISOString(),
          value: index === 59 ? 2 : (index * 3) % 5,
        };
      }).filter((event) => event != null)}
      title="Activity"
    />
  ),
};

export function GalleryPreview({ id }: { id: GalleryExampleId }): JSX.Element {
  const Preview = galleryPreviews[id];
  return <Preview />;
}
