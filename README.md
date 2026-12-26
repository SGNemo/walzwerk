# Walzwerk (Arbeitstitel)

Ein Incremental, in dem ein winziger Slot zu einem echten modernen Slot heranwächst: Wege von links, Kaskaden, stapelnder Multiplikator, Freispiele. Jeder neue Automat bringt einen eigenen Freispiel-Modus mit. Kein Einsatz, kein Verlust.

Stand: Grundgerüst mit getesteter Slot-Logik, Simulation und einem Slot, der von allein dreht. Baum, Geldziel, Speichern und Effekte fehlen noch.

## Starten

Braucht Node ab Version 22.18.

```bash
npm install
npm run dev     # Spiel im Browser
npm run build   # fertige Seite nach dist/
npm test        # Regeln und Vergleich mit dem Klickdummy
npm run sim     # Balance messen, einstellbar: npm run sim -- --spins 300000 --seed 5
npm run shot    # Screenshots nach shots/, braucht den Chromium von Playwright
```

## Was hier liegt

| Pfad | Inhalt |
| --- | --- |
| `docs/KONZEPT.md` | Konzept, Regeln, Messwerte aus der Simulation, offene Fragen, Parkliste |
| `src/core/` | Slot-Logik ohne Grafik. Zufall kommt immer von außen. |
| `src/view/`, `src/main.ts` | Anzeige mit PixiJS |
| `sim/`, `test/`, `scripts/` | Simulation, Tests, Screenshots |
| `prototype/index.html` | Klickdummy als eine HTML-Datei. Im Browser öffnen, fertig. |
| `prototype/archiv/slot-zwei-modi.html` | Älterer Dummy mit den getrennten Modi Slot-Game und Slot-Kampf |
| `tools/` | Simulations-Skripte für die Balance und ein Durchspiel-Skript für den Browser |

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
