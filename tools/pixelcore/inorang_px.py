# 이노랑 boss sheet, hand-placed pixel by pixel (replaces the shape-built tools/pixelcore/inorang.js look).
# Front view of a chubby pale-yellow hippo in a tan hoodie and black shorts, after the user's turnaround reference.
# Only the LEFT half of each 48 px cell is written (columns 0-23); it is mirrored about the cell's centre line, so
# the face is exactly left-right symmetric. Asymmetric bits (the attack arm) are laid on after the mirror.
# Output: assets/sprites/boss_inorang.png, 4 cells of 48 px: idle, step, windup, attack.
#   python tools/pixelcore/inorang_px.py [out.png]
import sys
from PIL import Image

PAL = {
    'O': 0x4a2a18,                                              # outline
    '1': 0xd6ae4c, '2': 0xf2d470, '3': 0xfae69a, '4': 0xfff4c8,  # skin: shade, base, light, shine
    'p': 0xee9a96, 'r': 0xf4a6a0,                               # ear inside, blush
    'k': 0x241612, 'w': 0xffffff, 'n': 0x6a3a1c, 'm': 0x8a2c24,  # eye, catch-light, brow/nostril/mouth, open mouth
    'h': 0xae8650, 'H': 0xd2ae70, 'j': 0xe2c688, 'J': 0xfaf0d8,  # hoodie (sand): shade, base, light, string
    'g': 0x8a6438, 'G': 0x6e4c2a,                               # hoodie folds, pocket
    's': 0x1c1820, 'S': 0x34303c,                               # shorts
}

BASE = [  # left half, columns 0-23, rows 0-47
    "........................",  # 0
    "........................",
    "..........OOOO..........",
    ".........O2332O.........",
    "........O22pp32O.OOOOOOO",
    "........O2pppp2OO3444444",  # 5
    "........O12pp2O333444444",
    ".........O1122O233334444",
    "..........OOOO2223333333",
    "............O22222333333",
    "...........O122222222333",  # 10
    "...........O122222222222",
    "...........O122222222222",
    "...........O122222222222",
    "...........O112222222222",
    "...........O112222222222",  # 15
    "..........O1112222222222",
    "..........O1122222222222",
    ".........O31122222222222",
    ".........O33222222222222",
    ".........O32222222222222",  # 20
    ".........O22222222222222",
    ".........O22222222222222",
    ".........O12222222222222",
    ".........O12222222222222",
    ".........O11222222222222",  # 25
    "..........O1122222222222",
    "..........O1112222222222",
    "........OOOO111122222222",
    ".......OjJJjOO1111111111",
    "......OjJJJjjjOOOOOOOOOO",  # 30
    "......OhjJjjjjjjjjjjjjgg",
    ".......OhjjjjjjjjjjjjjjG",
    ".......OhhhhhhhhhhhhJhhg",
    ".......OhHHHHHHHHHHHJHHH",
    ".......OhHHHHHHHHHHHjHHH",  # 35
    ".......OhHHHgggggggggggg",
    ".......OhHHgHHHHHHHHHHHH",
    ".......OhHgHHHHHHHHHHHHH",
    ".......OggHgHgHgHgHgHgHg",
    ".......OOOOOOOOOOOOOOOOO",  # 40
    "........OsSSSSSSSSSSSSSS",
    "........OsSSSSSSSSSSSSsO",
    ".........OOOOOOOOOOOOO..",
    "..........O3322222221O..",
    ".........O332222222221O.",  # 45
    ".........O222122122111O.",
    "..........OOOOOOOOOOOO..",
]
LEG = "...........O2222222O...."  # the bit of leg that shows when the body bobs up

# overlays: (row, col, text) in left-half columns; '.' leaves the pixel alone
ARM_DOWN = [(30, 5, "OOO"), (31, 4, "OjjO"), (32, 3, "OjHHO"), (33, 3, "OjHhO"), (34, 3, "OjHhO"),
            (35, 3, "OjHhO"), (36, 3, "OjHhO"), (37, 3, "OHHhO"), (38, 3, "OgggO"), (39, 3, "O233O"),
            (40, 3, "O222O"), (41, 3, "O1n1O"), (42, 4, "OOO")]
