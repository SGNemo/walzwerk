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
| Hauptfigur, freigestellt, Hüfte aufwärts, erwachsen | 1024×1536 | Schmiedin: kupferrotes Haar mit Glut in den Spitzen, Lederschürze, glühender Hammer | Meisterdiebin, um die vierzig, elegant und hochgeschlossen: silbernes Haar, dunkle Handschuhe, ein leuchtender Stein | durchgeknalltes Chamäleon: hellgrün mit pinken Zacken, Kamm aus pinken Blättern, zwei Trommelstöcke (gewählt: A, Bild 5002) |
| Zweite Pose für großen Gewinn | 1024×1536 | schlägt den Hammer, Funken | wirft jubelnd Steine in die Luft | keine zweite Pose nötig: Er ist in Teile zerlegt, hat drei gemalte Münder und rastet mit jeder Reihe mehr aus (Farbe, Augen, Maul, Tempo) |
| Hintergrund, normal, Mitte ruhig | 1536×1536 | Schmiedehalle, dunkel, Ofen glüht | Tresorraum bei Nacht: Schließfächer, Vitrinen, Mondstrahlen durch ein rundes Fenster | Comic-Dschungel, hellgrün, Strahlen und Druckpunkte |
| Hintergrund Freispiele | 1536×1536 | Ofen offen, Halle brennt orange | derselbe Raum in Rosé und Gold, alle Vitrinen offen | derselbe Dschungel nachts in Pink, Violett und Türkis |
| Rahmen, Mitte leer | 1280×1024 | Automat aus Messing, Chrom und rotem Lack | kein Kasten, eine Glasplatte, vom Spiel gezeichnet. Dazu eine runde Tresortür 1536×1536 für den Wechsel in die Freispiele | Baumstämme mit Ranken, wachsen mit jeder Reihe nach oben und wuchern zu |
| Symbole, billig nach teuer | je 512×512 | Kirsche, Zitrone, Pflaume, Glocke, Sieben | Saphir, Smaragd, Amethyst, Rubin, Diamant | Blatt (grün), Tropfen (blau), Beere (lila), Blüte (pink), Krone (gold) |
| Joker, Stern, Blindsymbol | je 512×512 | Narrenkappe, glühender Stern, Kohle | Opal in Platin mit Halbmaske, Goldstern mit Diamant, matter Rohstein | Reptilienauge im Blätterkranz, gelber Stern mit Blättern, grauer Stein |
| Logo ohne Text | 1280×512 | Schild aus Eisen mit Glut | Platinspange mit Steinen | Holzschild mit Ranken |

## Stilsätze

- Glut: „Premium online slot game art, hand-painted digital illustration, rich painterly rendering, bold clean silhouette, dramatic warm ember rim light, saturated reds and golds, crisp detail"
- Juwelen: derselbe Anfang, dann „Cool moonlight as rim light, key light from the upper left, deep midnight blue and platinum with small prismatic glints, refined and glossy, not a cartoon"
- Wildwuchs: eigener Stil, knalliger Comic: „loud modern comic book style, thick bold black ink outlines, flat cel shading with two crisp shadow steps, very saturated colors, exaggerated cartoon shapes". Alle Aufträge schreibt `art/auftrag_wildwuchs.py`.

## Klangliste je Slot

Je Slot zwei nahtlose Schleifen von 30 bis 60 Sekunden, ohne Gesang, gleiche Tonart für alle Klänge des Slots.

| | Glut | Juwelen | Wildwuchs |
| --- | --- | --- | --- |
| Musik normal | erdiger Funk, Bass, Bläser, Amboss, etwa 105 bpm | schleichender Heist-Sound: Kontrabass, Fingerschnippen, Besen, Vibraphon, d-Moll, etwa 92 bpm | freche Marimba, Conga, Holzblöcke, 108 bpm, a-Moll |
| Musik Freispiele | schneller, härter, etwa 130 bpm | derselbe Coup unter Zeitdruck: treibender Bass, Bläserstöße, Glas-Arpeggio, 124 bpm | völlig entfesselte Trommeln, 140 bpm, a-Moll |

Effekte je Slot: Dreh, Walze stoppt (bei Juwelen: Stein landet), Gewinn klein, Gewinn-Stufen groß, mega und gigantisch, Zählwerk-Tick, Stern 1 bis 3, Spannung vor dem letzten Stern, Nachfallen, Freispiele-Screen, Eigenheit der Freispiele (Joker klebt, Feld bekommt Multiplikator, Walze wächst), Abrechnung. Prüfen auf Übersteuern, Lautheit und Tonhöhe.

## Was es schon gibt

`art/blender/` erzeugt 3D-gerenderte Symbole für Glut und Juwelen (`pip install bpy`). Sie sind als Form- und Farbvorlage für die gemalten Fassungen gedacht. Bekannter Fehler: Bei der Krone (Juwelen) stehen die Steine seitlich ab.

## Wildwuchs: wie er gebaut ist

- Vorschau: `look-wildwuchs.html`, bauen mit `LOOK=wildwuchs npx vite build -c vite.look.config.mts`, Bilder mit `LOOK=wildwuchs node scripts/look-shot.ts handy 1 hoch:20`. Sie spielt echte Drehs mit den Regeln aus `src/core`.
- Im Spiel: `index.ts` meldet den Look an, `style.css` kleidet die Seite drumherum ein. Reihen, die sich vor oder nach den Freispielen ändern, wechseln unsichtbar hinter den Blättern.
- Bühne in `src/skins/wildwuchs/`: `Board` (Symbole fallen, platzen), `Frame` (wuchernder Rahmen), `Chameleon` (Figur), `Shout` (Comic-Rufe), `WildwuchsScene` (alles zusammen).
- Die Unterkante der Walzen bleibt fest, Reihen kommen oben dazu. Ab der Höhe, die am Handy fehlt, werden die Felder flacher.
- `art/pack_wildwuchs.py` schneidet die gemalten Symbole entlang der schwarzen Kontur aus und packt sie samt Hintergründen und Lobby-Bild. Kästen und Bodenschatten fallen dabei weg.
- `art/cut_wildwuchs.py` zerlegt das gemalte Chamäleon in Körper und zwei Arme und entfernt den Schatten. Pupillen, offenes Maul und Zunge zeichnet das Spiel.
- Rahmen, Blätter und Rufe zeichnet `paint.ts`.
- Für neue Bildaufträge das Wort „slot“ weglassen, sonst malt das Modell einen Kasten um das Motiv.
