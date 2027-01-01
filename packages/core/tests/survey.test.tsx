import { render } from "@testing-library/preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import {
  SurveyChart,
  SurveyIntervalChart,
  serializeSurveyCsv,
  serializeSurveyIntervalCsv,
} from "../src/charts/survey-chart";
import {
  SURVEY_NEUTRAL_POLICY,
  formatPercentagePointChange,
  percentagePointChange,
  prepareSurveyEstimate,
  prepareSurveyEstimates,
  prepareSurveyQuestion,
  roundSurveyPercent,
} from "../src/charts/survey-model";
import survey from "./fixtures/survey.json";
import type { SurveyEstimateInput, SurveyQuestionInput } from "../src/charts/survey-model";

const questions = survey.questions as SurveyQuestionInput[];
const estimates = survey.estimates as SurveyEstimateInput[];

describe("survey model", () => {
  it("uses the documented denominator and keeps weiss nicht apart from missing reports", () => {
    const prepared = prepareSurveyQuestion(questions[0]!);
    expect(prepared.denominator).toBe(200);
    expect(prepared.reported).toBe(192);
    expect(prepared.missingCount).toBe(8);
    expect(prepared.options.find((option) => option.key === "unknown")).toMatchObject({
      count: 16,
      share: 0.08,
      pole: "unknown",
    });
    expect(prepared.options.find((option) => option.key === "neutral")?.count).toBe(38);
    expect(SURVEY_NEUTRAL_POLICY).toBe("unsplit");
  });

  it("leaves shares undefined when the denominator is 0 and keeps the original counts", () => {
    const prepared = prepareSurveyQuestion({
      key: "empty",
      prompt: "Leer",
      denominator: 0,
      options: [{ key: "for", label: "Dafür", count: 4, pole: "positive" }],
    });
    expect(prepared.denominatorStatus).toBe("zero");
    expect(prepared.options[0]).toMatchObject({ count: 4, share: null, status: "undefined" });
    expect(prepared.missingCount).toBeNull();
  });

  it("keeps rounding differences instead of forcing the displayed percents to 100", () => {
    const prepared = prepareSurveyQuestion({
      key: "thirds",
      prompt: "Drittel",
      denominator: 3,
      options: [
        { key: "a", label: "A", count: 1, pole: "negative" },
        { key: "b", label: "B", count: 1, pole: "neutral" },
        { key: "c", label: "C", count: 1, pole: "positive" },
      ],
    });
    expect(prepared.options.map((option) => option.share)).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(prepared.options.map((option) => roundSurveyPercent(option.share!))).toEqual([
      33.3, 33.3, 33.3,
    ]);
    expect(prepared.roundedPercentSum).toBe(99.9);
  });

  it("reports 23 to 27 percent as +4 percentage points and a drop as a negative swing", () => {
    expect(percentagePointChange(23, 27)).toBe(4);
    expect(formatPercentagePointChange(4)).toBe("+4 Prozentpunkte");
    expect(percentagePointChange(40, 31)).toBe(-9);
    expect(formatPercentagePointChange(-9)).toBe("-9 Prozentpunkte");
  });

  it("keeps a host interval, a missing interval, overlapping bounds, and rejects crossed limits", () => {
    const rows = prepareSurveyEstimates(estimates);
    expect(rows.find((row) => row.key === "yes")).toMatchObject({
      status: "interval",
      lower: 41,
      estimate: 46,
      upper: 51,
      intervalLevel: "95%",
    });
    expect(prepareSurveyEstimate(estimates.find((row) => row.key === "point")!)).toMatchObject({
      status: "point",
      issue: "kein Intervall",
      lower: null,
      upper: null,
    });
    expect(rows.find((row) => row.key === "overlap-a")?.upper).toBe(30);
    expect(rows.find((row) => row.key === "overlap-b")?.lower).toBe(25);
    expect(rows.find((row) => row.key === "swing")).toMatchObject({
      status: "interval",
      estimate: -4,
    });
    expect(rows.find((row) => row.key === "bad")).toMatchObject({
      status: "invalid",
      issue: "Grenzen ungültig",
    });
  });
});

describe("survey charts", () => {
  it("renders SSR shares, unsplit neutral counts, and original CSV values", () => {
    const html = renderToString(<SurveyChart questions={questions} title="Umfrage" />);
    expect(html).toContain('data-survey-neutral="unsplit"');
    expect(html).toContain("weiss nicht");
    expect(html).toContain("fehlende Meldung");
    expect(html).toContain("Stichprobe 200");
    expect(serializeSurveyCsv(questions)).toContain("Neutral,neutral,38,0.19,value,200");
  });

  it("keeps the full neutral count in the diverging table and omits it from the signed stack", () => {
    const { container } = render(
      <SurveyChart
        questions={questions}
        view="diverging"
        title="Umfrage"
        width={640}
        height={220}
      />,
    );
    expect(container.querySelector("[data-kamod-survey]")?.getAttribute("data-survey-view")).toBe(
      "diverging",
    );
    expect(
      container.querySelector('[data-survey-option="transit:neutral"]')?.getAttribute("data-count"),
    ).toBe("38");
    expect(container.textContent).toContain("Neutral 38");
  });

  it("renders interval SSR with metadata, a missing interval, and no invented bounds", () => {
    const html = renderToString(<SurveyIntervalChart estimates={estimates} title="Intervalle" />);
    expect(html).toContain("Intervallniveau 95%");
    expect(html).toContain("kein Intervall");
    expect(html).toContain('data-interval-status="invalid"');
    expect(serializeSurveyIntervalCsv(estimates)).toContain("Dafür,41,46,51,Prozent,interval");
    expect(serializeSurveyIntervalCsv(estimates)).toContain("Neutral,,19,,Prozent,point");
  });
});
