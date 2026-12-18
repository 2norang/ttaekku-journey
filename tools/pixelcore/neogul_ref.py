# 너굴 boss sheet taken pixel for pixel from the user's own pixel-art turnaround (assets/ref/neogul_ref.png: a raccoon
# girl with a black bob, a dark eye mask, an orange sleeveless jumpsuit and a fat ringed tail). The front view (30 x 46)
# and the side view (32 x 46) are used 1:1, not resized. Eight 48 px cells: idle, step, windup (eyes shut), attack
# (mouth open), then four run cells from the side view with the near leg kicking. Shared steps: refpix.py.
#   python tools/pixelcore/neogul_ref.py [reference.png] [out.png] [preview.png]
import copy
import sys
from refpix import front, lay, cell, save_sheet

REF = sys.argv[1] if len(sys.argv) > 1 else 'assets/ref/neogul_ref.png'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/sprites/boss_neogul.png'
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None

# outline, hair, dark brown (mask, hands), grey brown, taupe fur, light fur, eye white, orange suit, suit shade
PAL = [(0, 0, 0), (38, 38, 38), (78, 64, 54), (115, 98, 92), (158, 134, 122), (205, 181, 160), (242, 242, 242),
       (244, 146, 74), (200, 100, 50)]
CH = 'kDbmsLwOo'
K = dict(zip(CH, PAL), r=(150, 46, 46))       # r: the open mouth (not in the reference, so not snapped to)

SHUT = [(16, 6, "bbkkkb"), (17, 6, "bbbbbb"), (16, 17, "bkkkbb"), (17, 17, "bbbbbb")]
SHOUT = [(20, 12, "kkkk"), (21, 12, "krrk"), (22, 12, "krrk"), (23, 12, "kkkk")]


def no_paper(g, below):
    """paper shut in between an arm and the body (it reads as eye white): emptied below the face."""
    for row in g[below:]:
        for i, ch in enumerate(row):
            if ch == 'w':
                row[i] = '.'
    return g


def frames(f, s):
    windup = copy.deepcopy(f); lay(windup, SHUT)
    attack = copy.deepcopy(f); lay(attack, SHOUT)
    W = max(len(f[0]), len(s[0]))
    fr = [cell(g, K, W, 39, dy, dr, 15) for g, dy, dr in ((f, 0, 0), (f, -1, -1), (windup, 1, 0), (attack, -1, 0))]
    fr += [cell(s, K, W, 38, dy, dr, 19) for dy, dr in ((-1, -2), (0, 0), (-1, -1), (0, 0))]
    return fr


if __name__ == '__main__':
    f = no_paper(front(REF, PAL, CH), 24)
    s = no_paper(front(REF, PAL, CH, 1), 24)
    save_sheet(frames(f, s), OUT, PREVIEW)
    print('wrote', OUT, 'front', len(f[0]), 'x', len(f), 'side', len(s[0]), 'x', len(s))
