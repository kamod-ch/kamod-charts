import { BarChart } from "./bar-chart";
import { ScatterChart } from "./scatter-chart";
import { serializeChartDataCsv } from "../export/csv";
import {
  SURVEY_NEUTRAL_POLICY,
  formatSurveyPercent,
  prepareSurveyEstimates,
  prepareSurveyQuestions,
  roundSurveyPercent,
  surveyEstimateDomain,
  surveyMetadataLine,
  type PreparedSurveyEstimate,
  type PreparedSurveyQuestion,
  type SurveyEstimateInput,
  type SurveyPole,
  type SurveyQuestionInput,
} from "./survey-model";

export type SurveyView = "share" | "diverging";

export interface SurveyChartProps {
  questions: readonly SurveyQuestionInput[];
  view?: SurveyView;
  width?: number;
  height?: number;
  title?: string;
}

export interface SurveyIntervalChartProps {
  estimates: readonly SurveyEstimateInput[];
  width?: number;
  height?: number;
  title?: string;
}

export {
  SURVEY_NEUTRAL_POLICY,
  formatPercentagePointChange,
  formatSurveyPercent,
  percentagePointChange,
  prepareSurveyEstimate,
  prepareSurveyEstimates,
  prepareSurveyQuestion,
  prepareSurveyQuestions,
  roundSurveyPercent,
  surveyEstimateDomain,
  surveyMetadataLine,
} from "./survey-model";
export type {
  PreparedSurveyEstimate,
  PreparedSurveyQuestion,
  SurveyEstimateInput,
  SurveyEstimateStatus,
  SurveyOptionInput,
  SurveyOptionShare,
  SurveyPole,
  SurveyQuestionInput,
  SurveyShareStatus,
} from "./survey-model";

const POLE_COLOR: Record<SurveyPole | "missing", string> = {
  negative: "#b45309",
  neutral: "#64748b",
  positive: "#2563eb",
  unknown: "#7c3aed",
  missing: "#94a3b8",
};

type SurveyBarRow = {
  key: string;
  prompt: string;
} & Record<string, string | number | null>;

const percentPoints = (share: number | null): number | null => (share == null ? null : share * 100);

const shareSeries = (questions: readonly PreparedSurveyQuestion[]) => {
  const seen = new Map<string, { id: string; label: string; color: string }>();
  for (const question of questions) {
    for (const option of question.options) {
      if (!seen.has(option.key)) {
        seen.set(option.key, {
          id: option.key,
          label: option.label,
          color: POLE_COLOR[option.pole],
        });
      }
    }
    if ((question.missingCount ?? 0) > 0 && !seen.has("missing")) {
      seen.set("missing", {
        id: "missing",
        label: "fehlende Meldung",
        color: POLE_COLOR.missing,
      });
    }
  }
  return [...seen.values()];
};

const divergingSeries = (questions: readonly PreparedSurveyQuestion[]) => {
  const seen = new Map<string, { id: string; label: string; color: string }>();
  for (const question of questions) {
    for (const option of question.options) {
      if (option.pole !== "negative" && option.pole !== "positive") {
        continue;
      }
      if (!seen.has(option.key)) {
        seen.set(option.key, {
          id: option.key,
          label: option.label,
          color: POLE_COLOR[option.pole],
        });
      }
    }
  }
  return [...seen.values()];
};

const shareRows = (
  questions: readonly PreparedSurveyQuestion[],
  series: readonly { id: string }[],
): SurveyBarRow[] =>
  questions.map((question) => {
    const row: SurveyBarRow = { key: question.key, prompt: question.prompt };
    for (const entry of series) {
      if (entry.id === "missing") {
        row[entry.id] = percentPoints(question.missingShare);
        continue;
      }
      const option = question.options.find((item) => item.key === entry.id);
      row[entry.id] = percentPoints(option?.share ?? null);
    }
    return row;
  });

