"""Schreibt die Bild-Aufträge für Wildwuchs: python art/auftrag_wildwuchs.py <ordner> [a|b|c]
Der letzte Wert ist die Figur, die in den vollen Auftrag kommt."""
import json, sys
from pathlib import Path

OUT, PICK = Path(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else 'a'
STYLE = 'Premium video slot game art in a loud modern comic book style, thick bold black ink outlines, flat cel shading with two crisp shadow steps, very saturated colors, exaggerated cartoon shapes.'
GREY = 'Plain flat medium grey background, no shadow on the ground, margin on all sides, no text.'
FIGURE = {
    'a': 'an original crazy chameleon character, chubby lime green body with hot pink zigzag stripes, a wild mohawk of big magenta jungle leaves on the head, two huge round bulging turret eyes of different size looking in different directions, wide toothy maniac grin with one crooked tooth, thick curled spiral tail',
    'b': 'an original crazy chameleon character, lanky turquoise body with bright orange spots, a tall jagged orange crest from head to back, two huge bulging turret eyes with tiny pupils pointing in different directions, long pink tongue hanging out sideways, thick curled spiral tail, necklace of red berries',
    'c': 'an original crazy chameleon character, short stout violet body with bright yellow belly and yellow spiral markings, three curved horns painted with tribal dots, two gigantic bulging turret eyes, one half closed and one wide open, huge open laughing mouth, thick curled spiral tail',
}
POSE = {
    'figur': 'crouching and holding two wooden drumsticks, sly and restless, ready to snap',
    'figur-wild': 'drumming wildly in the air with two wooden drumsticks, mouth open, eyes wide, leaning forward',
    'figur-irre': 'screaming with excitement, two wooden drumsticks raised high, tongue whipping through the air, eyes popping out, sweat drops flying',
    'figur-jubel': 'exploding with joy in a huge jump, arms and legs stretched wide, mouth gigantic, tongue in a loop, eyes spinning with spirals',
}
SYMBOL = {
    'a': 'A single fat jungle leaf in bright lime green with a chunky midrib and one bite taken out of the edge, simple and plain',
    'b': 'One big glossy water drop in bright cyan blue with a thick white highlight, simple and plump',
    'c': 'A cluster of three fat juicy raspberry red jungle berries with one tiny green leaf, glossy highlights',
    'd': 'One huge exotic hot pink flower with five thick petals and a glowing yellow center',
    'e': 'A massive golden royal crown overgrown with small green vines, three thick points, a big purple gem in the front, very precious',
    'st': 'A dull round grey-blue pebble stone with a small patch of moss, plain and quiet',
    'wi': 'A golden amber gem shaped like a wide staring reptile eye with a black slit pupil, thick ornate green vine ring around it, glowing',
    'sc': 'A fat five-pointed star made of glowing yellow light, thick orange border, small leaves sprouting from behind it',
}
BACK = 'Vertical composition with a calm uncluttered middle, big leaves and vines framing the left and right edges, no characters, no animals, no text.'

def job(name, prompt, w, h, *seeds):
    return dict(datei=name, breite=w, hoehe=h, schritte=8, shift=3, seeds=list(seeds), prompt=prompt)
def figure(name, look, pose, *seeds):
    return job(name, f'{STYLE} Full body character art of {FIGURE[look]}, {POSE[pose]}. Single character, clean crisp silhouette, key light from the upper left. {GREY}', 1024, 1536, *seeds)
def symbol(k, *seeds):
    return job(f'sym-{k}', f'{STYLE} One slot machine symbol: {SYMBOL[k]}. Single centered object filling the square, chunky shape readable at tiny size, key light from the upper left. {GREY}', 1024, 1024, *seeds)
def back(name, text, *seeds):
    return job(name, f'{STYLE} {text} {BACK}', 1536, 1536, *seeds)
NORMAL = back('hintergrund', 'A glowing cartoon jungle in the late afternoon, giant teal and emerald leaves, twisted trees, shafts of yellow light, deep blue-green shadows in the middle.', 5100, 5200)

def write(name, note, jobs):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(dict(hinweis=note, modell='Tongyi-MAI/Z-Image-Turbo (Apache 2.0)', guidance=0,
        ablage='/mnt/project-files/look/wildwuchs/roh/<datei>-<seed>.webp', bilder=jobs), ensure_ascii=False, indent=1))
    print(name, len(jobs), 'Motive', sum(len(j['seeds']) for j in jobs), 'Bilder')

write('auftrag-stilprobe.json', 'Kleine Stilprobe, kann sofort laufen.',
      [figure(f'figur-{k}', k, 'figur', 5001, 5002) for k in FIGURE] + [NORMAL, symbol('c', 5303, 5403), symbol('e', 5305, 5405)])
write('auftrag-voll.json', f'NOCH NICHT STARTEN. Läuft erst, wenn die Person die Figur gesehen hat. Figur: {PICK}.',
      [figure(p, PICK, p, 5001, 5002, 5003) for p in POSE] + [symbol(k, 5300 + i, 5400 + i, 5500 + i) for i, k in enumerate(SYMBOL)] + [
          NORMAL,
          back('hintergrund-frei', 'The same kind of cartoon jungle at night gone completely wild, neon pink and electric violet plants glowing, giant flowers bursting open, bright yellow fireflies, deep purple in the middle.', 5100, 5200, 5300),
          job('ranke', f'{STYLE} A thick vertical jungle vine trunk, straight from top to bottom edge, with big leaves, small pink flowers and curls on both sides. Key light from the upper left. {GREY}', 768, 1536, 5601, 5602, 5603),
          job('logo', f'{STYLE} A wide empty wooden sign board of crooked planks, overgrown with bright green vines and pink flowers along the edge, the front is empty and smooth, no letters. {GREY}', 1536, 768, 5701, 5702, 5703),
          job('kachel', f'{STYLE} Close portrait of {FIGURE[PICK]}, screaming with joy into the viewer, two wooden drumsticks raised. Glowing neon jungle behind. Quiet dark area along the bottom edge, no text.', 1024, 1024, 5801, 5802, 5803),
      ])
