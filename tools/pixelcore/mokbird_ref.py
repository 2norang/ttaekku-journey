# 목버드 boss sheet taken pixel for pixel from the user's own pixel-art turnaround (assets/ref/mokbird_ref.png: a round
# brown bird in a pink cap with purple hair, lilac face and wings). The front view (34 x 42) is used 1:1, not resized.
# Eight 48 px cells: 0 idle, 1 step, 2 windup (wings out level, eyes shut), 3 attack (wings up, beak open), then the
# wing flap she flies with in the game: 4 up, 5 level, 6 down (as drawn), 7 level. The wings are lifted off the drawing
# and drawn again per pose; a raised wing goes behind her hair. Shared steps: refpix.py.
#   python tools/pixelcore/mokbird_ref.py [reference.png] [out.png] [preview.png]
import copy
import sys
from refpix import front, lay, cell, save_sheet

REF = sys.argv[1] if len(sys.argv) > 1 else 'assets/ref/mokbird_ref.png'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/sprites/boss_mokbird.png'
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None

# the reference's own colours: outline, body shade, body, lilac (face, wings), lilac shade, face top, cap, cap shade,
# hair, hair shade, beak, beak shade, blush
PAL = [(0, 0, 0), (86, 62, 70), (110, 96, 88), (220, 194, 210), (168, 144, 176), (132, 120, 164), (250, 170, 216),
       (216, 130, 170), (156, 72, 162), (102, 48, 132), (252, 228, 140), (220, 170, 90), (240, 146, 160)]
CH = 'kbBWVvPpUuYyr'
K = dict(zip(CH, PAL))
PAD = 6                      # empty columns added each side: a raised or level wing reaches past the drawing
WIDTH, LEGS, SPLIT = 34 + 2 * PAD, 38, 17 + PAD

# the wings as drawn taken off, leaving the body's side (rows 25-34, left half; mirrored for the right)
NO_WING = [(25, 0, "       kBB"), (26, 0, "       kBB"), (27, 0, "         "), (28, 0, "         ")] + \
    [(j, 0, "        ") for j in range(29, 35)]
# a wing held out level from the shoulder (left; columns before PAD is added, so they may be negative)
LEVEL = [(24, -3, "kkkkkkkkkk"), (25, -4, "kWWWWWWWWWWk"), (26, -5, "kWWWWWWWWWWWWk"), (27, -5, "kVWWWWWWWWWWWW"),
         (28, -4, "kVVVVWWWWWWW"), (29, -3, "kVkVkVVVVk"), (30, -2, "k.k.kkkk")]
# a wing raised up and out; drawn behind (only where nothing is), so her hair covers its root
UP = [(14, -5, "kkk"), (15, -6, "kWWk"), (16, -6, "kWWWk"), (17, -6, "kVWWWk"), (18, -5, "kVWWWk"),
      (19, -5, "kVWWWWk"), (20, -4, "kVWWWWk"), (21, -4, "kVWWWWWk"), (22, -3, "kVWWWWWk"), (23, -2, "kVWWWWWWk"),
      (24, -1, "kVWWWWWWWW"), (25, 0, "kVVWWWWWW"), (26, 1, "kkkkkWWW"), (27, 6, "kkk")]
SHUT = [(j, c, "W") for j in (14, 15, 17) for c in (11, 12, 21, 22)] + [(16, 11, "kk"), (16, 21, "kk")]
BEAK_OPEN = [(19, 16, "rr"), (20, 15, "kYYk"), (21, 16, "kk")]


def shifted(over, mirror):
    """overlays moved onto the padded grid; with mirror, their mirror image on the right side as well."""
    out = []
    for j, i, t in over:
        out.append((j, i + PAD, t))
        if mirror:
            out.append((j, WIDTH - 1 - (i + PAD) - (len(t) - 1), t[::-1]))
    return out


def lay_behind(g, over):
    for j, i, t in over:
        for k, ch in enumerate(t):
            if ch != '.' and g[j][i + k] == '.':
                g[j][i + k] = ch


def frames(g):
    g = [['.'] * PAD + row + ['.'] * PAD for row in g]
    bare = copy.deepcopy(g); lay(bare, shifted(NO_WING, True))
    level = copy.deepcopy(bare); lay(level, shifted(LEVEL, True))
    up = copy.deepcopy(bare); lay_behind(up, shifted(UP, True))
    windup = copy.deepcopy(level); lay(windup, shifted(SHUT, False))
    attack = copy.deepcopy(up); lay(attack, shifted(BEAK_OPEN, False))
    poses = ((g, 0, 0), (g, -1, -1), (windup, 1, 0), (attack, -1, 0),
             (up, -1, 0), (level, 0, 0), (g, 1, 0), (level, 0, 0))
    return [cell(f, K, WIDTH, LEGS, dy, dr, SPLIT) for f, dy, dr in poses]


if __name__ == '__main__':
    g = front(REF, PAL, CH)
    save_sheet(frames(g), OUT, PREVIEW)
    print('wrote', OUT, 'front', len(g[0]), 'x', len(g))
