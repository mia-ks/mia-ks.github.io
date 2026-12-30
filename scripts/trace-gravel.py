"""Trace Gravel's demo video into the poster and the two GIFs.

uv run --no-project --with potracer --with pillow --with numpy python scripts/trace-gravel.py gravel-demo.mp4 poster.svg

Three tones: solid, a 50% weave, and bare paper. Unlike the drawings, a photo must not turn into
a negative on dark paper, so the poster paints with --shade/--light and the dark GIF swaps its bits.
"""
import io
import subprocess
import sys
from pathlib import Path

import numpy as np
import potrace
from PIL import Image, ImageFilter, ImageOps

VIDEO, POSTER = sys.argv[1:3]
DEMOS = Path(__file__).resolve().parents[1] / 'site' / 'demos'
PALETTES = {'light': ('e6dcc4', '2b251a'), 'dark': ('15130f', 'd6ccb5')}
# start second, frames, square crop (x, y, side) in a 960 px wide frame, the two tone limits
SHOTS = [(28.0, 11, (300, 0, 500), 60, 100), (30.1, 11, (300, 80, 440), 52, 88), (52.75, 12, (185, 85, 455), 72, 122)]
STILL = (53.3, (200, 110, 430), 75, 125)


def tones(image, crop, side, blur):
    x, y, size = crop
    a = np.asarray(image.crop((x, y, x+size, y+size)).convert('RGB')).astype(float) @ [.2, .6, .2]
    im = Image.fromarray(a.clip(0, 255).astype('uint8')).resize((side, side), Image.Resampling.LANCZOS)
    return np.asarray(ImageOps.autocontrast(im, cutoff=2).filter(ImageFilter.GaussianBlur(blur)))


def frames(start, count, fps='100/9'):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-ss', str(start), '-i', VIDEO, '-vf', f'fps={fps},scale=960:-2',
                                   '-frames:v', str(count), '-f', 'image2pipe', '-c:v', 'png', '-'])
    parts = raw.split(b'\x89PNG\r\n\x1a\n')[1:]
    return [Image.open(io.BytesIO(b'\x89PNG\r\n\x1a\n' + p)) for p in parts]


def outline(mask, specks, scale):
    def at(p):
        return f'{p.x*scale:.1f} {p.y*scale:.1f}'

    path = ''
    for curve in potrace.Bitmap(~mask).trace(turdsize=specks, opttolerance=.8):
        path += 'M' + at(curve.start_point)
        for s in curve.segments:
            path += f'L{at(s.c)}L{at(s.end_point)}' if s.is_corner else f'C{at(s.c1)} {at(s.c2)} {at(s.end_point)}'
        path += 'Z'
    return path


start, crop, low, high = STILL
a = tones(frames(start, 1)[0], crop, 540, 1.3)
dark, mid = outline(a < low, 30, 240/540), outline(a < high, 60, 240/540)
Path(POSTER).write_text(
    '<svg class="traced" aria-hidden="true" viewBox="0 0 240 240"><defs><pattern id="tone" width="3" height="3" patternUnits="userSpaceOnUse">'
    '<path d="M0 0h1.5v1.5H0ZM1.5 1.5H3V3H1.5Z" fill="var(--shade)"/></pattern></defs><path d="M0 0h240v240H0Z" fill="var(--light)"/>'
    f'<path fill-rule="evenodd" fill="url(#tone)" d="{mid}"/><path fill-rule="evenodd" fill="var(--shade)" d="{dark}"/></svg>')

yy, xx = np.mgrid[:240, :240]
bits = []
for start, count, crop, low, high in SHOTS:
    for im in frames(start, count):
        a = tones(im, crop, 240, .6)
        bits.append((a < low) | ((a < high) & ((xx + yy) % 2 == 0)))
for theme, colors in PALETTES.items():
    out = []
    for b in bits:
        im = Image.fromarray((b if theme == 'light' else ~b).astype('uint8'), 'P')
        im.putpalette(b''.join(bytes.fromhex(c) for c in colors).ljust(768, b'\0'))
        out.append(im)
    out[0].save(DEMOS / f'gravel-{theme}.gif', save_all=True, append_images=out[1:], duration=90, loop=0, optimize=True, disposal=1)
print(len(bits), 'frames,', Path(POSTER).stat().st_size // 1024, 'KB poster')
