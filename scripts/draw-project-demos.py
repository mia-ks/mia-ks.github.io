"""Draw two-color project demos. Requires Pillow and a monospace font."""
import math
import random
import subprocess
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont

SIDE = 240
FONT_PATH = subprocess.check_output(['fc-match', '-f', '%{file}', 'monospace'], text=True)
FONT = ImageFont.truetype(FONT_PATH, 10)
SMALL = ImageFont.truetype(FONT_PATH, 8)
HUGE = ImageFont.truetype(FONT_PATH, 26)
PALETTES = {'light': ('e6dcc4', '2b251a'), 'dark': ('15130f', 'd6ccb5')}
OUTPUT = Path(__file__).resolve().parents[1] / 'site' / 'demos'


def box(d, x, y, w, h, fill=0, radius=4, outline=1):
    d.rounded_rectangle((x, y, x + w - 1, y + h - 1), radius, fill, outline)


def text(d, x, y, label, fill=1, font=FONT, anchor='lt'):
    d.text((x, y), label, font=font, fill=fill, anchor=anchor)


def point(d, x, y, radius=3, fill=1):
    d.ellipse((x-radius, y-radius, x+radius, y+radius), fill)


def step(frame, start, end):
    t = min(1, max(0, (frame - start) / (end - start)))
    return t * t * (3 - 2 * t)


WHEEL = ['LocalSend', 'Media', 'HUD', 'Workspaces', 'Network', 'System']


