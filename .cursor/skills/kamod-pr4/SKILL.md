---
name: kamod-pr4
description: Führt ausgewählte Arbeitsschritte zum Datenjournalismus in kamod-charts auf Basis von PR 4 aus. Manuell mit start, weiter, status oder einer Nummer von 00 bis 20 aufrufen.
disable-model-invocation: true
---

# Kamod Charts für den Datenjournalismus

Arbeite im geöffneten kamod-charts-Repository. Alle Pfade zu Aufgaben und Beispielen sind relativ zum Ordner dieser SKILL.md, regulär `.cursor/skills/kamod-pr4/`. Führe Shell-Befehle im Repository-Stamm aus. Eine Angabe hinter dem Skill-Namen ist der Auftrag des Nutzers, kein Shell-Befehl.

## Auswahl pro Aufruf

- Ohne Zusatz oder mit `status` nur lesend den aktuellen Branch, das Vorhandensein der PR-Module und den letzten Eintrag in PROGRESS.md prüfen. Gib die nächste passende Eingabe aus. Keine Installation, keine Tests und keine Dateien ändern.
- `start` bearbeitet 00–02 und den unten beschriebenen Abgleich des Bundle-Berichts. Beende diesen Durchlauf danach.
- `weiter` setzt den ersten offenen Arbeitsschritt aus PROGRESS.md fort. Ohne bisherigen Stand beginne mit start. Nach erfolgreichem Start folgen die Gruppen 03–05, 06–09 und 10–13, jeweils eine Gruppe je Aufruf. Nach 13 nur die Erweiterungen anbieten. Bei offenen Fehlern zunächst die betroffenen Schritte prüfen, keine fertigen Änderungen wiederholen.
- Eine einzelne Zahl wie `07` oder ein Bereich wie `03-05` wählt nur diese Aufgaben aus. Prüfe deren Voraussetzungen. Die Aufgaben 14–19 setzen den Pilot voraus, 20 zusätzlich 19. Erledige nur die gewünschte Auswahl. Bei unklarer Eingabe zeige die möglichen Aufträge.
- Lies die gemeinsamen Regeln hier und die jeweilige Aufgabe in `references/NN.md` erst bei Bedarf. Für 05 und 10–20 auch `references/daten.md` und die jeweils relevanten Dateien aus `fixtures/` lesen. Bei ausdrücklicher Auswahl von 00 nur die Bestandsaufnahme durchführen und den Befund im Chat ausgeben.

## Start mit aktuellem Stand

