# 이노랑 boss sheet from the user's own front-view reference (assets/ref/inorang_ref.png, the hippo turnaround).
# The front view is cut off its grid background, reduced to the boss size (46 px tall) by area averaging, its thin
# dark lines kept as lines, every colour snapped to a hand-set palette, mirrored left-to-right, and its face redrawn
# by hand. The four game cells (idle, step, windup, attack) are made from that one drawing.
#   python tools/pixelcore/inorang_ref.py [reference.png] [out.png] [preview.png]
import sys
from collections import deque
import numpy as np
from PIL import Image

REF = sys.argv[1] if len(sys.argv) > 1 else 'assets/ref/inorang_ref.png'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/sprites/boss_inorang.png'
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None
FRONT = (40, 0, 410, 480)   # the front view's box on the turnaround
TH = 47                     # sprite height in the 48 px cell (feet on the bottom row)
CHIN = 195                  # source row (of the cut front view) of the chin: head above, body below
HEAD_TH = 22                # the head drawn larger than the reference; the body (25 rows) keeps the reference's own scale

HEX = lambda h: (h >> 16, h >> 8 & 255, h & 255)
O = HEX(0x5e3c22)                                                             # outline
SKIN = [HEX(0xe0b65e), HEX(0xf6d77e), HEX(0xfde592), HEX(0xfff3c0)]          # shade, base, light, shine
HOOD = [HEX(0xa8784a), HEX(0xd0a066), HEX(0xe8c07e), HEX(0xf6d698)]          # line, shade, base, light
PANTS = [HEX(0x262422), HEX(0x3c3a38)]
PINK = HEX(0xf4ae92)
EYE, SHINE, LINE_SKIN, BROW = HEX(0x2a1c16), HEX(0xffffff), HEX(0xc4943e), HEX(0x6a4026)
HEAD_ROWS = 20               # rows above this are all head: no hoodie colours there (the collar shows below)
FEET_ROW = 43                # rows from here down are legs and feet
FILL = SKIN + HOOD[1:] + PANTS + [PINK]


def cut_front(path):
    a = Image.open(path).convert('RGB').crop(FRONT)
    w, h = a.size
    px = np.asarray(a).astype(int)
    bg = (px[..., 2] >= px[..., 0] - 12) & (px[..., 0] > 140)   # the pale blue grid and its lines
    seen = np.zeros((h, w), bool)
    q = deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)])
    while q:
        x, y = q.popleft()
        if seen[y, x] or not bg[y, x]:
            continue
        seen[y, x] = True
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny, nx]:
                q.append((nx, ny))
    ys, xs = np.nonzero(~seen)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return px[y0:y1, x0:x1], ~seen[y0:y1, x0:x1]


def reduce(px, solid, TH):
    h, w = solid.shape
    tw = round(w * TH / h)
    tw += tw % 2                                    # even width, so the mirror line falls between two columns
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    line = solid & (px.max(-1) < 175) & (r - b >= 30)    # dark brown strokes: outline and inner contours
    dark = solid & (px.max(-1) < 120) & (r - b < 30)     # the black shorts
    col = np.zeros((TH, tw, 3)); cov = np.zeros((TH, tw)); lf = np.zeros((TH, tw)); df = np.zeros((TH, tw))
    for j in range(TH):
        ya, yb = int(j * h / TH), int(np.ceil((j + 1) * h / TH))
        for i in range(tw):
            xa, xb = int(i * w / tw), int(np.ceil((i + 1) * w / tw))
            s = solid[ya:yb, xa:xb]; n = s.size
            cov[j, i] = s.mean()
            if not s.any():
                continue
            ln = line[ya:yb, xa:xb]; dk = dark[ya:yb, xa:xb]
            lf[j, i] = ln.sum() / max(s.sum(), 1); df[j, i] = dk.sum() / max(s.sum(), 1)
            keep = s & ~ln
            if not keep.any():
                keep = s
            col[j, i] = px[ya:yb, xa:xb][keep].mean(0)
    return col, cov, lf, df


def nearest(c, choices):
    d = [sum((c[k] - p[k]) ** 2 for k in range(3)) for p in choices]
    return choices[int(np.argmin(d))]


