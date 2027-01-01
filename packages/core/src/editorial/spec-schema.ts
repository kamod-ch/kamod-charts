import { CHART_SPEC_JSON_SCHEMA } from "../spec/schema";

const text = { type: "string", minLength: 1, maxLength: 256 };
const closed = (properties: Record<string, unknown>, required: readonly string[] = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});

export const EDITORIAL_SPEC_JSON_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://kamod-ch.github.io/kamod-charts/editorial-spec.v1.json",
  ...closed(
    {
      version: { const: 1 },
      chart: CHART_SPEC_JSON_SCHEMA,
      snapshot: { type: "string", minLength: 1, maxLength: 128 },
      meta: closed({
        title: text,
        subtitle: text,
        unit: text,
        takeaway: { type: "string", minLength: 1, maxLength: 4096 },
        sources: {
          type: "array",
          maxItems: 8,
          items: closed(
            {
              label: text,
              href: { type: "string", pattern: "^https?://" },
            },
            ["label", "href"],
          ),
        },
        dataStand: text,
        credit: text,
        methodology: { type: "string", minLength: 1, maxLength: 4096 },
        correction: { type: "string", minLength: 1, maxLength: 4096 },
        filterNote: text,
        status: { enum: ["draft", "publication"] },
      }),
      format: closed({
        locale: { type: "string", minLength: 1, maxLength: 32 },
        timeZone: { type: "string", minLength: 1, maxLength: 64 },
        x: closed({
          kind: { enum: ["auto", "number", "year", "date"] },
          unit: { type: "string", minLength: 1, maxLength: 32 },
        }),
        y: closed({
          kind: { enum: ["auto", "number", "year", "date"] },
          unit: { type: "string", minLength: 1, maxLength: 32 },
        }),
      }),
      completeness: closed(
        {
          periodField: text,
          valueField: text,
          validField: text,
          expectedField: text,
          keyField: text,
          expectedKeys: {
            type: "array",
            maxItems: 64,
            items: { type: ["string", "number"] },
          },
        },
        ["periodField", "valueField", "validField", "expectedField"],
      ),
      endLabels: {
        oneOf: [
          { type: "boolean" },
          closed({
            showValue: { type: "boolean" },
            stale: { enum: ["period", "hide-value"] },
          }),
        ],
      },
      callouts: {
        type: "array",
        maxItems: 8,
        items: closed(
          {
            id: text,
            x: { type: ["string", "number"] },
            y: { type: "number" },
            seriesId: text,
            title: text,
            text: { type: "string", minLength: 1, maxLength: 4096 },
            mobileText: { type: "string", minLength: 1, maxLength: 4096 },
            preferred: { enum: ["top", "bottom", "left", "right"] },
            priority: { type: "number" },
          },
          ["x", "title", "text"],
        ),
      },
    },
    ["version", "chart", "meta"],
  ),
};
