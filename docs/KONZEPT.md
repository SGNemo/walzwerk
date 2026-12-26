# Walzwerk: Konzept

Stand: 26.12.2026. Arbeitstitel, Thema und Name sind offen.

## Das Spiel in einem Satz

Ein Incremental mit drei Slots wie auf einer Casino-Seite: Jeder hat ein eigenes Gewinnprinzip und eigene Freispiele, startet winzig, kostet Einsatz aus einer gemeinsamen Kasse und wächst mit Upgrades, bis sein Geldziel den nächsten öffnet.

## Ablauf

1. **Lobby** mit drei Kacheln. Der erste Slot ist offen, das Geldziel eines Slots öffnet den nächsten. Zurück geht es jederzeit, jeder Slot behält seinen Ausbau und wartende Freispiele.
2. **Kasse in Spiel-Euro**, gerechnet in ganzen Cent. Start mit 5 €. Jeder normale Dreh kostet Einsatz, Freispiele kosten nichts.
3. **Upgrades** kosten Geld aus der Kasse, sind alle kaufbar, viele mehrstufig. Eingebaut wird nach der laufenden Runde. Am Anfang gehen sie nacheinander auf, jeweils ab einem Betrag, den man in diesem Slot gewonnen hat. Die Karte zeigt ihn („Erst: 25 € Gewinn“). Lange vor dem Geldziel ist alles offen.
4. **Geldziel:** Es zählt alles Gewonnene, nicht der Kassenstand. Einsätze und Käufe werfen also nie zurück. Jedes Ziel gibt dauerhaft 25 % mehr auf alle Gewinne in allen Slots.
5. **Nebenverdienst** läuft immer, auch bei geschlossenem Spiel, bis zu 3 Stunden am Stück, mit Upgrades bis zu 9. Geschaffte Slots und das Upgrade „Nebenverdienst“ erhöhen ihn. Beim Zurückkommen zeigt ein Fenster, was dazukam.
6. **Reicht das Geld nicht**, pausiert Auto, sagt, wie lange es noch dauert, und bietet einen kleineren Einsatz oder den Weg in die Lobby an.

Kein echtes Geld, keine Käufe.

## Die drei Slots

| | Glut | Juwelen | Wildwuchs |
| --- | --- | --- | --- |
| Einsatz | 0,10 bis 0,20 € | 1 bis 2 € | 10 bis 20 € |
| Prinzip | Gewinnlinien von links | Gruppen, die sich berühren | Wege von links |
| Start | 3 Walzen, 3 Reihen, 5 Linien | Feld 4 × 4 | 3 Walzen, 3 Reihen, 27 Wege |
| Voll | 5 Walzen, 12 Linien, von beiden Seiten | Feld 7 × 7 | 5 Walzen, 4 Reihen, 1.024 Wege |
| Nach einem Gewinn | nichts fällt nach | Gruppe platzt, Steine fallen nach | Gewinn platzt, Symbole fallen nach |
| Freispiele | Klebende Joker | Glühende Felder | Wachsende Walzen |
| Geldziel | 1.200 € | 25.000 € | 500.000 € |

- **Glut:** Drei gleiche auf einer Linie zahlen, vier eineinhalbmal, fünf doppelt so viel. Joker liegen nur auf den mittleren Walzen. In Freispielen klebt ein Joker von Anfang an, jeder weitere bleibt kleben.
- **Juwelen:** Eine Gruppe braucht 5 Steine, auf dem 4 × 4-Feld reichen 4. Größere Gruppen zahlen mehr. In Freispielen sammelt jedes Feld, auf dem etwas platzt, einen Multiplikator, der liegen bleibt. Für eine Gruppe zählt das stärkste Feld, auf dem sie liegt. Alle Felder zu addieren war in der Simulation viel zu stark.
- **Wildwuchs:** Jede Kombination ab Walze 1 ist ein Weg. In Freispielen schiebt jeder Gewinn eine Reihe dazu, bis auf 6, ausgebaut bis auf 8. Je höher, desto mehr Steine fallen, sonst enden die Kaskaden nie.

**Freispiele auslösen:** Drei Sterne, gezählt nach dem Stoppen und nach jedem Nachfallen. Jeder weitere Stern gibt eins dazu, drei Sterne in Freispielen geben zwei dazu. Dann kommt der Screen „Freispiele starten“, mit Auto startet er nach 5 Sekunden von selbst. Am Ende steht eine Abrechnung.

**Jeder Dreh endet:** Ab der achten Kaskade fallen immer mehr leere Symbole.

## Balance, gemessen

`npm run sim`. Ohne den dauerhaften Bonus, nach Upgrades:

| Auszahlung je 1 € Einsatz | Glut | Juwelen | Wildwuchs |
| --- | --- | --- | --- |
| ohne Upgrades | 1,14 € | 1,16 € | 1,16 € |
| etwa halb ausgebaut | 3,86 € | 4,87 € | 9,09 € |
| voll ausgebaut | 44 € | 120 € | 267 € |
| Anteil der Freispiele, voll | 67 % | 67 % | 80 % |
| Drehs mit Gewinn, ohne Upgrades | 40 % | 41 % | 44 % |

400 ganze Spiele. Der simulierte Spieler kauft immer das Billigste, senkt den Einsatz bei knapper Kasse und geht nach jedem Ziel weiter.

