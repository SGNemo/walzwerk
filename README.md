# Walzwerk (Arbeitstitel)

Ein Incremental, in dem ein winziger Slot zu einem echten modernen Slot heranwächst: Wege von links, Kaskaden, stapelnder Multiplikator, Freispiele. Jeder neue Automat bringt einen eigenen Freispiel-Modus mit. Kein Einsatz, kein Verlust.

Stand: erste spielbare Version mit zwei Automaten, Upgrade-Baum, Geldziel, Speichern im Browser und Gewinn-Feier.

## Starten

Braucht Node ab Version 22.18.

```bash
npm install
npm run dev     # Spiel im Browser
npm run build   # fertige Seite nach dist/
npm run build:single  # alles in einer HTML-Datei, dist-single/index.html
npm test        # Regeln und Vergleich mit dem Klickdummy
npm run sim     # Balance: einzelne Rigs und ganze Durchläufe
npm run sim -- --spins 0  # nur die Durchläufe, wenige Sekunden
npm run shot    # spielt beide Automaten durch, Bilder nach shots/, braucht den Chromium von Playwright
```

## Was hier liegt

| Pfad | Inhalt |
| --- | --- |
| `docs/KONZEPT.md` | Konzept, Regeln, Messwerte aus der Simulation, offene Fragen, Parkliste |
| `src/core/` | Slot-Logik ohne Grafik. Zufall kommt immer von außen. |
| `src/view/` | Walzen, Effekte und Ton, mit PixiJS |
| `src/ui/`, `src/main.ts` | Baum, Knöpfe und Fenster als normale Seite, dazu der Zusammenbau |
| `sim/`, `test/`, `scripts/` | Simulation, Tests, Screenshots |
| `prototype/index.html` | Klickdummy als eine HTML-Datei. Im Browser öffnen, fertig. |
| `prototype/archiv/slot-zwei-modi.html` | Älterer Dummy mit den getrennten Modi Slot-Game und Slot-Kampf |
| `tools/` | Simulations-Skripte für die Balance und ein Durchspiel-Skript für den Browser |

## Balance ändern, Automat ergänzen

Alle Zahlen stehen in `src/core/data.ts`: Preise, Geldziele, Bäume, der dauerhafte Bonus (`TROPHY`) und der Anteil, den fertige Automaten weiterzahlen (`SIDE_SHARE`). Danach `npm run sim`.

Ein neuer Automat ist ein weiterer Eintrag in `MACHINES` samt Baum und ein Freispiel-Modus in `src/core/freeModes.ts`. Oberfläche, Speichern und Simulation übernehmen ihn von dort. Wer schon alles geschafft hat, spielt mit ihm weiter.

## Dummy und geplantes Spiel unterscheiden sich

Der Dummy nutzt noch einen Boss als Tor: 30 Drehs, um ihn zu brechen, ohne Verlust. Entschieden ist inzwischen ein Geldziel pro Automat mit einem Upgrade-Baum im Hintergrund. Der Boss steht auf der Parkliste. Details in `docs/KONZEPT.md`.

## Alte Simulation des Dummys

Die Spiellogik steht in `prototype/index.html` zwischen `//#core-start` und `//#core-end` und hat keine Abhängigkeit zur Grafik. Die Skripte laden genau diesen Block.

```bash
node tools/play.js 40        # natural play: time per upgrade and per boss
node tools/rigs.js 0 1200000 # income gain of each rig on machine 1 (0) or 2 (1)
node tools/dist.js 150000    # payout of 30 spins, share of free spins
node tools/wall.js 150       # how often the boss breaks at each build stage
node tools/share.js          # which symbols carry the income
```

`tools/shot.py` spielt den Dummy in einem Headless-Chrome durch und speichert Screenshots. Es braucht Python mit Playwright und einen Chrome, dessen Pfad über die Umgebungsvariable `CHROME` gesetzt werden kann.

```bash
python3 tools/shot.py phone 390 780 2 shots
```