const divergingRows = (
  questions: readonly PreparedSurveyQuestion[],
  series: readonly { id: string }[],
): SurveyBarRow[] =>
  questions.map((question) => {
    const row: SurveyBarRow = { key: question.key, prompt: question.prompt };
    for (const entry of series) {
      const option = question.options.find((item) => item.key === entry.id);
      const points = percentPoints(option?.share ?? null);
      if (points == null) {
        row[entry.id] = null;
        continue;
      }
      row[entry.id] = option?.pole === "negative" ? -points : points;
    }
    return row;
  });

const shareDomain = (questions: readonly PreparedSurveyQuestion[]): [number, number] => {
  let max = 100;
  for (const question of questions) {
    if (question.denominatorStatus !== "documented") {
      continue;
    }
    const total =
      question.options.reduce((sum, option) => sum + (option.share ?? 0), 0) +
      (question.missingShare ?? 0);
    max = Math.max(max, total * 100);
  }
  return [0, max];
};

const divergingDomain = (questions: readonly PreparedSurveyQuestion[]): [number, number] => {
  let extent = 100;
  for (const question of questions) {
    const negative = question.options
      .filter((option) => option.pole === "negative")
      .reduce((sum, option) => sum + (option.share ?? 0), 0);
    const positive = question.options
      .filter((option) => option.pole === "positive")
      .reduce((sum, option) => sum + (option.share ?? 0), 0);
    extent = Math.max(extent, negative * 100, positive * 100);
  }
  return [-extent, extent];
};

const originalCount = (question: PreparedSurveyQuestion | undefined, seriesId: string): string => {
  if (!question) {
    return "—";
  }
  if (seriesId === "missing") {
    return question.missingCount == null ? "—" : String(question.missingCount);
  }
  const option = question.options.find((item) => item.key === seriesId);
  return option?.count == null ? "fehlende Meldung" : String(option.count);
};

export const serializeSurveyCsv = (questions: readonly SurveyQuestionInput[]): string => {
  const rows = prepareSurveyQuestions(questions).flatMap((question) => [
    ...question.options.map((option) => ({
      question: question.prompt,
      option: option.label,
      pole: option.pole,
      count: option.count,
      share: option.share,
      status: option.status,
      denominator: question.denominator,
    })),
    {
      question: question.prompt,
      option: "fehlende Meldung",
      pole: "missing",
      count: question.missingCount,
      share: question.missingShare,
      status: question.missingCount == null ? "undefined" : "value",
      denominator: question.denominator,
    },
  ]);
  return serializeChartDataCsv({
    data: rows,
    columns: [
      { key: "question", header: "question", value: (row) => row.question },
      { key: "option", header: "option", value: (row) => row.option },
      { key: "pole", header: "pole", value: (row) => row.pole },
      { key: "count", header: "count", value: (row) => row.count },
      { key: "share", header: "share", value: (row) => row.share },
      { key: "status", header: "status", value: (row) => row.status },
      { key: "denominator", header: "denominator", value: (row) => row.denominator },
    ],
  });
};

export const serializeSurveyIntervalCsv = (estimates: readonly SurveyEstimateInput[]): string => {
  const rows = prepareSurveyEstimates(estimates);
  return serializeChartDataCsv({
    data: rows,
    columns: [
      { key: "label", header: "label", value: (row) => row.label },
      { key: "lower", header: "lower", value: (row) => row.lower },
      { key: "estimate", header: "estimate", value: (row) => row.estimate },
      { key: "upper", header: "upper", value: (row) => row.upper },
      { key: "unit", header: "unit", value: (row) => row.unit },
      { key: "status", header: "status", value: (row) => row.status },
      { key: "sample", header: "sample", value: (row) => row.sample },
      { key: "period", header: "period", value: (row) => row.period },
      { key: "client", header: "client", value: (row) => row.client },
      { key: "method", header: "method", value: (row) => row.method },
      { key: "intervalLevel", header: "intervalLevel", value: (row) => row.intervalLevel },
    ],
  });
};

const countText = (count: number | null, status: string): string => {
  if (status === "missing" || count == null) {
    return "fehlende Meldung";
  }
  return String(count);
};

