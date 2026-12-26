# Herkunft von Bildern und Klängen

| Dateien unter `src/skins/glut/` | Entstehung | Werkzeug und Lizenz |
| --- | --- | --- |
| `img/figur*.webp`, `img/hintergrund*.webp`, Joker in `img/symbols.webp` | gemalt mit KI, Prompts und Seeds in `art/gemalt/glut/` | Z-Image-Turbo, Apache 2.0 |
| Freistellen der Figuren und Symbole | `art/cutout.py` | BiRefNet, MIT |
| `img/frame*.webp`, `img/word_*.webp`, `img/digits.webp`, `img/coins.webp`, `img/button*.webp` | 3D-Modelle aus `art/blender/`, zusammengestellt mit `art/pack_glut.py` | eigener Code, gerendert mit Blender |
| `audio/*` außer Musik | berechnet mit `art/sfx_glut.py` | eigener Code |
| `audio/musik.mp3`, `audio/musik-frei.mp3`, `audio/fanfare.mp3` | mit KI erzeugt, Lautstärke und Schleife mit `art/music_glut.py` | ACE-Step 1.5 turbo, MIT |
| Schriften Alfa Slab One, Barlow Condensed | Fontsource | SIL Open Font License 1.1 |

| Dateien unter `src/skins/juwelen/` | Entstehung | Werkzeug und Lizenz |
| --- | --- | --- |
| `img/symbols.webp` | vorläufig: Steine als 3D-Modelle aus `art/blender/juwelen_symbols.py`, Stern gezeichnet mit `art/pack_juwelen.py` | eigener Code, gerendert mit Blender |
| `img/figur.webp` | gemalt mit KI (Seed 6203), Ausschnitt per Hand geschlossen; freigestellt mit `art/cutout.py` | Z-Image-Turbo, Apache 2.0; BiRefNet, MIT |
| `img/hintergrund*.webp`, `img/tresor.webp`, `img/rad.webp` | vorläufig: gezeichnet mit `art/pack_juwelen.py` | eigener Code |
| `audio/*` | berechnet mit `art/sfx_juwelen.py` | eigener Code |
| Schriften Cinzel, Josefin Sans | Fontsource | SIL Open Font License 1.1 |
