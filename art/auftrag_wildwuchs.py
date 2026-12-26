"""Schreibt die Bild-Aufträge für Wildwuchs: python art/auftrag_wildwuchs.py <ordner> [a|b|c]
Der letzte Wert ist die Figur, die in den vollen Auftrag kommt. Gewählt am 26.12.2026: a, Bild 5002.
Die Posen entstehen aus diesem Bild und nicht aus neuem Text, damit es überall dieselbe Figur bleibt."""
import json, sys
from pathlib import Path

OUT, PICK = Path(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else 'a'
STYLE = 'Premium video slot game art in a loud modern comic book style, thick bold black ink outlines, flat cel shading with two crisp shadow steps, very saturated colors, exaggerated cartoon shapes.'
GREY = 'Plain flat medium grey background, floating in the air, absolutely no shadow, no ground, margin on all sides, no text.'
FIGURE = {
    'a': 'an original crazy chameleon character, chubby lime green body with hot pink zigzag stripes, a wild mohawk of big magenta jungle leaves on the head, two huge round bulging turret eyes of different size looking in different directions, wide toothy maniac grin with one crooked tooth, thick curled spiral tail',
    'b': 'an original crazy chameleon character, lanky turquoise body with bright orange spots, a tall jagged orange crest from head to back, two huge bulging turret eyes with tiny pupils pointing in different directions, long pink tongue hanging out sideways, thick curled spiral tail, necklace of red berries',
    'c': 'an original crazy chameleon character, short stout violet body with bright yellow belly and yellow spiral markings, three curved horns painted with tribal dots, two gigantic bulging turret eyes, one half closed and one wide open, huge open laughing mouth, thick curled spiral tail',
}
POSE = 'crouching and holding two wooden drumsticks, sly and restless, ready to snap'
SAME = 'Keep exactly the same cartoon chameleon character: same lime green skin, same hot pink zigzag stripes, same magenta leaf mohawk, same face proportions, same thick black outlines and flat cel shading.'
EDIT = {
    'pose-ohne-arme': ('Remove both arms, both hands and both drumsticks completely and draw the plain green body that was hidden behind them. Do not change anything else, same position, same size.', 3),
    'pose-schrei': ('Only change the mouth: it is now wide open in a crazy scream, dark red inside with a big pink tongue and all the teeth. Do not change anything else, same position, same size.', 3),
    'pose-wild': ('New pose: he leans forward and drums wildly downwards with both wooden drumsticks, mouth open, eyes wide.', 3),
    'pose-irre': ('New pose: he screams with excitement, both drumsticks raised high above the head, eyes popping out with tiny pupils, long pink tongue whipping through the air, a few sweat drops.', 3),
    'pose-jubel': ('New pose: he explodes with joy in a huge jump, seen from the front, arms and legs stretched wide, a drumstick in each hand, gigantic open mouth, spirals in both eyes.', 4),
}
SYMBOL = {
    'a': 'A single fat jungle leaf in bright lime green with a chunky midrib and one bite taken out of the edge, simple and plain',
    'b': 'One big glossy water drop in bright cyan blue with a thick white highlight, simple and plump',
    'c': 'A cluster of three fat juicy deep violet jungle berries with one tiny green leaf, glossy highlights',
    'd': 'One huge exotic hot pink flower with five thick petals and a glowing yellow center',
    'e': 'A massive golden royal crown overgrown with small green vines, three thick points, a big purple gem in the front, very precious',
    'st': 'A dull round grey-blue pebble stone with a small patch of moss, plain and quiet',
    'wi': 'A golden amber gem shaped like a wide staring reptile eye with a black slit pupil, thick ornate green vine ring around it, glowing',
    'sc': 'A fat five-pointed star made of glowing yellow light, thick orange border, small leaves sprouting from behind it',
}
BACK = 'Vertical composition with a calm uncluttered middle, big leaves and vines framing the left and right edges, no characters, no animals, no text.'

def job(name, prompt, w, h, *seeds):
    return dict(datei=name, breite=w, hoehe=h, schritte=8, shift=3, seeds=list(seeds), prompt=prompt)
def figure(name, look, *seeds):
    return job(name, f'{STYLE} Full body character art of {FIGURE[look]}, {POSE}. Single character, clean crisp silhouette, key light from the upper left. {GREY}', 1024, 1536, *seeds)
def symbol(k, *seeds):
    return job(f'sym-{k}', f'{STYLE} One slot machine symbol: {SYMBOL[k]}. Single centered object filling the square, chunky shape readable at tiny size, key light from the upper left. {GREY}', 1024, 1024, *seeds)
def back(name, text, *seeds):
    return job(name, f'{STYLE} {text} {BACK}', 1536, 1536, *seeds)
NORMAL = back('hintergrund', 'A glowing cartoon jungle in the late afternoon, giant teal and emerald leaves, twisted trees, shafts of yellow light, deep blue-green shadows in the middle.', 5100, 5200)

def edit(name, text, count):
    return dict(datei=name, vorlage=f'/mnt/project-files/wildwuchs-figur-{PICK}-5002.webp', breite=1024, hoehe=1536, seeds=[6001 + i for i in range(count)],
                prompt=f'{text} {SAME} {GREY}')

def write(name, note, jobs, **extra):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps({**dict(hinweis=note, modell='Tongyi-MAI/Z-Image-Turbo (Apache 2.0)', guidance=0,
        ablage='/mnt/project-files/look/wildwuchs/roh/<datei>-<seed>.webp', bilder=jobs), **extra}, ensure_ascii=False, indent=1))
    print(name, len(jobs), 'Motive', sum(len(j['seeds']) for j in jobs), 'Bilder')

