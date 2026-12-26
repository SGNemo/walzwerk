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

- Drei Automaten, jeder mit Geldziel und eigenem Freispiel-Modus.
- Baum mit Ausbau und Rigs, der nach jedem Ziel wächst.
- Speichern im Browser.
- Nicht drin: Offline-Gewinn, Shop, Story.

## Offene Fragen

1. Gibt es einen Bonus für schnelles Erreichen des Ziels (Chance auf mehr, kein Verlust)?
2. Thema und Name.
3. Welchen Freispiel-Modus bekommt Automat 3?
4. Wie hoch ist das Einkommen fertiger Automaten?

## Parkliste

- **Boss als Wand:** 30 Drehs, um ihn zu brechen, Freispiele kosten keinen Dreh, kein Verlust. Im Dummy gebaut. Mit fünf Ausbauten bricht er in 13 % der Versuche, voll ausgebaut in etwa 80 %, eine Minute später in 95 %. Als Bonus-Herausforderung denkbar.
- **Slot-Kampf:** Jeder Gewinn trifft einen Gegner mit Leben, der zurückschlägt. Liegt als älterer Dummy im Archiv.
- **Slot mit Runs ohne Incremental.**
