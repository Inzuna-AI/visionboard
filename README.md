# Visionboard 2027

Ziele als Mindmap im Liquid-Glass-Look, mit operativem Dashboard. Web-App (PWA) ohne Login, aufgebaut wie der Organizer.

- `visionboard` (öffentlich): dieser Code, online über GitHub Pages. **Hier liegen keine echten Ziele, Beträge oder Token.** Die Testversion zeigt frei erfundene Beispieldaten (`src/lib/demo.ts`).
- `visionboard-daten` (privat): die echten Daten als `data.json`. Die App legt die Datei beim ersten Verbinden selbst an.

## Echte Daten verbinden (einmal pro Gerät)

1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → *Generate new token*
2. Repository access: **Only select repositories** → `visionboard-daten`
3. Permissions → **Contents: Read and write**, sonst nichts
4. In der App unter „Einstellungen“ → „Echte Daten verbinden“ einfügen

Der Token bleibt im Browser des Geräts (localStorage).

## Fortschritt

Wird immer aus Schritten und Einträgen berechnet, nie gespeichert (`src/lib/progress.ts`):

| Art | Fortschritt |
|---|---|
| Schritte | erledigte von allen Schritten |
| Sammeln | Summe der Einträge im Verhältnis zum Zielwert |
| Lesen | gelesene Bücher, angefangene anteilig nach Seiten |
| Stand | letzter Wert zwischen Start- und Zielwert |

Bereiche und Gesamtwert sind Durchschnitte, jedes Ziel zählt gleich viel. Der Plan läuft gleichmäßig bis zum Zieldatum, bei Schritten nach deren Terminen.

## Retrospektive

Je Monat ein formatierter Freitext (`retros` in `data.json`, Editor: TipTap, wird erst bei Bedarf geladen). Ziele werden im Text verknüpft. Welcher Teil dann im Ziel erscheint, bestimmt `src/lib/rich.ts`: der Absatz, der Listenpunkt oder die Tabellenzeile; bei einer Überschrift der ganze Abschnitt. Der Text liegt nur in der Retrospektive, das Ziel zeigt ihn an.

Schreiben beide gleichzeitig im selben Monat, gewinnt der zuletzt gespeicherte Text.

## Entwickeln

```bash
npm install
npm run dev     # http://localhost:5173/visionboard/
npm test
npm run lint
npm run build
```

Jeder Push auf `main` testet und veröffentlicht die App.
