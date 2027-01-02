import { SurveyIntervalChart, type SurveyEstimateInput } from "@kamod-ch/charts/survey";
import survey from "../../data/survey.json";

const estimates = survey.estimates as SurveyEstimateInput[];

export const SurveyIntervalDemo = () => (
  <div data-survey-interval-demo="">
    <SurveyIntervalChart estimates={estimates} title="Fiktive Schätzungen" width={640} />
  </div>
);
