# Herkunft von Bildern und Klängen

| Dateien unter `src/skins/glut/` | Entstehung | Werkzeug und Lizenz |
| --- | --- | --- |
| `img/figur*.webp`, `img/hintergrund*.webp`, `img/kachel.webp`, Symbole in `img/symbols.webp` | gemalt mit KI, Prompts und Seeds in `art/gemalt/glut/` | Z-Image-Turbo, Apache 2.0 |
| Freistellen der Figuren und Symbole | `art/cutout.py` | BiRefNet, MIT |
| `img/frame*.webp`, `img/word_*.webp`, `img/digits.webp`, `img/coins.webp`, `img/button*.webp` | 3D-Modelle aus `art/blender/`, zusammengestellt mit `art/pack_glut.py` | eigener Code, gerendert mit Blender |
| `audio/*` außer Musik | berechnet mit `art/sfx_glut.py` | eigener Code |
| `audio/musik.mp3`, `audio/musik-frei.mp3`, `audio/fanfare.mp3` | mit KI erzeugt, Lautstärke und Schleife mit `art/music_glut.py` | ACE-Step 1.5 turbo, MIT |
| Schriften Alfa Slab One, Barlow Condensed | Fontsource | SIL Open Font License 1.1 |

| Dateien unter `src/skins/juwelen/` | Entstehung | Werkzeug und Lizenz |
| --- | --- | --- |
| `img/symbols.webp` | gemalt mit KI (Seeds in `art/trim_juwelen.py`), Farben angehoben, Ring am Diamant und Krallen am Rubin entfernt | Z-Image-Turbo, Apache 2.0; BiRefNet, MIT |
| `img/figur.webp` | gemalt mit KI (Seed 6203), Ausschnitt per Hand geschlossen; freigestellt mit `art/cutout.py` | Z-Image-Turbo, Apache 2.0; BiRefNet, MIT |
| `img/figur-jubel.webp`, `img/kachel.webp` | mit KI aus der Figur weitergemalt (Seeds 8001 und 8002), Jubel-Pose freigestellt | FLUX.2 klein 4B, Apache 2.0; BiRefNet, MIT |
| `img/hintergrund.webp`, `img/hintergrund-frei.webp` | gemalt mit KI (Seeds 6300 und 6500) | Z-Image-Turbo, Apache 2.0 |
| `img/tresor.webp`, `img/rad.webp` | gemalt mit KI (Seed 6800), das Rad ist aus der Tür ausgeschnitten | Z-Image-Turbo, Apache 2.0; BiRefNet, MIT |
| `audio/musik.mp3`, `audio/musik-frei.mp3`, `audio/fanfare.mp3` | mit KI erzeugt (Seeds 41, 52, 62), Lautstärke und Schleife mit `art/music_glut.py` | ACE-Step 1.5 turbo, MIT |
| übrige `audio/*` | berechnet mit `art/sfx_juwelen.py` | eigener Code |
| Schriften Cinzel, Josefin Sans | Fontsource | SIL Open Font License 1.1 |

## Wildwuchs (`src/skins/wildwuchs/`)

| Datei | Herkunft | Lizenz |
| --- | --- | --- |
| `img/figur.webp`, `img/arm-l.webp`, `img/arm-r.webp`, `img/mund-zu.webp` | mit KI gemalt, Seed 5002, Prompt `figur-a` in `art/auftrag_wildwuchs.py`, zerlegt mit `art/cut_wildwuchs.py` | Z-Image-Turbo, Apache 2.0 |
| `img/mund-auf.webp`, `img/mund-schrei.webp`, `img/kachel.webp` | dasselbe Bild mit KI bearbeitet (`pose-wild` 6001, `pose-schrei` 6001, `kachel` 6003), Münder ausgeschnitten mit `art/cut_wildwuchs_mund.py` | FLUX.2 klein 4B, Apache 2.0 |
| `img/symbols.webp`, `img/hintergrund*.webp` | mit KI gemalt, Prompts in `art/auftrag_wildwuchs.py`, Seed im Namen der Datei unter `art/gemalt/wildwuchs/roh/`, freigestellt und gepackt mit `art/pack_wildwuchs.py` | Z-Image-Turbo, Apache 2.0 |
| Rahmen, Blätter, Rufe, Münzen | im Spiel gezeichnet mit `paint.ts` | eigener Code |
| `audio/*` außer Musik | berechnet mit `art/sfx_wildwuchs.py` | eigener Code |
| `audio/musik.mp3`, `audio/musik-frei.mp3`, `audio/fanfare.mp3` | mit KI erzeugt (Seeds 72, 82, 91), Lautstärke und Schleife mit `art/music_glut.py` | ACE-Step 1.5 turbo, MIT |
| Schrift Luckiest Guy | Fontsource | Apache License 2.0 |
