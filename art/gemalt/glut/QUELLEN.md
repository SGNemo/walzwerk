# Herkunft der gemalten Bilder und der Musik für Glut

| Was | Modell | Lizenz |
| --- | --- | --- |
| Alle Bilder in `roh/`, Prompts und Seeds in `prompts.json` | [Z-Image-Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) | Apache 2.0 |
| Freistellen | [BiRefNet](https://huggingface.co/ZhengPeng7/BiRefNet), ONNX-Fassung von onnx-community | MIT |
| Musik, Vorgaben in `musik.json` (die Dateien liegen in `src/skins/glut/audio/`) | [ACE-Step 1.5 turbo](https://huggingface.co/ACE-Step/Ace-Step1.5), gerechnet mit acestep.cpp | MIT |

Qwen-Image-2.1 ist wegen seiner reinen Forschungslizenz nicht verwendbar.

- `roh/`: ausgewählte Bilder, unverändert. `fertig/`: freigestellt und eingepasst.
- `figur-haar` und `figur-jubel-haar`: weiß heißt, dass sich das Haar dort stark bewegen darf.
- `figur` und `figur-jubel` hat der Thread „Look und Sound“ mit `art/cutout.py` freigestellt, die Flammen am Hammer gehören dazu. Nur in der Kachel ist die Flamme mit `figuren_putzen.py` entfernt.
- `kachel` ist aus `figur` und `hintergrund-frei` zusammengesetzt, damit in der Lobby dieselbe Person steht.
- Von Hand nachbearbeitet: Öse der Glocke, abgelöste Flamme am Logo, Kantenlicht der Kohle.
- Die Skripte sind die benutzten Arbeitsskripte. Ihre Pfade (`m/`, `mus/`, `cut/`, `roh/`) gelten relativ zu einem Arbeitsordner.
- Musik: normal 105 bpm, e-Moll. Freispiele 132 bpm, h-Moll. Fanfare G-Dur. Gemessen.
- Asche: zweiter Versuch, Schatten und breiter Rand mit `skripte/asche.py` entfernt.
- Die Vorgaben für die Musik von Juwelen und Wildwuchs stehen in `art/gemalt/musik.json` (ACE-Step 1.5 turbo, MIT).
