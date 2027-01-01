export interface EditorialLabels {
  sources: string;
  dataStand: string;
  credit: string;
  methodology: string;
  correction: string;
  table: string;
  draftWarning: string;
  missingTitle: string;
  missingSources: string;
  missingDataStand: string;
  downloadSvg: string;
  downloadPng: string;
  downloadCsv: string;
  downloadSourceCsv: string;
  filterNote: string;
}

export const defaultEditorialLabels: EditorialLabels = {
  sources: "Sources",
  dataStand: "Data as of",
  credit: "Chart",
  methodology: "Methodology",
  correction: "Correction",
  table: "Data table",
  draftWarning: "Draft is missing publication fields",
  missingTitle: "title",
  missingSources: "sources",
  missingDataStand: "data stand",
  downloadSvg: "Download SVG",
  downloadPng: "Download PNG",
  downloadCsv: "Download displayed data",
  downloadSourceCsv: "Download source data",
  filterNote: "Filter",
};

export const resolveEditorialLabels = (labels?: Partial<EditorialLabels>): EditorialLabels => ({
  ...defaultEditorialLabels,
  ...labels,
});
