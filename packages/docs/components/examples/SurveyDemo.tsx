import { useState } from "preact/hooks";
import {
  SurveyChart,
  formatPercentagePointChange,
  percentagePointChange,
  type SurveyQuestionInput,
  type SurveyView,
} from "@kamod-ch/charts/survey";
import survey from "../../data/survey.json";

const questions = survey.questions as SurveyQuestionInput[];

export const SurveyDemo = () => {
  const [view, setView] = useState<SurveyView>("share");
  const delta = percentagePointChange(survey.change.startPercent, survey.change.endPercent);
  return (
    <div data-survey-demo="">
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
        <button type="button" data-survey-view-set="share" onClick={() => setView("share")}>
          100% bars
        </button>
        <button type="button" data-survey-view-set="diverging" onClick={() => setView("diverging")}>
          Diverging
        </button>
      </div>
      <p data-survey-change="">
        {survey.change.startPercent}% to {survey.change.endPercent}% is{" "}
        {formatPercentagePointChange(delta)}.
      </p>
      <SurveyChart questions={questions} view={view} title="Fiktive Umfrage" width={640} />
    </div>
  );
};