write('auftrag-stilprobe.json', 'Kleine Stilprobe, kann sofort laufen.',
      [figure(f'figur-{k}', k, 5001, 5002) for k in FIGURE] + [NORMAL, symbol('c', 5303, 5403), symbol('e', 5305, 5405)])
write('auftrag-voll.json', f'Figur {PICK} ist gewählt, darf laufen. Reihenfolge einhalten.',
      [symbol(k, 5300 + i, 5400 + i, 5500 + i) for i, k in enumerate(SYMBOL)] + [
          NORMAL,
          back('hintergrund-frei', 'The same kind of cartoon jungle at night gone completely wild, neon pink and electric violet plants glowing, giant flowers bursting open, bright yellow fireflies, deep purple in the middle.', 5100, 5200, 5300),
          job('ranke', f'{STYLE} A thick vertical jungle vine trunk, straight from top to bottom edge, with big leaves, small pink flowers and curls on both sides. Key light from the upper left. {GREY}', 768, 1536, 5601, 5602, 5603),
          job('logo', f'{STYLE} A wide empty wooden sign board of crooked planks, overgrown with bright green vines and pink flowers along the edge, the front is empty and smooth, no letters. {GREY}', 1536, 768, 5701, 5702, 5703),
      ])
write('auftrag-posen.json', 'Bearbeitet das gewählte Bild (Feld vorlage), damit es dieselbe Figur bleibt. Dafür ein Modell, das Bilder bearbeitet. '
      'Reihenfolge einhalten. Verändert sich die Figur trotzdem, nach den ersten beiden Motiven aufhören und Bescheid sagen. Ersatz: Qwen/Qwen-Image-Edit-2511 (Apache 2.0).',
      [edit(k, *v) for k, v in EDIT.items()] + [dict(edit('kachel', 'Close portrait of him, screaming with joy into the viewer, both wooden drumsticks raised, in a glowing neon jungle at night. Quiet dark area along the bottom edge, no text.', 3), breite=1024, hoehe=1024, prompt=f'Close portrait of him, screaming with joy into the viewer, both wooden drumsticks raised, in a glowing neon jungle at night. Quiet dark area along the bottom edge, no text. {SAME}')],
      modell='black-forest-labs/FLUX.2-klein-4B (Apache 2.0)', guidance=1, schritte=4)
