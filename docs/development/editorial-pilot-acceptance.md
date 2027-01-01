# Editorial pilot acceptance

Fictional charging-point rows only. Three cantons, not a national statistic.

| Case                             | Expectation                                                   | Result | Evidence                                                         |
| -------------------------------- | ------------------------------------------------------------- | ------ | ---------------------------------------------------------------- |
| ChartSpec v1 and OpenUI          | Existing v1 files still parse                                 | green  | `editorial-spec.test.tsx`, `journalism-pilot.test.ts`            |
| EditorialSpec                    | Wrapper around ChartSpec v1, closed objects, host data only   | green  | `parseEditorialSpec`, `EDITORIAL_SPEC_JSON_SCHEMA`               |
| Incomplete 2025 sum              | v1 aggregate stays 80 internally; display is a gap            | green  | `prepareEditorialSpecData`, docs SSR HTML                        |
| VisualTable 2026                 | ZH 90, BE 60, TI 10; missing last                             | green  | `visual-table.test.tsx`, journalism fixture                      |
| Canton filter                    | One `region` controller; ranking stays constant               | green  | `e2e/journalism.spec.ts`, docs journalism test                   |
| Two articles                     | Filter state stays isolated                                   | green  | journalism e2e and docs test                                     |
| Viewports                        | 320 / 390 / 768 readable, labels not clipped                  | green  | journalism e2e and fixture screenshots                           |
| SSR                              | Overall story readable without JavaScript                     | green  | `packages/docs/dist/examples/charging-infrastructure/index.html` |
| Slim line/bar                    | Consumer line and bar sizes unchanged                         | green  | `pnpm consumer:report`                                           |
| Editorial consumer               | Real `@kamod-ch/charts/editorial` scenario; PNG stays dynamic | green  | editorial scenario, PNG 2472 bytes dynamic                       |
| Package exports                  | New editorial symbols in dist and types                       | green  | `pnpm test:exports`, `pnpm smoke:consumer`                       |
| Screen reader                    | Manual NVDA/VoiceOver pass                                    | open   | `docs/development/manual-screenreader-checklist.md`              |
| 200% zoom, touch, reduced motion | Spot-check remaining                                          | open   | not fully automated in this pass                                 |

Migration: ChartSpec v1 and Dashboard v1 are unchanged. Editorial JSON is a separate wrapper. Import `@kamod-ch/charts/editorial`. Do not put completeness fields into closed v1 chart objects.