Der Ausgangstext von 00–02 bezieht sich auf einen historischen CI-Lauf. Schon beim [Commit c29cea3](https://github.com/kamod-ch/kamod-charts/commit/c29cea3852bece46474cf42e61c6afd91eb201b6) waren die Browserfälle in [CI 53141307344](https://github.com/kamod-ch/kamod-charts/actions/runs/53141307344) grün. Der Bundle-Job meldete einen abweichenden Report. Neuere lokale Änderungen und tatsächliche Testergebnisse haben Vorrang.

1. Beginne mit 00. Liegt nur ein älteres main ohne die benötigten APIs vor, nenne den Befund und wechsle keinen Branch. Lass bestehende Arbeit unangetastet.
2. Werte die tatsächlichen Testresultate für 01 und 02 aus. Wenn beide Fälle bereits mit hinreichender Testabdeckung bestehen, kennzeichne sie als verifiziert. Ändere ihren Code dann nicht. Bei reproduzierbaren Fehlern bearbeite nur die betroffenen Pfade. Führe nach Änderungen die gezielten Tests und die ganze Browser-Suite aus.
3. Prüfe den CI-Schritt in .github/workflows/ci.yml. Prüfe vor dem Generieren mit git status --short -- docs/bundle-size.md auf fremde Änderungen. Falls vorhanden, unangetastet lassen und als offen vermerken. Sonst pnpm size:report ausführen und git diff -- docs/bundle-size.md lesen. Prüfe mit einem zweiten Lauf, dass die Berichtsausgabe bytegleich reproduzierbar ist. Lass nur eine nachvollziehbare, reproduzierbare Aktualisierung dieses Reports im Arbeitsbaum. Vergleiche Grössen und geänderte Chunk-Namen. Bei unerwartetem Wachstum die Ursache untersuchen. CI-Prüfungen nicht abschwächen. Ein neuer, noch nicht eingecheckter Bericht erzeugt erwartungsgemäss eine Git-Differenz. Weise darauf hin und melde keinen grünen Remote-Lauf ohne Beleg.
4. Gib einen kurzen Prüfbericht mit dem nächsten Aufruf aus.

## Arbeitsstand zwischen Chats

Nach jeder bearbeiteten Aufgabe ausser rein lesenden Aufträgen aktualisiere in diesem Skill-Ordner `PROGRESS.md` als lokalen Arbeitsnachweis. Lege die Datei mit einer kurzen Tabelle an, falls sie fehlt. Vermerke Nummer, Branch, kurze HEAD-SHA, betroffene Dateien, ausgeführte Prüfungen und Resultat, Status (erledigt, verifiziert, offen oder blockiert) und nächste Nummer. Führe den Berichtabgleich des Starts zusätzlich als A-Bericht. Vorherige Einträge aufbewahren. Keine vertraulichen Ausgaben speichern. Bei verändertem Arbeitsstand die Voraussetzungen neu prüfen. Die Notiz dient der Orientierung und ersetzt keine Verifikation. Keine anderen Dateien im Skill ändern. Kopiere die benötigten Testdaten in die regulären Projekt-Fixtures, wenn sie dauerhaft für Tests oder Demos gebraucht werden. Produktionscode darf den Skill nicht importieren.

## Gemeinsame Regeln

Arbeite auf Basis von kamod-charts PR #4 (feat/recharts, Referenz f6d02eb). Der lokale Stand hat Vorrang. Prüfe git status und die geltenden Anweisungen. Erhalte fremde Änderungen, wechsle keinen Branch und führe keine Git-Schreiboperationen, Releases oder externen Veröffentlichungen aus. Falls der Stand neuer ist, prüfe vorhandene Lösungen und ergänze nur belegte Lücken. Setze die Aufgabe vollständig um, einschliesslich Tests und knapper englischer Projektdokumentation. Antworte auf Deutsch.

Verwende Preact, TypeScript strict, pnpm und die vorhandenen skalierbaren SVG- und SSR-Pfade. Keine React-Kompatibilitätsschicht oder zusätzliche persistente Runtime. Neue Namen sind Vorschläge. Verifiziere Exports und halte bestehende Verträge stabil. Lies die relevanten Dateien und Tests vor Änderungen. Relative Pfade wie charts/ oder spec/ bezeichnen packages/core/src/. Bei neuen öffentlichen Einstiegen auch tsup, Paket-Exports, Deklarationen und gebaute Consumer prüfen. JSON darf nur deklarative Werte und vom Host bereitgestellte Daten nutzen.

Nach jeder Änderung gezielte Tests, pnpm typecheck, pnpm lint (oxlint .) und pnpm format:check (oxfmt --check .) ausführen. Formatiere nur selbst bearbeitete Dateien mit pnpm exec oxfmt --write und konkreten Pfaden. Bei UI-Änderungen passende Playwright-Tests mit echter Interaktion ergänzen, bei Docs pnpm docs:build. Keine übersprungenen Tests, blind erhöhten Timeouts oder abgeschwächten Assertions. Melde tatsächliche Resultate, bekannte Ausgangsfehler und offene Prüfungen getrennt. Fehlt eine Voraussetzung, erledige unabhängige Teile und benenne genau, was blockiert ist.

## Aufgabenindex

- [00 · Bestandsaufnahme und reproduzierbarer Start](references/00.md)
- [01 · Donut per Tastatur filtern](references/01.md)
- [02 · Tastaturzoom über mehrere Panels](references/02.md)
- [03 · Jahre, Zahlen und Zeitachsen korrekt formatieren](references/03.md)
- [04 · Fehlende Messwerte in gestapelten Flächen](references/04.md)
- [05 · Vollständigkeit berechneter Summen](references/05.md)
- [06 · EditorialChart und zugänglicher Artikelrahmen](references/06.md)
- [07 · Linien am Ende direkt beschriften](references/07.md)
- [08 · Annotationen für Mobile und Desktop](references/08.md)
- [09 · Vollständiger SVG-, PNG- und CSV-Export](references/09.md)
- [10 · Editorial JSON auf ChartSpec v1 aufbauen](references/10.md)
- [11 · Rangliste als grafische Tabelle](references/11.md)
- [12 · Pilotartikel mit Kantonsfilter](references/12.md)
- [13 · Abnahme des Redaktionspiloten](references/13.md)
- [14 · Dumbbell und Slope für Vorher-nachher-Vergleiche](references/14.md)
- [15 · Small Multiples und gemeinsame Skalen](references/15.md)
- [16 · Umfragen, Anteile und Unsicherheit](references/16.md)
- [17 · Kantonskarte als getrennte Erweiterung](references/17.md)
- [18 · Scrollytelling ohne erzwungenes Scrollen](references/18.md)
- [19 · CSV-Import und prüfbarer Datensnapshot](references/19.md)
- [20 · Lokaler Editor und Übergabe an ein CMS](references/20.md)
