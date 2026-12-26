"""Contact sheet for looking at renders: sheet.py out.png background file..."""
import sys
from PIL import Image
out, bg, *f = sys.argv[1:]
im = [Image.open(x).convert('RGBA') for x in f]; n = min(4, len(im)); w = max(i.width for i in im); h = max(i.height for i in im)
s = Image.new('RGBA', (n * w, -(-len(im) // n) * h), bg)
for i, x in enumerate(im): s.alpha_composite(x, (i % n * w, i // n * h))
s.convert('RGB').save(out)
