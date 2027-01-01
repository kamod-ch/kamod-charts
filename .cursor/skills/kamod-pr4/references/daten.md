# Fiktive Daten und Erwartungen

Die Daten sind erfunden und dienen ausschliesslich der Prüfung. Die drei Kantone bilden keine gesamtschweizerische Statistik. CSV-Leerfelder werden zu `null`, Jahreszahlen und Werte zu Zahlen. Die Reihenfolge ist für `sourceIndices` relevant.

```csv
year,canton,points
2024,ZH,60
2024,BE,40
2024,TI,0
2025,ZH,75
2025,BE,
2025,TI,5
2026,ZH,90
2026,BE,60
2026,TI,10
```

| Auswahl | 2024 | 2025 | 2026 |
|---|---:|---:|---:|
| Alle drei | 100 | Lücke · 2 von 3 gemeldet | 160 |
| ZH | 60 | 75 | 90 |
| BE | 40 | Lücke | 60 |
| TI | 0 | 5 | 10 |

**Wichtig für 05 und 12** – die bisherige Aggregation liefert für 2025 den mathematisch korrekten Teilwert 80. Der redaktionelle Status entscheidet, ob dieser als vollständige Summe dargestellt werden darf. Der v1-Vertrag alleine erzwingt diese Regel nicht. `count` erkennt keine komplett fehlende Zeile. Prüfe deshalb zusätzlich die erwarteten Gebietsschlüssel.

Der Skill enthält in `fixtures/` die Daten, je ein gültiges Chart- und Dashboard-Beispiel und `check.mjs`. Mit dem ZIP lässt sich die Ausgangslogik nach `pnpm --filter @kamod-ch/charts build` prüfen. Lege dazu die fünf Fixture-Dateien zusammen in einen freien temporären Unterordner innerhalb von `packages/core/`, damit die Paket-Selbstreferenz auf den lokalen Build zeigt. Bei einem Ordner namens `local-journalism-check` lautet der Befehl vom Repo-Stamm aus `node packages/core/local-journalism-check/check.mjs`. Das Skript liest die Dateien relativ zu sich selbst. Es prüft Parser, Aufbereitung, Filter, Reset und Herkunft, keine Browserdarstellung. Halte temporäre Prüfdateien aus dem Diff heraus.

