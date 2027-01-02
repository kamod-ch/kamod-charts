import { useState } from "preact/hooks";
import {
  SurveyChart,
  SurveyIntervalChart,
  formatPercentagePointChange,
  percentagePointChange,
  type SurveyEstimateInput,
  type SurveyQuestionInput,
  type SurveyView,
} from "@kamod-ch/charts/survey";
import survey from "../../docs/data/survey.json";

const questions = survey.questions as SurveyQuestionInput[];
const estimates = survey.estimates as SurveyEstimateInput[];

export const SurveyFixture = () => {
  const [view, setView] = useState<SurveyView>("share");
  const delta = percentagePointChange(survey.change.startPercent, survey.change.endPercent);
  return (
    <main data-testid="survey-fixture">
      <button type="button" data-survey-view-set="share" onClick={() => setView("share")}>
        100% bars
      </button>
      <button type="button" data-survey-view-set="diverging" onClick={() => setView("diverging")}>
        Diverging
      </button>
      <p data-survey-change="">{formatPercentagePointChange(delta)}</p>
      <SurveyChart questions={questions} view={view} title="Fiktive Umfrage" width={640} />
      <SurveyIntervalChart estimates={estimates} title="Fiktive Schätzungen" width={640} />
    </main>
  );
};