export const SurveyChart = ({
  questions,
  view = "share",
  width = 640,
  height,
  title = "Survey",
}: SurveyChartProps) => {
  const prepared = prepareSurveyQuestions(questions);
  const drawable = prepared.filter((question) => question.denominatorStatus === "documented");
  const series = view === "diverging" ? divergingSeries(drawable) : shareSeries(drawable);
  const rows = view === "diverging" ? divergingRows(drawable, series) : shareRows(drawable, series);
  const chartHeight = height ?? Math.max(180, drawable.length * 56 + 72);
  const first = prepared[0];
  const meta = first
    ? surveyMetadataLine({
        sampleLabel: first.sampleLabel,
        sample: first.denominatorStatus === "documented" ? first.denominator : null,
        period: first.period,
        client: first.client,
        method: first.method,
      })
    : "";

  return (
    <section
      data-kamod-survey=""
      data-survey-view={view}
      data-survey-neutral={SURVEY_NEUTRAL_POLICY}
      aria-label={title}
    >
      {meta ? <p data-survey-meta="">{meta}</p> : null}
      <p data-survey-neutral-note="">
        Neutrale Antworten bleiben ungeteilt. Die divergierende Ansicht legt sie nicht hälftig auf
        beide Seiten.
      </p>
      {drawable.length > 0 && series.length > 0 ? (
        <BarChart
          data={rows}
          xKey="prompt"
          series={series.map((entry) => ({
            key: (datum: SurveyBarRow) => {
              const value = datum[entry.id];
              return typeof value === "number" ? value : null;
            },
            id: entry.id,
            label: entry.label,
            color: entry.color,
          }))}
          orientation="horizontal"
          stacked
          grouped={false}
          showLegend
          tooltip={{
            render: (context) => {
              const question = drawable[context.index];
              return (
                <div data-survey-tooltip="">
                  <strong>{question?.prompt}</strong>
                  {context.seriesValues.map((item) => (
                    <div key={item.id}>
                      {item.label}: {originalCount(question, item.id)}
                      {item.value == null
                        ? ""
                        : ` · ${roundSurveyPercent(Math.abs(item.value) / 100)}%`}
                    </div>
                  ))}
                </div>
              );
            },
          }}
          valueLabels={{
            format: (value) => `${roundSurveyPercent(Math.abs(value) / 100)}%`,
          }}
          yDomain={view === "diverging" ? divergingDomain(drawable) : shareDomain(drawable)}
          width={width}
          height={chartHeight}
          title={title}
          margin={{ top: 12, right: 36, bottom: 28, left: 132 }}
        />
      ) : (
        <p data-survey-empty="">Kein dokumentierter Nenner.</p>
      )}
      {prepared.map((question) => (
        <p
          key={question.key}
          data-survey-question={question.key}
          data-denominator={question.denominator}
          data-denominator-status={question.denominatorStatus}
          data-missing={question.missingCount ?? ""}
          data-unknown={question.options.find((option) => option.pole === "unknown")?.count ?? ""}
          data-neutral={question.options.find((option) => option.pole === "neutral")?.count ?? ""}
          data-rounded-sum={question.roundedPercentSum ?? ""}
        >
          {question.prompt}: Nenner {question.denominator}
          {question.denominatorStatus === "documented" ? "" : " · Anteil nicht definiert"}
          {question.options
            .filter((option) => option.pole === "neutral" || option.pole === "unknown")
            .map(
              (option) =>
                ` · ${option.label} ${countText(option.count, option.status)}${
                  option.share == null ? "" : ` (${formatSurveyPercent(option.share)})`
                }`,
            )
            .join("")}
          {question.missingCount != null && question.missingCount > 0
            ? ` · fehlende Meldung ${question.missingCount}`
            : ""}
        </p>
      ))}
      <table data-kamod-survey-table="">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Frage</th>
            <th scope="col">Antwort</th>
            <th scope="col">Anzahl</th>
            <th scope="col">Anteil</th>
            <th scope="col">Nenner</th>
          </tr>
        </thead>
        <tbody>
          {prepared.flatMap((question) => [
            ...question.options.map((option) => (
              <tr
                key={`${question.key}-${option.key}`}
                data-survey-option={`${question.key}:${option.key}`}
                data-pole={option.pole}
                data-count={option.count ?? ""}
              >
                <th scope="row">{question.prompt}</th>
                <td>{option.label}</td>
                <td>{countText(option.count, option.status)}</td>
                <td>{formatSurveyPercent(option.share)}</td>
                <td>{question.denominator}</td>
              </tr>
            )),
            <tr
              key={`${question.key}-missing`}
              data-survey-option={`${question.key}:missing`}
              data-pole="missing"
              data-count={question.missingCount ?? ""}
            >
              <th scope="row">{question.prompt}</th>
              <td>fehlende Meldung</td>
              <td>{question.missingCount == null ? "—" : String(question.missingCount)}</td>
              <td>{formatSurveyPercent(question.missingShare)}</td>
              <td>{question.denominator}</td>
            </tr>,
          ])}
        </tbody>
      </table>
      <pre data-survey-csv="" hidden>
        {serializeSurveyCsv(questions)}
      </pre>
    </section>
  );
};

