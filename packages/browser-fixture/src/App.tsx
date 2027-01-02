import { DashboardCrossFilterDemo } from "../../docs/components/examples/DashboardCrossFilterDemo";
import { DashboardFixture } from "./DashboardFixture";
import { MultiPaneFixture } from "./MultiPaneFixture";
import { BarFixture } from "./BarFixture";
import { StackFixture } from "./StackFixture";
import { SpecialFixture } from "./SpecialFixture";
import { ComposedAxesFixture } from "./ComposedAxesFixture";
import { ComposedFixture } from "./ComposedFixture";
import { ProjectionFixture } from "./ProjectionFixture";
import { ScatterHitFixture } from "./ScatterHitFixture";
import { ScatterIdentityFixture } from "./ScatterIdentityFixture";
import { BenchmarkFixture, parseBenchmarkParams } from "./BenchmarkFixture";
import { SyncFixture } from "./SyncFixture";
import { ViewportFixture } from "./ViewportFixture";
import { BrushFixture } from "./BrushFixture";
import { GeometryFixture } from "./GeometryFixture";
import { ControlledFixture } from "./ControlledFixture";
import { StreamingFixture } from "./StreamingFixture";
import { MonitoringFixture } from "./MonitoringFixture";
import { LargeSeriesFixture } from "./LargeSeriesFixture";
import { IntegratedScatterFixture } from "./IntegratedScatterFixture";
import { CanvasProbeFixture } from "./CanvasProbeFixture";
import { ExportFixture } from "./ExportFixture";
import { ExtendedChartsFixture } from "./ExtendedChartsFixture";
import { A11yFixture } from "./A11yFixture";
import { EditorialFixture } from "./EditorialFixture";
import { JournalismFixture } from "./JournalismFixture";
import { ComparisonFixture } from "./ComparisonFixture";
import { SmallMultiplesFixture } from "./SmallMultiplesFixture";
import { SurveyFixture } from "./SurveyFixture";
import { CantonMapFixture } from "./CantonMapFixture";
import { ScrollyFixture } from "./ScrollyFixture";
import { CsvImportFixture } from "./CsvImportFixture";
import { EditorialEditorFixture } from "./EditorialEditorFixture";

export const App = () => {
  const params = new URLSearchParams(location.search);
  const page = params.get("page");

  if (page === "sync") {
    return <SyncFixture />;
  }

  if (page === "viewport") {
    return <ViewportFixture />;
  }

  if (page === "brush") {
    return <BrushFixture />;
  }

  if (page === "geometry") {
    return <GeometryFixture />;
  }

  if (page === "controlled") {
    return <ControlledFixture />;
  }

  if (page === "streaming") {
    return <StreamingFixture scripted={params.get("source") === "scripted"} />;
  }

  if (page === "monitoring") {
    return <MonitoringFixture />;
  }

  if (page === "projection") {
    return <ProjectionFixture />;
  }

  if (page === "scatter-identity") {
    return <ScatterIdentityFixture stable={params.get("stable") !== "0"} />;
  }

  if (page === "scatter-hit") {
    return <ScatterHitFixture />;
  }

  if (page === "composed") {
    return <ComposedFixture />;
  }

  if (page === "composed-axes") {
    return <ComposedAxesFixture />;
  }

  if (page === "stack") {
    return <StackFixture />;
  }

  if (page === "special") {
    return <SpecialFixture />;
  }

  if (page === "large-series") {
    return <LargeSeriesFixture />;
  }

  if (page === "cross-filter") return <DashboardCrossFilterDemo />;
  if (page === "dashboard") {
    return <DashboardFixture />;
  }

  if (page === "multi-pane") {
    return <MultiPaneFixture />;
  }

  if (page === "scatter-integrated") {
    const points = Math.min(50_000, Math.max(1, Number(params.get("points")) || 2_000));
    return (
      <IntegratedScatterFixture
        points={Math.floor(points)}
        comparison={params.get("protocol") === "comparison"}
        renderer={params.get("renderer") === "canvas" ? "canvas" : "svg"}
      />
    );
  }

  if (page === "canvas-probe") {
    return <CanvasProbeFixture />;
  }

  if (page === "export") {
    return <ExportFixture />;
  }

  if (page === "extended") {
    return <ExtendedChartsFixture />;
  }

  if (page === "a11y") {
    return <A11yFixture />;
  }

  if (page === "editorial") {
    return <EditorialFixture />;
  }

  if (page === "journalism") {
    return <JournalismFixture />;
  }

  if (page === "comparison") {
    return <ComparisonFixture />;
  }

  if (page === "small-multiples") {
    return <SmallMultiplesFixture />;
  }

  if (page === "survey") {
    return <SurveyFixture />;
  }

  if (page === "canton-map") {
    return <CantonMapFixture />;
  }

  if (page === "scrolly") {
    return <ScrollyFixture empty={params.get("empty") === "1"} />;
  }

  if (page === "csv-import") {
    return <CsvImportFixture />;
  }

  if (page === "editorial-editor") {
    return <EditorialEditorFixture />;
  }

  if (page === "bench") {
    const { bench, points } = parseBenchmarkParams(location.search);
    return <BenchmarkFixture kind={bench} pointCount={points} />;
  }

  const mode = params.get("mode") ?? "vertical";
  return <BarFixture mode={mode === "horizontal" ? "horizontal" : "vertical"} />;
};
