# Look und Sound: Bilder, Klänge, Stil

Reihenfolge: zuerst Glut komplett als Stilprobe, dann Juwelen und Wildwuchs.

## Regeln für alle Bilder

- Nur Modelle, deren Lizenz kommerzielle Nutzung erlaubt. Je Datei Quelle, Modell, Lizenz, Seed und Prompt in `docs/QUELLEN.md` eintragen.
- Keine fremden Namen, Figuren oder Marken. Keine Schrift im Bild. Namen, Beträge und Knöpfe setzt das Spiel selbst.
- Alles, was freigestellt wird (Figur, Symbole, Rahmen), auf glattem mittelgrauem Grund erzeugen, ohne Schlagschatten, mit Rand ringsum. Feuer, Funken und Lichtstrahlen auf reinem Schwarz, sie werden im Spiel aufaddiert.
- Licht immer von links oben. Symbole füllen das Quadrat gleich stark und müssen bei 70 Pixeln Breite erkennbar sein. Teurer heißt größer, reicher, leuchtender.
- Symbole eines Slots mit demselben Stilsatz erzeugen, am besten aus einem Referenzbild.

## Bilderliste je Slot

| Was | Größe | Glut | Juwelen | Wildwuchs |
| --- | --- | --- | --- | --- |
| Hauptfigur, freigestellt, Hüfte aufwärts, erwachsen | 1024×1536 | Schmiedin: kupferrotes Haar mit Glut in den Spitzen, Lederschürze, glühender Hammer | Meisterdiebin, um die vierzig, elegant und hochgeschlossen: silbernes Haar, dunkle Handschuhe, ein leuchtender Stein | Waldhüter: Maske aus Holz und Blättern, leuchtende Augen, ruhige Haltung |
| Zweite Pose für großen Gewinn | 1024×1536 | schlägt den Hammer, Funken | wirft jubelnd Steine in die Luft | reißt die Arme hoch, Blüten gehen auf |
| Hintergrund, normal, Mitte ruhig | 1536×1536 | Schmiedehalle, dunkel, Ofen glüht | Tresorraum bei Nacht: Schließfächer, Vitrinen, Mondstrahlen durch ein rundes Fenster | Dschungel in der Dämmerung, Lichtstrahlen |
| Hintergrund Freispiele | 1536×1536 | Ofen offen, Halle brennt orange | derselbe Raum in Rosé und Gold, alle Vitrinen offen | derselbe Dschungel nachts, alles leuchtet |
| Rahmen, Mitte leer | 1280×1024 | Automat aus Messing, Chrom und rotem Lack | kein Kasten, eine Glasplatte, vom Spiel gezeichnet. Dazu eine runde Tresortür 1536×1536 für den Wechsel in die Freispiele | Pfosten aus Wurzeln und Holz, senkrecht verlängerbar, Querbalken getrennt |
| Symbole, billig nach teuer | je 512×512 | Kirsche, Zitrone, Pflaume, Glocke, Sieben | Saphir, Smaragd, Amethyst, Rubin, Diamant | Blatt, Pilz, Beere, Blüte, Maske |
| Joker, Stern, Blindsymbol | je 512×512 | Narrenkappe, glühender Stern, Kohle | Opal in Platin mit Halbmaske, Goldstern mit Diamant, matter Rohstein | Bernstein, leuchtender Lotus, Moosstein |
| Logo ohne Text | 1280×512 | Schild aus Eisen mit Glut | Platinspange mit Steinen | Holzschild mit Ranken |

## Stilsätze

- Glut: „Premium online slot game art, hand-painted digital illustration, rich painterly rendering, bold clean silhouette, dramatic warm ember rim light, saturated reds and golds, crisp detail"
- Juwelen: derselbe Anfang, dann „Cool moonlight as rim light, key light from the upper left, deep midnight blue and platinum with small prismatic glints, refined and glossy, not a cartoon"
- Wildwuchs: derselbe Anfang, dann „lush organic shapes, teal and leaf green, bioluminescent accents, carved wood"

## Klangliste je Slot

Je Slot zwei nahtlose Schleifen von 30 bis 60 Sekunden, ohne Gesang, gleiche Tonart für alle Klänge des Slots.

| | Glut | Juwelen | Wildwuchs |
| --- | --- | --- | --- |
| Musik normal | erdiger Funk, Bass, Bläser, Amboss, etwa 105 bpm | schleichender Heist-Sound: Kontrabass, Fingerschnippen, Besen, Vibraphon, d-Moll, etwa 92 bpm | Marimba, Holztrommeln, etwa 100 bpm |
| Musik Freispiele | schneller, härter, etwa 130 bpm | derselbe Coup unter Zeitdruck: treibender Bass, Bläserstöße, Glas-Arpeggio, etwa 126 bpm | tiefe Trommeln, Flöte, etwa 120 bpm |

Effekte je Slot: Dreh, Walze stoppt (bei Juwelen: Stein landet), Gewinn klein, Gewinn-Stufen groß, mega und gigantisch, Zählwerk-Tick, Stern 1 bis 3, Spannung vor dem letzten Stern, Nachfallen, Freispiele-Screen, Eigenheit der Freispiele (Joker klebt, Feld bekommt Multiplikator, Walze wächst), Abrechnung. Prüfen auf Übersteuern, Lautheit und Tonhöhe.

## Was es schon gibt

`art/blender/` erzeugt 3D-gerenderte Symbole für Glut und Juwelen (`pip install bpy`). Sie sind als Form- und Farbvorlage für die gemalten Fassungen gedacht. Bekannter Fehler: Bei der Krone (Juwelen) stehen die Steine seitlich ab.
