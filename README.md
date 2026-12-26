# Walzwerk (Arbeitstitel)

Ein Incremental mit drei Slots wie auf einer Casino-Seite. Jeder hat ein eigenes Gewinnprinzip und eigene Freispiele, kostet Einsatz aus einer gemeinsamen Kasse in Spiel-Euro und wächst mit Upgrades. Kein echtes Geld, keine Käufe.

## Starten

Braucht Node ab Version 22.18.

```bash
npm install
npm run dev     # Spiel im Browser
npm run build   # fertige Seite nach dist/
npm run build:single  # alles in einer HTML-Datei, dist-single/index.html
npm test        # Regeln, Geld, Speichern
npm run sim     # Balance: Auszahlung, Wirkung jedes Upgrades, ganze Spiele
npm run sim -- --seconds 0  # nur ganze Spiele, --games 0 nur die Messungen
npm run shot    # spielt alle Slots durch, Bilder nach shots/, braucht den Chromium von Playwright
```

## Was hier liegt

| Pfad | Inhalt |
| --- | --- |
| `docs/KONZEPT.md` | Konzept, Regeln, Messwerte aus der Simulation, offene Fragen, Parkliste |
| `src/core/` | Regeln ohne Grafik. Zufall kommt immer von außen. `slot.ts` ist der gemeinsame Ablauf, `slots/` hat je Slot eine Datei mit Gewinnprinzip, Freispielen, Upgrades und Preisen, `game.ts` Kasse, Ziele und Nebenverdienst |
| `src/view/skins/` | Aussehen je Slot: Farben, Symbole, Anzeige der Gewinne |
| `src/view/` | Walzen, Effekte und Ton, mit PixiJS |
| `src/ui/`, `src/main.ts` | Lobby, Upgrades, Knöpfe und Fenster als normale Seite, dazu der Zusammenbau |
| `sim/`, `test/`, `scripts/` | Simulation, Tests, Screenshots |
| `prototype/index.html` | Klickdummy als eine HTML-Datei. Im Browser öffnen, fertig. |
| `prototype/archiv/slot-zwei-modi.html` | Älterer Dummy mit den getrennten Modi Slot-Game und Slot-Kampf |
| `tools/` | Simulations-Skripte für die Balance und ein Durchspiel-Skript für den Browser |

## Balance ändern, Slot ergänzen

Preise, Ziele, Werte und Texte eines Slots stehen in seiner Datei unter `src/core/slots/`, die Geldregeln in `MONEY` in `src/core/game.ts`, die Zeiten in `C` in `src/core/slot.ts`. Danach `npm run sim`.

Ein neuer Slot ist eine Klasse, die von `Slot` erbt und `findWins` sowie die Freispiele beschreibt, dazu ein Eintrag in `src/core/slots/index.ts` und ein Aussehen in `src/view/skins/`. Eine eigene Bühne mit gemalten Bildern, Musik und Effekten beschreibt `src/view/Show.ts`, sie liegt unter `src/skins/<id>/` und steht in `src/skins/index.ts`. Glut ist das Beispiel.

Zum Ausprobieren: `?test&slot=3` startet bei Slot 3 und speichert nichts, `?seed=5` wiederholt dieselben Drehs.

## Der Klickdummy

`prototype/` und `tools/` zeigen den ersten Entwurf mit Boss und Gabelungen. Seine Regeln gelten nicht mehr, sie stehen dort nur zum Nachschlagen.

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
