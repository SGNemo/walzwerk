# Herkunft von Bildern und Klängen

| Dateien unter `src/skins/glut/` | Entstehung | Werkzeug und Lizenz |
| --- | --- | --- |
| `img/figur*.webp`, `img/hintergrund*.webp`, `img/kachel.webp`, Symbole in `img/symbols.webp` außer der Asche | gemalt mit KI, Prompts und Seeds der Symbole in `art/gemalt/glut/auftrag.json` | Z-Image-Turbo, Apache 2.0 |
| Freistellen der Figuren und Symbole | `art/cutout.py` | BiRefNet, MIT |
| `img/frame*.webp`, `img/word_*.webp`, `img/digits.webp`, `img/coins.webp`, `img/button*.webp`, Asche in `img/symbols.webp` (Platzhalter) | 3D-Modelle aus `art/blender/`, zusammengestellt mit `art/pack_glut.py` | eigener Code, gerendert mit Blender |
| `audio/*` außer Musik | berechnet mit `art/sfx_glut.py` | eigener Code |
| `audio/musik.mp3`, `audio/musik-frei.mp3`, `audio/fanfare.mp3` | mit KI erzeugt, Lautstärke und Schleife mit `art/music_glut.py` | ACE-Step 1.5 turbo, MIT |
| Schriften Alfa Slab One, Barlow Condensed | Fontsource | SIL Open Font License 1.1 |

| Dateien unter `src/skins/juwelen/` | Entstehung | Werkzeug und Lizenz |
| --- | --- | --- |
| `img/symbols.webp` | vorläufig: Steine als 3D-Modelle aus `art/blender/juwelen_symbols.py`, Stern gezeichnet mit `art/pack_juwelen.py` | eigener Code, gerendert mit Blender |
| `img/figur.webp` | gemalt mit KI (Seed 6203), Ausschnitt per Hand geschlossen; freigestellt mit `art/cutout.py` | Z-Image-Turbo, Apache 2.0; BiRefNet, MIT |
| `img/hintergrund*.webp`, `img/tresor.webp`, `img/rad.webp` | vorläufig: gezeichnet mit `art/pack_juwelen.py` | eigener Code |
| `audio/musik.mp3`, `audio/musik-frei.mp3`, `audio/fanfare.mp3` | mit KI erzeugt (Seeds 41, 52, 62), Lautstärke und Schleife mit `art/music_glut.py` | ACE-Step 1.5 turbo, MIT |
| übrige `audio/*` | berechnet mit `art/sfx_juwelen.py` | eigener Code |
| Schriften Cinzel, Josefin Sans | Fontsource | SIL Open Font License 1.1 |

## Wildwuchs (`src/skins/wildwuchs/`)

| Datei | Herkunft | Lizenz |
| --- | --- | --- |
| `img/figur.webp`, `img/arm-l.webp`, `img/arm-r.webp` | mit KI gemalt, Seed 5002, Prompt `figur-a` in `art/auftrag_wildwuchs.py`, zerlegt mit `art/cut_wildwuchs.py` | Z-Image-Turbo, Apache 2.0 |
| `img/symbols.webp`, `img/hintergrund*.webp`, `img/kachel.webp` | mit KI gemalt, Prompts in `art/auftrag_wildwuchs.py`, Seed im Namen der Datei unter `art/gemalt/wildwuchs/roh/`, freigestellt und gepackt mit `art/pack_wildwuchs.py` | Z-Image-Turbo, Apache 2.0 |
| Rahmen, Blätter, Rufe, Münzen | im Spiel gezeichnet mit `paint.ts` | eigener Code |
| `audio/*` außer Musik | berechnet mit `art/sfx_wildwuchs.py` | eigener Code |
| `audio/musik.mp3`, `audio/musik-frei.mp3`, `audio/fanfare.mp3` | mit KI erzeugt (Seeds 72, 82, 91), Lautstärke und Schleife mit `art/music_glut.py` | ACE-Step 1.5 turbo, MIT |
| Schrift Luckiest Guy | Fontsource | Apache License 2.0 |
