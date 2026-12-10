"""Optimiza los sprites fuente (assets/sprites-src) para móvil -> public/assets/sprites.

- Recorta al contenido real (ignora píxeles sueltos casi transparentes en los bordes).
- Reescala a un lado máximo de 512 px (en pantalla se ven a ~60-120 px lógicos).
- tile-*.jpg se reducen a 512x512 JPG.
- El logo (assets/logo-cartoon-src.png) va a public/assets/logo-cartoon.png.

Uso:  python3 tools/optimize_sprites.py      (requiere Pillow y numpy)
"""
from pathlib import Path
from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC, DST = ROOT / 'assets' / 'sprites-src', ROOT / 'public' / 'assets' / 'sprites'
MAX_SIDE, PAD = 512, 6
BIG = {'prop-wall.png': 768, 'item-essence.png': 256, 'boss-tintero.png': 640, 'puzzle-bramble.png': 512}  # sprites anchos que se ven grandes en pantalla
DST.mkdir(parents=True, exist_ok=True)

def content_box(alpha):
    mask = alpha > 64
    cols = np.where(mask.sum(axis=0) >= 6)[0]
    rows = np.where(mask.sum(axis=1) >= 6)[0]
    return cols.min(), rows.min(), cols.max() + 1, rows.max() + 1

for f in sorted(SRC.glob('*.png')):
    im = Image.open(f).convert('RGBA')
    x0, y0, x1, y1 = content_box(np.array(im)[:, :, 3])
    im = im.crop((max(0, x0 - PAD), max(0, y0 - PAD), min(im.width, x1 + PAD), min(im.height, y1 + PAD)))
    k = min(1, BIG.get(f.name, MAX_SIDE) / max(im.size))
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    im.save(DST / f.name, optimize=True)
    print(f'{f.name:20s} -> {im.size}  {(DST / f.name).stat().st_size // 1024} KB')

for f in SRC.glob('tile-*.jpg'):
    im = Image.open(f).convert('RGB').resize((512, 512), Image.LANCZOS)
    im.save(DST / f.name, quality=88, optimize=True)
    print(f'{f.name:20s} -> {im.size}  {(DST / f.name).stat().st_size // 1024} KB')

# Logo de la pantalla de título -> public/assets/logo-cartoon.png (lado máx. 900 px)
LOGO = ROOT / 'assets' / 'logo-cartoon-src.png'
if LOGO.exists():
    im = Image.open(LOGO).convert('RGBA')
    x0, y0, x1, y1 = content_box(np.array(im)[:, :, 3])
    im = im.crop((max(0, x0 - PAD), max(0, y0 - PAD), min(im.width, x1 + PAD), min(im.height, y1 + PAD)))
    k = min(1, 760 / max(im.size))
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = ROOT / 'public' / 'assets' / 'logo-cartoon.png'
    im.save(out, optimize=True)
    print(f'logo-cartoon.png     -> {im.size}  {out.stat().st_size // 1024} KB')

# Íconos PWA desde el arte de Kromi (assets/icon-kromi-src.jpg)
ICON = ROOT / 'assets' / 'icon-kromi-src.jpg'
if ICON.exists():
    im = Image.open(ICON).convert('RGB')
    for size in (512, 192):
        out = ROOT / 'public' / 'icons' / f'icon-{size}.png'
        im.resize((size, size), Image.LANCZOS).save(out, optimize=True)
        print(f'icon-{size}.png         -> {out.stat().st_size // 1024} KB')

# Variantes derivadas de public/icons/icon-512.png (fuente única de los íconos PWA)
I512 = ROOT / 'public' / 'icons' / 'icon-512.png'
if I512.exists():
    base = Image.open(I512).convert('RGB')
    for name, size in (('icon-192.png', 192), ('apple-touch-icon.png', 180)):
        out = ROOT / 'public' / 'icons' / name
        base.resize((size, size), Image.LANCZOS).save(out, optimize=True)
        print(f'{name:<21}-> {size}x{size}  {out.stat().st_size // 1024} KB')
