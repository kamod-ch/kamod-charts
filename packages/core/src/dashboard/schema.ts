import { CHART_SPEC_JSON_SCHEMA } from "../spec/schema";
const { $schema: _draft, ...chartSchema } = CHART_SPEC_JSON_SCHEMA;
const id = { type: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$" };
const closed = <T extends Record<string, unknown>>(
  properties: T,
  required: readonly string[] = [],
) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const int = (minimum: number, maximum: number) => ({ type: "integer", minimum, maximum });
const distance = { type: "number", minimum: 0 };
const filterField = closed(
  {
    panel: id,
    field: {
      type: "string",
      minLength: 1,
      maxLength: 256,
      pattern: "\\S",
      not: { enum: ["__proto__", "constructor", "prototype"] },
    },
  },
  ["panel", "field"],
);
/** Structural schema; parseDashboardSpec additionally checks IDs, references, scale compatibility and layout ownership. */
export const DASHBOARD_SPEC_JSON_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  title: "Kamod Dashboard Spec v1",
  ...closed(
    {
      version: { const: 1 },
      title: { type: "string", minLength: 1, maxLength: 256, pattern: "\\S" },
      description: { type: "string", maxLength: 4096 },
      layout: closed({ columns: int(1, 4), minColumnWidth: int(200, 1200), gap: int(0, 48) }),
      groups: {
        type: "array",
        maxItems: 12,
        items: closed(
          {
            id,
            xScale: { enum: ["point", "band", "time", "linear"] },
            zoom: { type: "boolean" },
            maxDistance: distance,
          },
          ["id", "xScale"],
        ),
      },
      filters: {
        type: "array",
        maxItems: 12,
        items: closed(
          {
            id,
            label: { type: "string", minLength: 1, maxLength: 256, pattern: "\\S" },
            source: filterField,
            targets: { type: "array", minItems: 1, maxItems: 24, items: filterField },
          },
          ["id", "label", "targets"],
        ),
      },
      panels: {
        type: "array",
        minItems: 1,
        maxItems: 24,
        items: closed(
          {
            id,
            group: id,
            maxDistance: distance,
            chart: {
              allOf: [
                { $ref: "#/$defs/chart" },
                { required: ["dataset", "title"], properties: { dataset: id } },
              ],
            },
          },
          ["id", "chart"],
        ),
      },
    },
    ["version", "title", "panels"],
  ),
  $defs: { chart: chartSchema },
};