const estimateText = (row: PreparedSurveyEstimate): string => {
  if (row.status === "missing") {
    return "keine Schätzung";
  }
  if (row.status === "invalid") {
    return row.issue ?? "ungültig";
  }
  const unit = row.unit ? ` ${row.unit}` : "";
  if (row.status === "point") {
    return `${row.estimate}${unit} · kein Intervall`;
  }
  return `${row.lower}–${row.upper}${unit}`;
};

export const SurveyIntervalChart = ({
  estimates,
  width = 640,
  height = 280,
  title = "Survey intervals",
}: SurveyIntervalChartProps) => {
  const prepared = prepareSurveyEstimates(estimates);
  const plotted = prepared.filter(
    (row): row is PreparedSurveyEstimate & { estimate: number } =>
      (row.status === "interval" || row.status === "point") && row.estimate != null,
  );
  const domain = surveyEstimateDomain(prepared);
  const first = prepared[0];
  const meta = first
    ? surveyMetadataLine({
        sample: first.sample,
        period: first.period,
        client: first.client,
        method: first.method,
        intervalLevel: first.intervalLevel,
        unit: first.unit,
      })
    : "";

  return (
    <section data-kamod-survey-interval="" aria-label={title}>
      {meta ? <p data-survey-interval-meta="">{meta}</p> : null}
      {plotted.length > 0 ? (
        <ScatterChart
          data={plotted}
          xKey="label"
          xScale="band"
          series={[{ key: "estimate", id: "estimate", label: first?.unit ?? "Schätzung" }]}
          referenceSegments={plotted.flatMap((row) =>
            row.status === "interval" && row.lower != null && row.upper != null
              ? [
                  {
                    id: row.key,
                    start: { x: row.label, y: row.lower },
                    end: { x: row.label, y: row.upper },
                  },
                ]
              : [],
          )}
          yDomain={[domain.min, domain.max]}
          width={width}
          height={height}
          title={title}
          tooltip
        />
      ) : (
        <p data-survey-interval-empty="">Keine endliche Schätzung.</p>
      )}
      <table data-kamod-survey-interval-table="">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Schätzung</th>
            <th scope="col">Intervall</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {prepared.map((row) => (
            <tr
              key={row.key}
              data-interval-key={row.key}
              data-interval-status={row.status}
              data-estimate={row.estimate ?? ""}
              data-lower={row.lower ?? ""}
              data-upper={row.upper ?? ""}
            >
              <th scope="row">{row.label}</th>
              <td>
                {row.estimate == null ? "—" : `${row.estimate}${row.unit ? ` ${row.unit}` : ""}`}
              </td>
              <td>{estimateText(row)}</td>
              <td>{row.status === "point" ? "kein Intervall" : row.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <pre data-survey-interval-csv="" hidden>
        {serializeSurveyIntervalCsv(estimates)}
      </pre>
    </section>
  );
};