def build():
    px, solid = cut_front(REF)
    # the head and the body are reduced apart, each to its own share of the rows, and stacked centred
    parts = [reduce(px[:CHIN], solid[:CHIN], HEAD_TH), reduce(px[CHIN:], solid[CHIN:], TH - HEAD_TH)]
    tw = max(p[1].shape[1] for p in parts)
    def pad(a, w):
        l = (tw - w) // 2
        return np.pad(a, [(0, 0), (l, tw - w - l)] + [(0, 0)] * (a.ndim - 2))
    col, cov, lf, df = (np.concatenate([pad(p[k], p[1].shape[1]) for p in parts]) for k in range(4))
    th = cov.shape[0]
    g = [[None] * tw for _ in range(th)]
    for j in range(th):
        for i in range(tw):
            if cov[j, i] < 0.5:
                continue
            if df[j, i] > 0.45 and j < FEET_ROW:
                g[j][i] = nearest(col[j, i], PANTS)
            elif j < HEAD_ROWS or j >= FEET_ROW:
                g[j][i] = nearest(col[j, i], SKIN + [PINK] if j < HEAD_ROWS else SKIN)
            else:
                g[j][i] = nearest(col[j, i], FILL)
    # inner contours: a line pixel takes the dark step of what it sits on
    for j in range(th):
        for i in range(tw):
            if g[j][i] is None or lf[j, i] < 0.34:
                continue
            c = g[j][i]
            if j < HEAD_ROWS:   # the face's own lines are redrawn by hand below
                continue
            g[j][i] = HOOD[0] if c in HOOD else PANTS[0] if c in PANTS else LINE_SKIN
    face(g)
    cheeks(g)
    del g[NECK_ROW]                      # a thinner neck: one row less of hood shadow under the chin
    # the lower head drawn whole and two rows longer; two hoodie rows out so the figure keeps its height
    lower = [[None if ch == '.' else K[ch] for ch in row] + [None] * (tw - len(row)) for row in LOWER_HEAD]
    g = g[:11] + lower + g[22:HOOD_DROP[0]] + g[HOOD_DROP[1]:]
    th = len(g)
    # mirror the left half onto the right
    for j in range(th):
        for i in range(tw // 2):
            g[j][tw - 1 - i] = g[j][i]
    for j in range(th):                  # drop lone specks the reduction left outside the body
        for i in range(tw):
            if g[j][i] is not None and all(not (0 <= j + dj < th and 0 <= i + di < tw) or g[j + dj][i + di] is None
                                           for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                g[j][i] = None
    # the silhouette's edge is the outline
    edge = [[False] * tw for _ in range(th)]
    for j in range(th):
        for i in range(tw):
            if g[j][i] is None:
                continue
            for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                jj, ii = j + dj, i + di
                if not (0 <= jj < th and 0 <= ii < tw) or g[jj][ii] is None:
                    edge[j][i] = True
    for j in range(th):
        for i in range(tw):
            if edge[j][i]:
                g[j][i] = O
    return g


# the face, left half only (columns 0-18 of the 38 wide drawing); the mirror makes the right half
K = {'O': O, 'k': EYE, 'w': SHINE, 'n': BROW, 'p': PINK, '1': SKIN[0], '2': SKIN[1], '3': SKIN[2], '4': SKIN[3], 'l': LINE_SKIN}
K2 = dict(K, h=HOOD[0], H=HOOD[1], j=HOOD[2], J=HOOD[3], m=HEX(0x7a2a26))
# a hippo, not a pig: the muzzle is one wide light oval across the lower face, cheek to cheek, its top edge a shade arc
# under the eyes, nostrils on its top, a wide mouth across it
FACE = [(7, 11, "nn"),                                           # small brows
        (9, 11, "kk"), (10, 11, "kk")]                           # 2x2 dot eyes, set wide
# the lower head, hand-drawn whole (rows 11-22, left half, mirrored): a hippo's muzzle, its top edge (the bridge of the
# nose) under the eyes, wide nostrils high on it, the cheeks puffed out with the blush on their tips, a wide smile
# whose middle lifts like a lip (a flat w), the chin a row lower than the reference's
LOWER_HEAD = [
    ".......O2332233322",   # 11
    "......O23332111111",   # 12 the nose bridge
    ".....O233211134444",   # 13
    "....Opp321134nn444",   # 14 nostrils; blush on the cheek's tip
    "....Opp32144444444",   # 15
    ".....O134444444444",   # 16
    ".....O134444444444",   # 17
    ".....O13n444444444",   # 18 the smile's corner
    "......O13n4444444n",   # 19 the lip's middle lifted
    ".......O13nnnnnnn4",   # 20
    "........OO22222222",   # 21
    "..........OOOOOOOO",   # 22 the chin
]
HOOD_DROP = (30, 31)    # one plain hoodie row (of the reduced drawing) cut out: the upper body a row shorter
SHUT = [(6, 11, "nn"), (7, 11, "33"), (9, 11, "kk"), (10, 10, "k33k")]  # eyes squeezed shut (^ ^), brows up
SHOUT = [(7, 11, "n3"), (8, 12, "n")]   # angry brows; the open mouth is JAW_OPEN


def face(g):
    for j in range(6, HEAD_ROWS + 1):   # wipe the reduced face to plain skin, keeping its light and shade
        for i in range(9, 19):
            if g[j][i] in (LINE_SKIN, PINK, SKIN[0]) or g[j][i] in HOOD:
                g[j][i] = SKIN[1]
        for i in range(0, 9):           # the reduced blush too: it is redrawn just under the eyes
            if g[j][i] == PINK:
                g[j][i] = SKIN[1]
    lay(g, FACE)
    for j in range(HEAD_ROWS + 2, 28):   # the collar: no skin-coloured specks on the hood
        for i in range(len(g[j])):
            c = g[j][i]
            if c == LINE_SKIN:
                g[j][i] = HOOD[0]
            elif c in SKIN:
                g[j][i] = HOOD[SKIN.index(c) if SKIN.index(c) > 0 else 1]
            elif c == HOOD[0] and j >= HEAD_ROWS + 3:  # soften the shadow under the chin past its first row
                g[j][i] = HOOD[1]
    lay(g, [(45, 13, "l.l")])            # toe creases


# round cheeks: the head's left edge (outline included) by row, low on the head; the chin curves in at the bottom
CHEEK = {12: 7, 13: 6, 14: 5, 15: 5, 16: 5, 17: 5, 18: 5, 19: 6, 20: 7, 21: 9}
NECK_ROW = 23                     # keeps the one shadow row right under the chin


def cheeks(g):
    for j, x0 in CHEEK.items():
        for i in range(0, len(g[0]) // 2):
            if i < x0:
                g[j][i] = None
            elif g[j][i] is None or g[j][i] in HOOD or g[j][i] == LINE_SKIN or (g[j][i] == O and j < 21):
                g[j][i] = SKIN[1] if i > x0 else SKIN[0]


def lay(g, over, dx=0):
    w = len(g[0])
    for j, i, t in over:
        for k, ch in enumerate(t):
            if ch != '.':
                g[j][dx + i + k] = K[ch]
                g[j][w - 1 - (dx + i + k)] = K[ch]


def to_img(g, cell=48, dx=0, dy=0):
    im = Image.new('RGBA', (cell, cell), (0, 0, 0, 0))
    th, tw = len(g), len(g[0])
    ox = (cell - tw) // 2 + dx; oy = cell - th + dy
    for j in range(th):
        for i in range(tw):
            if g[j][i] is not None and 0 <= ox + i < cell and 0 <= oy + j < cell:
                im.putpixel((ox + i, oy + j), g[j][i] + (255,))
    return im


BODY_END = 42   # rows 0-41 are the body (head to shorts), 42 on the legs and feet (after the neck row is gone)


# arms in the 48 px cell (the drawing padded to the cell's width). The hanging arm is the sleeve outside the hoodie's
# own fold line; raising it leaves the torso's side at column 13 (mirrored: 34).
ARM_COLS = 13            # cells left of this, rows ARM_ROWS, are the hanging left arm
ARM_ROWS = range(25, 36)
TORSO = {25: "O", 26: "Oj", 27: "Oh", 28: "Oh", 29: "Oh", 30: "Oh", 31: "Oh", 32: "Oh", 33: "Oh", 34: "OH",
         35: "OO"}           # the bare torso side, laid from column 12 (outline) inward
# windup: both fists up beside the head. The sleeve keeps about the hanging arm's thickness and bends in, both edges
# together, into the shoulder: the inner edge meets the collar (the shoulder lifted a little), the outer one the armpit
# on the torso's side (left half, mirrored)
FISTS_UP = [(8, 4, "OOOO"), (9, 3, "O2333O"), (10, 3, "O2222O"), (11, 3, "O1l1lO"), (12, 3, "OJJJJO")] + \
    [(j, 3, "OJjjHO") for j in range(13, 20)] + \
    [(20, 4, "OJjjHO"), (21, 5, "OJjjHO"), (22, 6, "OJjjHhO"), (23, 7, "OJjjjHhh"), (24, 8, "OJjjjHh"),
     (25, 9, "OJjjjh"), (26, 10, "OJjjh"), (27, 11, "OJjh")]
# attack: the right arm points straight out to the right (full-cell columns, not mirrored)
POINT = [(25, 34, "OOOOOOOO"), (26, 34, "jjjjjjjJOOOO"), (27, 34, "jjjjjjjJ333O"), (28, 34, "HHHHHHHJ22222O"),
         (29, 34, "hhhhhhhJ2l2OO"), (30, 34, "OOOOOOOO111O"), (31, 42, "OOOO")]


# attack: the hippo's gape. The upper jaw (the head down to the muzzle, OPEN_SPLIT rows) lifts OPEN_LIFT rows, the
# lower jaw drops below the chin over the collar; tusks top and bottom, the upper lip's middle lifted a little.
# Rows of the lifted grid (OPEN_LIFT rows taller), left half of the 48 px cell, mirrored.
OPEN_SPLIT = 18
OPEN_LIFT = 2
JAW_OPEN = [(17, 22, "OO"),
            (18, 11, "O13OOOOOOOOmm"), (19, 11, "O13Owmmmmmmmm"), (20, 11, "O13Owmmmmmmmm"), (21, 11, "O13Ommmmmmmmm"),
            (22, 12, "O3Ommmmmmmmm"), (23, 12, "O3Omwppppppp"), (24, 13, "O3Owppppppp"), (25, 14, "O3OOOOOOOO"),
            (26, 15, "O33333333"), (27, 16, "O1111111"), (28, 17, "OOOOOOO")]
EYE_SHINE = []   # catch-lights on the eyes (cell row, column; not mirrored): none, the eyes are plain 2x2 dots


def pad48(g):
    l = (48 - len(g[0])) // 2
    return [[None] * l + r + [None] * (48 - len(r) - l) for r in g]


def lay48(g, over, mirror=True):
    for j, i, t in over:
        for k, ch in enumerate(t):
            if ch != '.':
                g[j][i + k] = K2[ch]
                if mirror:
                    g[j][47 - (i + k)] = K2[ch]


def drop_arm(g, side):
    """take the hanging arm off one side (0 left, 1 right), leaving the torso's bare side."""
    for j in ARM_ROWS:
        for i in range(ARM_COLS - 1):
            g[j][i if side == 0 else 47 - i] = None
        for k, ch in enumerate(TORSO[j]):
            i = ARM_COLS - 1 + k
            g[j][i if side == 0 else 47 - i] = K2[ch]


def frames(g):
    """idle; step (body up 1, right foot up 1); windup (sinks 1, fists up, eyes shut); attack (up 1, points, shouting)."""
    import copy
    g = pad48(g)
    for j, i in EYE_SHINE:
        g[j][i] = SHINE
    tw = 48; half = 24; oy = 48 - len(g)

    def place(body, dy_body, dy_right):
        im = Image.new('RGBA', (48, 48), (0, 0, 0, 0))
        oy = 48 - len(body)
        be = BODY_END + len(body) - len(g)
        def put(j, i, dy):
            y = oy + j + dy
            if body[j][i] is not None and 0 <= y < 48:
                im.putpixel((i, y), body[j][i] + (255,))
        for j in range(be, len(body)):                 # legs and feet
            for i in range(tw):
                dy = dy_right if i >= half else 0
                put(j, i, dy)
                if j == be:                            # stretch the top leg row up to a raised body
                    for k in range(1, dy - dy_body + 1):
                        put(j, i, dy - k)
        for j in range(be):
            for i in range(tw):
                put(j, i, dy_body)
        return im

    shut = copy.deepcopy(g); lay(shut, SHUT, 6)
    drop_arm(shut, 0); drop_arm(shut, 1); lay48(shut, FISTS_UP)
    shout = copy.deepcopy(g); lay(shout, SHOUT, 6)
    drop_arm(shout, 1); lay48(shout, POINT, mirror=False)
    # the upper jaw lifted: OPEN_LIFT rows more under it, so the head rises and the body stays put
    shout = shout[:OPEN_SPLIT] + [shout[OPEN_SPLIT - 1][:] for _ in range(OPEN_LIFT)] + shout[OPEN_SPLIT:]
    lay48(shout, JAW_OPEN)
    return [place(g, 0, 0), place(g, -1, -1), place(shut, 1, 0), place(shout, 0, 0)]


if __name__ == '__main__':
    g = build()
    sheet = Image.new('RGBA', (192, 48), (0, 0, 0, 0))
    for k, im in enumerate(frames(g)):
        sheet.paste(im, (k * 48, 0))
    sheet.save(OUT)
    if PREVIEW:
        c = Image.new('RGBA', sheet.size, (200, 215, 225, 255)); c.alpha_composite(sheet)
        c.resize((sheet.width * 8, sheet.height * 8), Image.NEAREST).save(PREVIEW)
    print('wrote', OUT, 'size', len(g[0]), 'x', len(g))
