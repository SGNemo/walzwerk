# Walzwerk: Konzept

Stand: 26.12.2026. Arbeitstitel, Thema und Name sind offen.

## Das Spiel in einem Satz

Ein Incremental, in dem ein winziger Slot zu einem echten modernen Slot heranwächst (Wege, Kaskaden, Multiplikator, Freispiele), und jeder neue Automat bringt einen eigenen Freispiel-Modus mit.

## Ablauf

1. Ein Spiel ist ein Automat mit einem Geldziel („verdiene X").
2. Im Hintergrund läuft ein Upgrade-Baum, bezahlt aus der Kasse: Ausbau (vierte Walze, Kaskaden, Multiplikator, fünfte Walze, Freispiele, vierte Reihe) und Rigs, die die Walzen verändern. Rigs sind Gabelungen im Baum: eins aus zwei kaufen, das andere ist für diesen Automaten gesperrt.
3. Ist das Geldziel erreicht, wird der Baum erweitert. Das nächste Spiel startet mit neuem Automaten, neuen Funktionen und dem größeren Baum. Der Ausbau startet dabei pro Automat neu bei 3×3, jedes geschaffte Ziel gibt einen dauerhaften Gewinn-Bonus.
4. Fertige Automaten laufen im Hintergrund weiter und zahlen ein kleines Einkommen in die Kasse. Kein Offline-Gewinn.

Es gibt keinen Einsatz und keinen Verlust. Glück heißt hier: Chance auf mehr, nie Chance auf Verlust. Auto-Dreh ist Standard, eine Hand reicht.

## Regeln des Slots

Alle Regeln sind im Klickdummy gebaut und getestet.

- **Wege von links:** Ein Symbol gewinnt, wenn es auf Walze 1, 2 und 3 in Folge liegt. Die Position auf der Walze ist egal. Fehlt es auf Walze 1, gibt es keinen Gewinn.
- **Gewinn:** Wert mal Wege. Vier Walzen in Folge zählen dreifach, fünf zehnfach.
- **Kaskaden:** Gewinnsymbole platzen, neue fallen nach und können wieder gewinnen.
- **Multiplikator:** Er steigt pro Kaskade im selben Dreh um eins und fällt beim nächsten Dreh zurück.
- **Freispiele:** Drei Sterne geben drei Freispiele.
  - Automat 1, „Raserei": Der Multiplikator fällt in den Freispielen nicht zurück.
  - Automat 2, „Klebe-Joker": In jedem Freispiel bleibt ein weiterer Joker auf Walze 3 bis 5 kleben.
  - Automat 3, „Wachsende Walzen" (entschieden, noch nicht gebaut): Jeder Gewinn im Freispiel schiebt eine Reihe dazu, von 4 bis etwa 8.
- **Start:** 3 Walzen mal 3 Reihen, ohne Extras.
- **Walzenstreifen am Start:** 4 Blau, 3 Grün, 2 Lila, 1 Orange, 1 Gold, 2 Steine.
- **Werte:** Blau 1, Grün 2, Lila 4, Orange 10, Gold 30. Joker zählt als alles, Stein tut nichts.

## Zahlen aus dem Dummy

| Was | Wert |
| --- | --- |
| Kosten der sechs Ausbauten | 40, 110, 300, 800, 2.200, 6.000 |
| Ziel der ersten Stufe, Wachstum pro Stufe | 25, mal 1,7 |
| Zeit bis zum nächsten Ausbau | 20 bis 60 Sekunden |
| Zeit bis zum vollen Ausbau | rund 3,5 Minuten |
| Anteil der Freispiele am Gewinn, voll ausgebaut ohne Rigs | Automat 1: 71 %, Automat 2: 88 % |
| Freispiele kommen | etwa alle 10 Drehs |

## Was die Simulation gezeigt hat

- Freispiele bringen den Großteil der Gewinne. Bei Zielen mit Dreh-Limit entscheidet deshalb viel Glück. Ein Geldziel ohne Limit entschärft das.
- Seltene Symbole müssen deutlich mehr zahlen. Mit Gold auf Wert 10 trugen Blau und Grün drei Viertel der Gewinne, deshalb steht Gold jetzt auf 30.
- Mehr teure Symbole auf die Walzen zu legen bringt fast nichts, weil es die häufigen verdünnt.
- Rigs müssen per Simulation gemessen werden. Ziel: Kein Rig ist immer die beste Wahl.

Gewinnplus eines einzelnen Rigs auf dem voll ausgebauten Automaten:

| Rig | Automat 1 | Automat 2 |
| --- | --- | --- |
| Joker rein (Walze 2, 3 oder 4) | +36 % | +49 % |
| Blau stapeln (je zwei auf Walze 1 bis 3) | +26 % | +4 % |
| Auszahlung hoch | +25 % | +25 % |
| Stein raus (zwei Walzen) | +24 % | +26 % |
| Sterne dazu (zwei Sterne) | +23 % | +7 % |
| Mehr Gold (je eins auf Walze 1 bis 3) | +7 % | +20 % |

Auf Automat 2 ist der Joker klar zu stark, Stapeln und Sterne sind zu schwach. Das ist noch nicht angeglichen.

## Die erste spielbare Version in Zahlen

Gemessen mit `npm run sim`, Tempo ×1, alle Rig-Kombinationen gleich oft. Der simulierte Spieler kauft, was am billigsten ist, zwei Sekunden nachdem er es sich leisten kann.

| Was | Automat 1 (Juwelen) | Automat 2 (Glut) |
| --- | --- | --- |
| Geldziel | 9.500 | 1.800.000 |
| Käufe im Baum | 9, davon 3 Gabelungen | 12, davon 5 Gabelungen |
| Abstand zwischen zwei Käufen | 19 bis 56 Sekunden | 15 bis 52 Sekunden |
| Zeit bis zum Ziel, Median | 6:23 | 7:32 |
| Zeit bis zum Ziel, 8 von 10 Spielen | 5:08 bis 7:38 | 5:44 bis 9:34 |

Fürs Geldziel zählt alles Verdiente, auch das Einkommen fertiger Automaten. Eine Gabelung hält den Stamm nicht auf, man kann sie auch später kaufen.

**Die Gabelungen.** Die Zahl sagt, um wie viel die linke Seite im Schnitt schneller zum Ziel führt. In Klammern steht die Spanne, je nachdem, welche anderen Rigs man hat. Auf Automat 2 schwanken die einzelnen Werte durch Glück noch um einige Prozent.

| Automat | Gabelung | Vorteil links |
| --- | --- | --- |
| 1 | Blau stapeln / Stein raus | −1,0 % (−3,0 bis +1,4) |
| 1 | Joker rein / Auszahlung hoch | −0,7 % (−2,8 bis +1,2) |
| 1 | Heißer Start / Volle Breite | +2,0 % (+1,5 bis +2,6) |
| 2 | Turbo / Asche veredeln | −1,9 % (−5,2 bis +5,7) |
| 2 | Stein raus / Sonne veredeln | +2,4 % (−4,2 bis +9,3) |
| 2 | Joker rein / Volle Breite | −1,4 % (−4,6 bis +2,4) |
| 2 | Auszahlung hoch / Mehr Sonne | −0,4 % (−6,3 bis +4,8) |
| 2 | Heißer Start / Sterne dazu | +1,7 % (−2,2 bis +5,6) |

Einzige Gabelung mit einer Seite, die in jeder Kombination vorn lag: Heißer Start auf Automat 1, mit rund 8 Sekunden Vorsprung.

Neue Rigs gegenüber dem Dummy: Turbo (kaum Pause zwischen Drehs), Heißer Start (Multiplikator beginnt bei zwei), Volle Breite (fünf Walzen zählen fünfzehnfach), Blau oder Gold veredeln (zählt doppelt). „Blau raus" ist gebaut, aber zu schwach und steht in keinem Baum. Automat 2 hat im Stamm zusätzlich ein viertes Freispiel.

**Einkommen fertiger Automaten:** Automat 1 zahlt auf Automat 2 rund 8 pro Sekunde. Der erste Kauf kommt damit nach 22 statt 25 Sekunden, das Ziel nach 7:32 statt 7:41 Minuten. Am Anfang spürbar, später egal.

## Automat 3 „Wildwuchs" in Zahlen

Freispiel-Modus „Wachsende Walzen": Jeder Gewinn im Freispiel schiebt oben eine Reihe dazu, von vier bis auf sieben, mit dem letzten Ausbau bis auf acht. Vor dem nächsten normalen Dreh geht es zurück auf vier.

Gemessen wie oben, 25.600 Spiele, alle 64 Rig-Kombinationen.

| Was | Automat 3 (Wildwuchs) |
| --- | --- |
| Geldziel | 1 Milliarde |
| Käufe im Baum | 14, davon 6 Gabelungen |
| Abstand zwischen zwei Käufen | 15 bis 44 Sekunden |
| Zeit bis zum Ziel, Median | 7:55 |
| Zeit bis zum Ziel, 8 von 10 Spielen | 6:28 bis 9:22 |

| Gabelung | Vorteil links |
| --- | --- |
| Blatt stapeln / Turbo | −3,3 % (−9,2 bis +2,4) |
| Mehr Krone / Joker rein | −0,1 % (−5,3 bis +3,6) |
| Stein raus / Auszahlung hoch | +0,3 % (−2,0 bis +3,5) |
| Blatt veredeln / Volle Breite | −2,2 % (−7,1 bis +1,7) |
| Hoher Sockel / Gipfelspiel | +1,6 % (−1,1 bis +4,3) |
| Freie Bahn / Krone veredeln | +0,4 % (−2,6 bis +3,5) |

Keine Seite lag in jeder Kombination vorn.

**Ausreißer.** Ohne Gegenmittel enden die Kaskaden bei acht Reihen fast nie. Deshalb fällt in gewachsenen Walzen mit 18 % Chance ein Stein statt eines Symbols (`RUBBLE`), und der zweite Zug bei Steinen entfällt in diesem Modus. Damit zahlt eine Runde in 99 von 100 Fällen höchstens rund das Sechs- bis Siebenfache des Schnitts. Die volle Höhe erreichen etwa drei von vier Runden.

Das Einkommen der Automaten 1 und 2 ist hier kaum spürbar: Der erste Kauf kommt nur rund eine Sekunde früher.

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
- **Unser Unterschied** liegt im Slot selbst: Ein Automat wird ausgebaut bis zu den Freispielen, erst dann kommt der Wechsel, und jeder Automat hat eine eigene Freispiel-Mechanik.

Risiko: Geldziel plus Baum ist Genre-Standard. Bei Slot Grind bemängeln Spieler Eintönigkeit nach der ersten Sitzung. Jeder Automat braucht deshalb eine neue Mechanik, nicht nur größere Zahlen.

## Stil

Dunkel, Neon, Glow, Partikel. Klare Formen statt gemalter Grafik, damit alles per Code entsteht. Jeder Automat hat eine eigene Farbwelt.

## Technik

TypeScript, Vite und PixiJS. Die Spiellogik ist ein reines Modul ohne Grafik, damit die Balance per Node-Simulation geprüft wird. Vitest für die Logik, Playwright für Screenshots. Erst Web, später als Desktop-App für Steam verpackt.

## Erster Prototyp

- Drei Automaten, jeder mit Geldziel und eigenem Freispiel-Modus. Alle drei sind gebaut.
- Baum mit Ausbau und Rigs, der nach jedem Ziel wächst.
- Speichern im Browser.
- Nicht drin: Offline-Gewinn, Shop, Story.

## Offene Fragen

1. Gibt es einen Bonus für schnelles Erreichen des Ziels (Chance auf mehr, kein Verlust)?
2. Thema und Name.
3. Wie hoch ist das Einkommen fertiger Automaten? Vorschlag im Spiel: 10 % des letzten Einkommens (`SIDE_SHARE` in `src/core/data.ts`).

## Parkliste

- **Boss als Wand:** 30 Drehs, um ihn zu brechen, Freispiele kosten keinen Dreh, kein Verlust. Im Dummy gebaut. Mit fünf Ausbauten bricht er in 13 % der Versuche, voll ausgebaut in etwa 80 %, eine Minute später in 95 %. Als Bonus-Herausforderung denkbar.
- **Slot-Kampf:** Jeder Gewinn trifft einen Gegner mit Leben, der zurückschlägt. Liegt als älterer Dummy im Archiv.
- **Slot mit Runs ohne Incremental.**
