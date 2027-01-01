# Kamod PR4 Arbeitsstand

| Nr | Branch | HEAD | Dateien | Prüfungen | Resultat | Status | Nächste |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 00 | feat/recharts | c29cea3 | keine | git status, API-Kartierung, Fixture-Check, CI=1 Playwright dashboard-filters + multi-pane | Basis vorhanden; beide Browserfälle grün; Fixture-Check OK | erledigt | 01 |
| 01 | feat/recharts | c29cea3 | keine | dashboard-filters.test.tsx, E2E dreimal ohne Retry, pnpm test:browser | Home/Enter auf dem Produkt-Donut ergibt 4 Tage; 40/40 Browserfälle grün | verifiziert | 02 |
| 02 | feat/recharts | c29cea3 | keine | chart-group, x-viewport, Scatter-Tests, E2E dreimal ohne Retry, pnpm test:browser | Alt+= im Scatter-Panel ändert den geteilten Bereich; Achsen bleiben synchron | verifiziert | 03 |
| A-Bericht | feat/recharts | c29cea3 | docs/bundle-size.md | pnpm size:report zweimal, git diff -- docs/bundle-size.md | Total 695422 → 695681 Bytes; zweiter Lauf bytegleich; Bericht noch nicht eingecheckt | erledigt | 03 |