ARM_UP = [(22, 3, "OOOO"), (23, 2, "O2333O"), (24, 2, "O2222O"), (25, 2, "O1n1nO"), (26, 2, "OOggOO"), (27, 3, "OjHhO"),
          (28, 3, "OjHhO"), (29, 3, "OjHhO"), (30, 4, "OjHO"), (31, 4, "OjHO"), (32, 5, "OO")]
NOSE = [(16, 20, "3333"), (17, 18, "3n3444"), (18, 18, "nn3333"), (19, 19, "33333")]
SMILE = [(23, 15, "n"), (24, 16, "nn"), (25, 18, "nnnnnn")]
CHEEK = [(14, 12, "rrr"), (15, 12, "rrr")]
FACE = [(9, 16, "nn"), (11, 16, "wk"), (12, 16, "kk"), (13, 16, "kk")] + CHEEK + NOSE + SMILE
FACE_SHUT = [(9, 15, "nn"), (11, 16, "kk"), (12, 15, "k..k")] + CHEEK + NOSE + [(24, 17, "n"), (25, 18, "nnnnnn")]
FACE_SHOUT = [(9, 16, "n"), (10, 17, "n"), (11, 16, "wk"), (12, 16, "kk"), (13, 16, "kk")] + CHEEK + NOSE + [
    (22, 17, "nnnnnnn"), (23, 16, "nwwwwwww"), (24, 16, "nmmmmmmm"), (25, 16, "nmmmmmmm"), (26, 17, "nnnnnnn")]
# the attack arm points out to the right; full-cell columns, laid on after the mirror
ARM_POINT = [(32, 37, "OOOOOOOOO"), (33, 37, "jjjjjhO33O"), (34, 37, "HHHHHhO22O"), (35, 37, "hhhhhhO11O"),
             (36, 37, "OOOOOOOOOO")]


def lay(grid, over, mirror, only_right=False):
    for r, c, t in over:
        for i, ch in enumerate(t):
            if ch == '.':
                continue
            x = 47 - (c + i) if only_right else c + i
            grid[r][x] = ch
            if mirror:
                grid[r][47 - x] = ch


def frame(face, arms, shift=0, lift_right=0, point=False):
    assert all(len(row) == 24 for row in BASE) and len(BASE) == 48
    g = [list(row) + list(row)[::-1] for row in BASE]
    lay(g, face, True)
    lay(g, arms, not point)
    if point:
        lay(g, ARM_POINT, False)
    blank = ['.'] * 48
    if shift < 0:  # bob up: everything over the feet rises, a strip of leg shows under the shorts
        g[0:44] = [r[:] for r in g[-shift:44]] + [list(LEG) + list(LEG)[::-1] for _ in range(-shift)]
    elif shift > 0:  # squash: the body over the shorts sinks into them
        g[0:41] = [blank[:] for _ in range(shift)] + [r[:] for r in g[0:41 - shift]]
    if lift_right:
        for r in range(44 - lift_right, 48):
            src = r + lift_right
            for col in range(24, 48):
                g[r][col] = g[src][col] if src < 48 else '.'
    return g


def to_img(g):
    im = Image.new('RGBA', (48, 48), (0, 0, 0, 0))
    for y, row in enumerate(g):
        for x, ch in enumerate(row):
            if ch != '.':
                v = PAL[ch]
                im.putpixel((x, y), (v >> 16, v >> 8 & 255, v & 255, 255))
    return im


FRAMES = [
    frame(FACE, ARM_DOWN),                                  # idle
    frame(FACE, ARM_DOWN, shift=-1, lift_right=1),           # step: bob up, right foot off the ground
    frame(FACE_SHUT, ARM_UP, shift=1),                       # windup: squashed, fists by the cheeks, eyes shut
    frame(FACE_SHOUT, ARM_DOWN, point=True),                 # attack: points right, shouting
]

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'assets/sprites/boss_inorang.png'
    sheet = Image.new('RGBA', (192, 48), (0, 0, 0, 0))
    for i, g in enumerate(FRAMES):
        sheet.paste(to_img(g), (i * 48, 0))
    sheet.save(out)
    print('wrote', out)
