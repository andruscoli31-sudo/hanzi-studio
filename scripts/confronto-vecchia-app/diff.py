# Confronta gli screenshot vecchia/nuova a coppie e stampa la percentuale di pixel diversi.
import glob, os
from PIL import Image, ImageChops

DIR = 'docs/screenshots/confronto-vecchia-app'
for old in sorted(glob.glob(f'{DIR}/*-vecchia.png')):
    new = old.replace('-vecchia.png', '-nuova.png')
    if not os.path.exists(new):
        continue
    a = Image.open(old).convert('RGB')
    b = Image.open(new).convert('RGB')
    if a.size != b.size:
        b = b.resize(a.size)
    diff = ImageChops.difference(a, b).convert('L').point(lambda v: 255 if v > 8 else 0)
    total = a.size[0] * a.size[1]
    changed = sum(1 for v in diff.getdata() if v)
    print(f'{os.path.basename(old)[:-12]:40s} {100 * changed / total:6.2f}% pixel diversi  {a.size}')