def wheel_icon(d, name, x, y, ink):
    if name == 'LocalSend':
        d.ellipse((x-6, y-6, x+6, y+6), outline=ink); point(d, x, y, 2, ink)
    elif name == 'Media':
        d.polygon([(x-5, y-4), (x-5, y+4), (x, y)], fill=ink)
        for i in (2, 5):
            d.line((x+i, y-4, x+i, y+4), fill=ink, width=2)
    elif name == 'HUD':
        for i, h in enumerate((3, 6, 4, 9)):
            d.line((x-5+i*3, y+5, x-5+i*3, y+5-h), fill=ink)
    elif name == 'Workspaces':
        for i in range(4):
            a, b = x-5+(i % 2)*6, y-5+(i//2)*6
            d.rectangle((a, b, a+4, b+4), outline=ink)
    elif name == 'Network':
        point(d, x, y, 1, ink)
        for r in (4, 7):
            d.arc((x-r, y-r, x+r, y+r), -50, 50, fill=ink); d.arc((x-r, y-r, x+r, y+r), 130, 230, fill=ink)
    elif name == 'System':
        d.arc((x-5, y-5, x+5, y+5), -55, 235, fill=ink); d.line((x, y-6, x, y-1), fill=ink)
    else:  # a workspace: its little window layout
        d.rectangle((x-6, y-4, x+6, y+4), outline=ink)
        if name != '2':
            d.line((x+1, y-4, x+1, y+4), fill=ink)
        if name == '3':
            d.line((x+1, y, x+6, y), fill=ink)


def radiux(d, f):
    # Same geometry and spring as Radiux's WheelRadar.qml: four hexagon rings, six spokes,
    # and a blob whose corners stretch towards the finger.
    cx, cy, big = 120, 112, 58
    submenu = f >= 27
    opening = min(1, (f-26)/4 if submenu else (f-1)/5)
    if opening > 0:
        eased = 1 - (1-opening)**3
        twist = (60 if submenu else -48.13) * (1-opening)**2.5
        reach = 1 if submenu else eased

        def at(i, r):
            a = math.radians(-90 + i*60 + twist)
            return cx + math.cos(a)*big*r*reach, cy + math.sin(a)*big*r*reach

        def steer(g):
            return (-30 + 120*step(g, 13, 22), step(g, 9, 13)) if g < 26 else (90, 0)

        radii, speed = [.27]*6, [0]*6
        if not submenu:
            for tick in range(int(f*5.4)):
                angle, pull = steer(tick/5.4)
                for i in range(6):
                    goal = .27 + .70*pull*max(0, math.cos(math.radians(-90+i*60-angle)))**1.55
                    speed[i] += (goal-radii[i])*.16 - speed[i]*.28
                    radii[i] += speed[i]
        for ring in (.25, .5, .75, 1):
            for i in range(6):
                (x0, y0), (x1, y1) = at(i, ring), at(i+1, ring)
                for k in range(0, round(big*ring), 3):
                    d.point((x0+(x1-x0)*k/(big*ring), y0+(y1-y0)*k/(big*ring)), 1)
        for i in range(6):
            for k in range(0, big, 3):
                d.point(at(i, k/big), 1)
        blob = [at(i, radii[i]) for i in range(6)]
        mask = Image.new('1', (SIDE, SIDE))
        ImageDraw.Draw(mask).polygon(blob, fill=1)
        weave = Image.new('1', (SIDE, SIDE))
        weave.putdata([(x+y) % 2 for y in range(SIDE) for x in range(SIDE)])
        d._image.paste(1, (0, 0), ImageChops.logical_and(mask, weave))
        d.line(blob + blob[:1], fill=1, width=2)
        angle, pull = steer(f)
        chosen = -1 if submenu or pull < .8 else round((angle+90)/60) % 6
        for i, name in enumerate(['1', '2', '3'] if submenu else WHEEL):
            x, y = (round(v) for v in at(i, 1))
            r = 13 if i == chosen else 11
            d.ellipse((x-r, y-r, x+r, y+r), fill=int(i == chosen), outline=1)
            wheel_icon(d, name, x, y, int(i != chosen))
            if opening > .7:
                w = d.textlength(name, font=SMALL)/2 + 1
                d.rectangle((x-w, y+r+2, x+w, y+r+10), fill=0)
                text(d, x, y+r+6, name, font=SMALL, anchor='mm')
        if pull and not submenu:
            a = math.radians(angle)
            point(d, cx+math.cos(a)*big*.62*pull, cy+math.sin(a)*big*.62*pull, 2, 0)
            point(d, cx+math.cos(a)*big*.62*pull, cy+math.sin(a)*big*.62*pull, 1)
    # The touchpad: three fingers open it, the index finger steers, lifting it selects.
    for k in range(40, 201, 4):
        d.point((k, 198), 1)
    angle, pull = (-30 + 120*step(f, 13, 22), step(f, 9, 13))
    a = math.radians(angle)
    if f < 26:
        point(d, 92+math.cos(a)*7*pull, 219+math.sin(a)*7*pull, 5)
    else:
        d.ellipse((87, 221, 97, 231), outline=1)
    point(d, 116, 212, 5); point(d, 140, 212, 5)


def sudoku(d, f):
    givens = ['530070000', '600195000', '098000060', '800060003', '400803001',
              '700020006', '060000280', '000419005', '000080079']
    x, y, pitch = 57, 48, 14
    if f >= 6:
        d.rectangle((x+29, y+1, x+41, y+13), fill=1)
    for i in range(10):
        weight = 2 if i % 3 == 0 else 1
        d.line((x+i*pitch, y, x+i*pitch, y+126), fill=1, width=weight)
        d.line((x, y+i*pitch, x+126, y+i*pitch), fill=1, width=weight)
    for r, row in enumerate(givens):
        for c, value in enumerate(row):
            if value != '0':
                text(d, x+c*14+7, y+r*14+7, value, anchor='mm')
    if f >= 17:
        text(d, x+35, y+7, '4', fill=0, anchor='mm')
    for i in range(9):
        selected = i == 3 and f >= 11
        box(d, 49+i*16, 185, 14, 17, int(selected), radius=2)
        text(d, 56+i*16, 193, str(i+1), fill=int(not selected), anchor='mm')


def blocks(d, f):
    x, y, pitch = 60, 47, 15
    occupied = {(r,c) for r,c in [(0,2),(1,2),(2,2),(1,5),(1,6),(2,5),(2,6),(4,1),(4,2)]}
    if f < 24:
        occupied |= {(7,c) for c in range(5)}
    if 20 <= f < 24:
        occupied |= {(7,c) for c in range(5,8)}
    for r in range(8):
        for c in range(8):
            box(d, x+c*pitch, y+r*pitch, 13, 13, int((r,c) in occupied), radius=2)
    if f < 20:
        t = step(f, 6, 19)
        for i in range(3):
            box(d, round(96 + 39*t)+i*pitch, round(188 - 36*t), 13, 13, 1, radius=2)
    if 24 <= f < 31:
        text(d, 120, 194, 'ROW CLEARED', anchor='mm')


def mahjong(d, f):
    tiles = [(x,y) for y in range(3) for x in range(5)]
    for col, row in tiles:
        if f >= 22 and (col,row) in {(0,1),(4,1)}:
            continue
        x, y = 52 + col*27, 74 + row*30
        chosen = row == 1 and (col == 0 and f >= 8 or col == 4 and f >= 16)
        box(d,x,y,25,28,int(chosen),radius=2)
        face = 3 if row == 1 and col in (0,4) else 1+(col+row)%4
        for k in range(face):
            point(d,x+8+(k%2)*8,y+9+(k//2)*8,2,int(not chosen))
    box(d, 105, 96, 25, 28, radius=2)
    point(d, 117, 109, 3)
    text(d, 120, 180, 'MATCH FREE TILES', anchor='mm')


def music(d, f, metro=False):
    box(d, 76, 43, 88, 158, radius=11)
    if metro or f >= 19:
        box(d, 92, 54, 56, 49, radius=3)
        point(d,120,78,15); point(d,120,78,6,0); point(d,120,78,2)
        d.line((94,110,125,110),fill=1,width=2)
        d.line((94,120,146,120),fill=1)
        point(d, 103 + min(f,28)//2,120,2)
    else:
        for i, label in enumerate(('Songs','Albums','Artists','Playlists')):
            selected = i == min(3,f//5)
            if selected:
                box(d, 84, 55+i*16, 72, 15, 1, radius=1)
            text(d, 90, 59+i*16, label, int(not selected), SMALL)
    point(d,120,160,29); point(d,120,160,10,0)
    a = f * (0.17 if metro else 0.25)
    point(d,120+math.cos(a)*22,160+math.sin(a)*22,2,0)
    text(d,120,160,'>' if metro else '•',anchor='mm')


def quickcircle(d, f):
    box(d, 72, 46, 96, 153, radius=9)
    box(d,83,60,74,79,radius=3)
    d.polygon([(90,125),(114,91),(135,125)],fill=1)
    point(d,139,82,6)
    if 5 <= f < 20:
        d.arc((85,71,150,133), -95, -95+round(359*step(f,5,17)), fill=1, width=3)
    if f >= 20:
        box(d,80,140,80,52,1)
        text(d,120,152,'VISUAL SEARCH',0,SMALL,anchor='mm')
        text(d,120,169,'Copy · Translate',0,SMALL,anchor='mm')
    else:
        d.line((87,155,148,155),fill=1,width=2)
        d.line((87,165,136,165),fill=1)


def pypeg(d, f):
    box(d, 39, 57, 162, 126, radius=5)
    d.line((39,76,200,76),fill=1)
    text(d,49,62,'> pypeg')
    text(d,49,90,'clip.mp4  →  20 MB')
    text(d,49,113,'Trim  00:04 – 00:17',font=SMALL)
    text(d,49,133,'Pass 1 / 2' if f < 16 else 'Pass 2 / 2' if f < 27 else 'Saved clip.mp4',font=SMALL)
    box(d,49,152,141,10,radius=1)
    width = round(step(f,5,27)*137)
    if width:
        d.rectangle((51,154,50+width,159),fill=1)


def evil_linking(d, f):
    # A window dragged off the right screen edge comes out of the left edge of the other one.
    screens = [(22, 74, 94, 74), (124, 74, 94, 74)]
    x = 34 + round(116 * step(f, 7, 24))
    for n, (sx, sy, sw, sh) in enumerate(screens):
        layer = Image.new('P', (sw - 4, sh - 4))
        w = ImageDraw.Draw(layer)
        wx, wy = x - sx - 2 - (8 if n else 0), 16
        box(w, wx, wy, 60, 40, radius=2)
        w.rectangle((wx, wy, wx + 59, wy + 8), fill=1)
        for i, length in enumerate((34, 42, 22)):
            shown = min(length, max(0, f * 5 - i * 50))
            if shown:
                w.line((wx + 7, wy + 17 + i * 7, wx + 7 + shown, wy + 17 + i * 7), fill=1)
        box(d, sx, sy, sw, sh)
        d._image.paste(layer, (sx + 2, sy + 2))
        d.line((sx + sw // 2, sy + sh, sx + sw // 2, sy + sh + 10), fill=1, width=2)
        d.line((sx + 30, sy + sh + 11, sx + sw - 31, sy + sh + 11), fill=1, width=2)
        text(d, sx + sw // 2, 178, ('laptop', 'desktop')[n], font=SMALL, anchor='mm')
    if f >= 26:
        text(d, 120, 200, 'STILL RUNNING', anchor='mm')


def kvoard(d, f):
    # Taps land beside the keys, then the grid bulges to where they landed.
    thumbs = [(86, 132), (164, 118)]
    amount = 0.34 * step(f, 14, 26)

    def warp(x, y):
        dx = dy = 0
        for cx, cy in thumbs:
            g = math.exp(-((x-cx)**2 + (y-cy)**2) / (2 * 32**2))
            dx += (x-cx) * amount * g
            dy += (y-cy) * amount * g
        return x + dx, y + dy

    rows = ['qwertyuiopü', 'asdfghjklöä', '↑zxcvbnmõ,.']
    for r, row in enumerate(rows):
        for c, label in enumerate(row):
            x0, x1 = 32 + c*16 + 1, 32 + (c+1)*16 - 1
            y0, y1 = 74 + r*29 + 1, 74 + (r+1)*29 - 1
            d.polygon([warp(*p) for p in ((x0,y0),(x1,y0),(x1,y1),(x0,y1))], outline=1, fill=0)
            text(d, *warp((x0+x1)/2, (y0+y1)/2), label, anchor='mm')
    offsets = [(-7, 6), (8, 5), (5, -7), (-7, -6), (-1, 9), (3, 0)]
    for i, (ox, oy) in enumerate(offsets):
        if 2 + i*2 <= f < 26:
            cx, cy = thumbs[i % 2]
            point(d, cx+ox, cy+oy, 2)
    box(d, 72, 175, 96, 16, radius=2)
    if f >= 27:
        text(d, 120, 183, 'tere, hello', anchor='mm')


def cinch(d, f):
    # The clip gets squeezed until it slips under the line.
    t = step(f, 5, 27)
    width = round(150 - 96 * t)
    left, top = 120 - width // 2, 74
    d.rectangle((left, top, left + width - 1, top + 59), fill=1)
    holes = max(3, width // 13)
    for i in range(holes):
        hx = left + round((i + .5) * width / holes)
        for hy in (top + 7, top + 52):
            d.rectangle((hx - 2, hy - 2, hx + 2, hy + 2), fill=0)
    d.rectangle((left + 5, top + 14, left + width - 6, top + 45), fill=0)
    d.polygon([(114, top+22), (114, top+38), (128, top+30)], fill=1)
    size = round(148 - 128.4 * t, 1)
    text(d, 120, 156, f'{size:.0f} MB' if t < 1 else '19.6 MB', anchor='mm')
    if f >= 28:
        box(d, 78, 170, 84, 20, 1)
        text(d, 120, 180, 'Share', 0, anchor='mm')
    else:
        text(d, 120, 180, 'pass 1 / 2' if f < 16 else 'pass 2 / 2', font=SMALL, anchor='mm')


MINES = {(0, 0), (1, 3), (3, 0), (6, 1), (8, 0), (9, 3), (9, 6), (8, 8), (5, 8), (2, 8), (0, 6), (7, 4), (1, 8)}


def bloodsweeper(d, f):
    def near(c, r):
        return [(c+i, r+j) for i in (-1, 0, 1) for j in (-1, 0, 1) if (i or j) and 0 <= c+i < 10 and 0 <= r+j < 9]

    count = {(c, r): sum(n in MINES for n in near(c, r)) for c in range(10) for r in range(9)}
    start = (4, 4)
    order, queue = {start: 0}, [start]
    for cell in queue:
        if not count[cell]:
            for n in near(*cell):
                if n not in order:
                    order[n] = order[cell] + 1
                    queue.append(n)
    opened = {c for c, n in order.items() if f >= 7 and n <= (f-7)*.7}
    path = [(1, 6), (2, 6), (2, 5), (3, 5), (3, 4), (4, 4)]
    cursor = path[min(f, 5)]
    if f >= 17:
        cursor = [(5, 4), (6, 4), (7, 4)][min(2, f-17)]
    x0, y0, pitch = 45, 46, 15
    for c in range(10):
        for r in range(9):
            x, y = x0+c*pitch, y0+r*pitch
            is_open = (c, r) in opened
            fresh = is_open and order[c, r] > (f-7)*.7 - 1 and f < 17
            if not is_open:
                d.rectangle((x, y, x+13, y+13), fill=1)
            elif fresh:
                for k in range(0, 14, 2):
                    d.line((x, y+k, x+13, y+k), fill=1)
            elif count[c, r]:
                text(d, x+7, y+7, str(count[c, r]), anchor='mm')
            if (c, r) == (7, 4) and f >= 21:
                d.line((x+4, y+3, x+4, y+11), fill=0)
                d.polygon([(x+5, y+3), (x+11, y+5), (x+5, y+8)], fill=0)
            if (c, r) == cursor:
                d.rectangle((x, y, x+13, y+13), outline=int(is_open), width=2)
                d.rectangle((x-1, y-1, x+14, y+14), outline=int(not is_open))
    if f >= 25:  # the pulse: costs a pint, lights the dead space
        ring = (f-25)*11 + 4
        for c in range(10):
            for r in range(9):
                gap = math.hypot(c-7, r-4)*pitch
                x, y = x0+c*pitch, y0+r*pitch
                if (c, r) not in opened and (c, r) != (7, 4) and abs(gap-ring) < 11:
                    for k in range(0, 14, 2):
                        d.line((x, y+k, x+13, y+k), fill=0)
    box(d, 45, 190, 44, 14, 1, radius=0)
    text(d, 67, 197, 'NORMAL', 0, SMALL, 'mm')
    for i in range(2 if f >= 25 else 3):
        point(d, 101+i*10, 199, 3); d.polygon([(98+i*10, 198), (104+i*10, 198), (101+i*10, 191)], fill=1)
    text(d, 194, 197, str(len(opened)*10), anchor='rm')


def anneal(d, f):
    def curve(t):
        return 47 + t*146, 88 + 50*(1 - 1/(1+9*t))/.9

    t = step(f, 3, 30)
    loss = 10.82 - 7.61*(1 - 1/(1+9*t))/.9
    text(d, 40, 40, 'loss', font=SMALL)
    text(d, 40, 50, f'{loss:.2f}', font=HUGE)
    box(d, 40, 82, 160, 62, radius=3)
    for k in range(0, 60, 2):
        d.line((*curve(k/60), *curve((k+1)/60)), fill=1)
    if t:
        noise = random.Random(12)
        trace = []
        for k in range(round(70*t)+1):
            x, y = curve(k/70)
            trace.append((x, y - noise.uniform(-1, 1)**3 * (3+7*(1-k/70)) * (k > 0)))
        if len(trace) > 1:
            d.line(trace, fill=1, width=2)
        point(d, *curve(t), 3)
    d.rectangle((72, 150, 74, 182), fill=1)
    box(d, 75, 151, 92, 29, 1, radius=3)
    d.rectangle((114, 159, 127, 172), fill=0)
    for cx in (95, 146):
        point(d, cx, 165, 12, 0)
        for k in range(5):
            a = f*(33 if 0 < t < 1 else 0) + k*72
            d.pieslice((cx-10, 155, cx+10, 175), a, a+36, fill=1)
        point(d, cx, 165, 2, 0)
    down = f in (1, 2, 3)
    box(d, 40, 190+down, 160, 18, int(not down), radius=5)
    text(d, 120, 199+down, 'Train it' if t < 1 else 'Publish it', int(down), anchor='mm')


def absinf(d, f):
    # 54 compute units, a very full 12 GB, and words falling out of the bottom.
    box(d, 58, 42, 124, 82, radius=3)
    for k in range(9):
        for y0, y1 in ((38, 41), (124, 127)):
            d.line((68+k*13, y0, 68+k*13, y1), fill=1, width=2)
    for c in range(9):
        for r in range(6):
            x, y = 63+c*13, 48+r*12
            busy = f >= 3 and (c*3 + r*5 + f*2) % 7 < 5
            box(d, x, y, 10, 9, int(busy), radius=1)
    text(d, 40, 138, '12 GB', font=SMALL, anchor='lm')
    box(d, 72, 133, 128, 10, radius=1)
    d.rectangle((74, 135, 74 + round(121*step(f, 0, 6)), 140), fill=1)
    rng = random.Random(4)
    x, y, shown = 40, 154, max(0, (f-5)*2)
    for i in range(54):
        w = rng.choice((6, 9, 12, 16, 20))
        if x + w > 200:
            x, y = 40, y + 11
        if i < shown and y < 206:
            d.rectangle((x, y, x+w-1, y+6), fill=1 if i < shown-2 else 0, outline=1)
        x += w + 4


def doohickey(d, f):
    # One hand drags a button in, an agent links it to the next page, then Play.
    def cursor(x, y, name):
        d.polygon([(x, y), (x, y+12), (x+3, y+9), (x+8, y+8)], fill=1, outline=0)
        w = 8 + round(d.textlength(name, font=SMALL))
        box(d, x+8, y+10, w, 12, 1, radius=3, outline=0)
        text(d, x+8+w//2, y+16, name, 0, SMALL, 'mm')

    for x in (46, 132):
        box(d, x, 50, 62, 118, radius=6)
    d.rectangle((52, 58, 101, 78), fill=1)
    d.polygon([(66, 71), (88, 71), (84, 76), (70, 76)], fill=0); d.polygon([(76, 61), (76, 69), (84, 69)], fill=0)
    for k in range(3):
        d.line((53, 88+k*13, 78, 88+k*13), fill=1, width=2); d.line((90, 88+k*13, 100, 88+k*13), fill=1)
    text(d, 163, 63, 'Ticket', font=SMALL, anchor='mm')
    code = random.Random(9)
    for c in range(9):
        for r in range(9):
            corner = (c < 4 and r < 4) or (c > 4 and r < 4) or (c < 4 and r > 4)
            if not corner and code.random() < .55:
                d.rectangle((145+c*4, 78+r*4, 148+c*4, 81+r*4), fill=1)
    for x, y in ((145, 78), (167, 78), (145, 100)):
        d.rectangle((x, y, x+13, y+13), outline=1, width=2)
        d.rectangle((x+5, y+5, x+8, y+8), fill=1)
    for k in range(3):
        d.line((142, 128+k*9, 184-k*9, 128+k*9), fill=1)
    t = step(f, 0, 9)
    bx, by = round(76-24*t), round(186-44*t)
    pressed = f in (25, 26, 27)
    box(d, bx, by, 50, 16, int(not pressed), radius=4)
    text(d, bx+25, by+8, 'Buy', int(pressed), SMALL, 'mm')
    link = step(f, 10, 18)
    if link:
        for k in range(round(20*link)):
            u0, u1 = k/20, (k+.55)/20
            pts = [(102+30*u, 150-60*u*u*(3-2*u)) for u in (u0, u1)]
            d.line((*pts[0], *pts[1]), fill=1, width=2)
        if link == 1:
            d.polygon([(131, 90), (124, 86), (124, 94)], fill=1)
    if f >= 27:
        box(d, 129, 47, 68, 124, radius=8, fill=None)
        d.rounded_rectangle((128, 46, 197, 171), 9, outline=1, width=2)
    if f < 22:
        cursor(bx+30, by+9, 'mia')
    elif f < 28:
        cursor(82, 151, 'mia')
    if 7 <= f < 22:
        cursor(round(102+30*link), round(150-60*link), 'agent')
    if f >= 21:
        box(d, 98, 184, 44, 17, 1)
        d.polygon([(106, 188), (106, 196), (112, 192)], fill=0)
        text(d, 126, 193, 'Play', 0, SMALL, 'mm')


DEMOS = {
    'evil-linking': ('EVIL-LINKING', evil_linking), 'kvoard': ('KVOARD', kvoard),
    'cinch': ('CINCH', cinch), 'doohickey': ('DOOHICKEY', doohickey),
    'bloodsweeper': ('BLOODSWEEPER', bloodsweeper),
    'anneal': ('ANNEAL', anneal), 'absinf': ('ABSINF', absinf),
    'radiux': ('RADIUX', radiux), 'inky-sudoku': ('INKY SUDOKU', sudoku),
    'inky-blocks': ('INKY BLOCKS', blocks), 'inky-mahjong': ('INKY MAHJONG', mahjong),
    'inky-music': ('INKY MUSIC', music), 'metropod': ('METROPOD', lambda d,f: music(d,f,True)),
    'quickcircle': ('QUICKCIRCLE', quickcircle), 'pypeg': ('PYPEG', pypeg),
}


def rgb(hex_value):
    return bytes.fromhex(hex_value)


for slug, (name, draw) in DEMOS.items():
    frames = []
    for frame in range(34):
        im = Image.new('P', (SIDE, SIDE))
        d = ImageDraw.Draw(im)
        text(d,120,20,name,anchor='mm')
        d.line((35,32,204,32),fill=1)
        draw(d,frame)
        frames.append(im)
    for theme, colors in PALETTES.items():
        palette = (rgb(colors[0]) + rgb(colors[1])).ljust(768,b'\0')
        for frame in frames:
            frame.putpalette(palette)
        frames[0].save(OUTPUT / f'{slug}-{theme}.gif', save_all=True, append_images=frames[1:], duration=90, loop=0, optimize=True, disposal=1)