| | Glut | Juwelen | Wildwuchs |
| --- | --- | --- | --- |
| Käufe | 33 | 35 | 40 |
| Zeit bis zum Ziel, Median | 13:48 | 13:34 | 15:46 |
| Abstand der ersten 12 Käufe, Median | 25 s | 23 s | 25 s |
| 8 von 10 Abständen | 12 bis 39 s | 8 bis 42 s | 10 bis 44 s |
| Zeit bis zum Ziel, 8 von 10 Spielen | 11:50 bis 16:04 | 11:37 bis 15:36 | 13:54 bis 17:39 |
| Mindestens einmal pleite, wenn er alles ausgibt | 59 % | 21 % | 18 % |
| Pleite zusammen im Schnitt | 28 s | 9 s | 8 s |
| Mindestens einmal pleite, wenn er 5 Einsätze behält | 3 % | 0 % | 0 % |

Deshalb leuchtet ein Upgrade erst, wenn nach dem Kauf noch fünf Einsätze übrig sind. Kaufen kann man es schon vorher.

**Nebenverdienst:** Am Anfang 10,80 € pro Stunde, mit allem in Glut 54 €, dazu Juwelen 486 €, dazu Wildwuchs 3.366 €. Voll ausgebaut bringt Glut beim aktiven Spielen in rund zehn Sekunden so viel wie nebenher in einer Stunde.

**Wirkung der Upgrades:** Jede Stufe hebt auf halbem Ausbau den Gewinn pro Sekunde, die schwächsten um rund 2 bis 6 % (Asche raus 1, Vorgewärmt 2, Mehr Sterne 1), die stärksten um mehr als das Doppelte (Größeres Feld 2, Vierte Reihe). Werte unter 5 % liegen nah am Messrauschen. `npm run sim` zeigt jede Stufe einzeln.

**Bekannte Schwächen:** Ein großer Gewinn am Anfang öffnet manchmal zwei Upgrades auf einmal, rund jeder zehnte Kauf kommt deshalb in unter 10 Sekunden. Voll ausgebaut kommen Freispiele auf Juwelen und Wildwuchs etwa alle 12 bis 14 Drehs.

## Was frühere Fassungen gezeigt haben

- Bei Zielen mit Dreh-Limit entscheidet viel Glück. Ein Geldziel ohne Limit entschärft das.
- Mehr teure Symbole auf die Walzen zu legen bringt fast nichts, weil es die häufigen verdünnt. Besser zahlen sie mehr.
- Den Anfang kann man nicht über Preise strecken. Man bringt rund 480 € in einen Slot mit, der anfangs wenige Cent pro Sekunde einbringt. Preise, die das Geld aufbrauchen, wären danach minutenlang unbezahlbar.
- Upgrades müssen per Simulation gemessen werden, das Bauchgefühl lag oft daneben.

## Rückmeldungen aus den Tests

- Risiko nervt, blindes Glück wirkt unkontrollierbar.
- Entscheidungen müssen ein Tipp sein. Ein Walzen-Editor war zu komplex.
- Eine Armee über dem Slot war nur Deko und flog raus.
- Die Gewinn-Feier mit Zählwerk, fliegenden Münzen und „Großer Gewinn" kommt an.
- Bestehende Slot-Spiele wirken zu ruhig, zu kurz und zu unspannend. Die Optik ist wichtig.

## Abgrenzung

- **Slot Grind:** immer mehr kleine Automaten, Geldziel und Skill-Baum.
- **Reel Greed:** derselbe Slot, dazu Karten und ein Upgrade-Baum.
- **Bajillionaire:** Der Automat wechselt schnell.
- **Unser Unterschied** liegt im Slot selbst: Ein Automat wird ausgebaut bis zu den Freispielen, erst dann kommt der Wechsel, und jeder Automat hat ein eigenes Gewinnprinzip und eigene Freispiele.

Risiko: Geldziel plus Baum ist Genre-Standard. Bei Slot Grind bemängeln Spieler Eintönigkeit nach der ersten Sitzung. Jeder Automat braucht deshalb eine neue Mechanik, nicht nur größere Zahlen.

## Stil

Dunkel, Neon, Glow, Partikel. Klare Formen statt gemalter Grafik, damit alles per Code entsteht. Jeder Automat hat eine eigene Farbwelt.

## Technik

TypeScript, Vite und PixiJS. Die Spiellogik ist ein reines Modul ohne Grafik, damit die Balance per Node-Simulation geprüft wird. Vitest für die Logik, Playwright für Screenshots. Erst Web, später als Desktop-App für Steam verpackt.

## Offene Fragen

1. Gibt es einen Bonus für schnelles Erreichen des Ziels (Chance auf mehr, kein Verlust)?
2. Thema und Name.

## Verworfen

Gabelungen (eins von zwei Upgrades), Spiel ohne Einsatz, Spiel ohne Offline-Gewinn, Raserei als Freispiel-Modus.

## Parkliste

- **Boss als Wand:** 30 Drehs, um ihn zu brechen, Freispiele kosten keinen Dreh, kein Verlust. Im Dummy gebaut. Mit fünf Ausbauten bricht er in 13 % der Versuche, voll ausgebaut in etwa 80 %, eine Minute später in 95 %. Als Bonus-Herausforderung denkbar.
- **Slot-Kampf:** Jeder Gewinn trifft einen Gegner mit Leben, der zurückschlägt. Liegt als älterer Dummy im Archiv.
- **Slot mit Runs ohne Incremental.**
