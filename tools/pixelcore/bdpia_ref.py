# 비디피아 boss sheet taken pixel for pixel from the user's own pixel-art turnaround (assets/ref/bdpia_ref.png: a
# black-and-white kid with spiky white hair, round glasses with big black pupils, the tongue out, a white T-shirt).
# The front view (34 x 42) is used 1:1, not resized. Four 48 px cells: idle, step, windup (eyes squeezed into ^ ^),
# attack (the mouth thrown wide open round the tongue). Shared steps: refpix.py.
#   python tools/pixelcore/bdpia_ref.py [reference.png] [out.png] [preview.png]
import copy
import sys
from refpix import front, lay, cell, save_sheet

REF = sys.argv[1] if len(sys.argv) > 1 else 'assets/ref/bdpia_ref.png'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/sprites/boss_bdpia.png'
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None

PAL = [(0, 0, 0), (160, 160, 160), (255, 255, 255)]    # ink, grey tone, paper white
CH = 'kgw'
K = dict(zip(CH, PAL), w=(250, 250, 248))              # the white a hair off pure white, so it reads on light floors

# windup: the big pupils gone, the eyes squeezed into ^ ^
SHUT = [(j, 11, "wwwwwwwwwww") for j in range(16, 21)] + \
       [(17, 12, "kkk"), (18, 11, "k...k"), (17, 18, "kkk"), (18, 17, "k...k")]
# attack: the mouth wide open round the tongue
SHOUT = [(25, 6, "kkkkkkkkkk"), (25, 22, "kkkk"), (26, 9, "kkkkkk"), (26, 22, "kk")]


def frames(g):
    windup = copy.deepcopy(g); lay(windup, SHUT)
    attack = copy.deepcopy(g); lay(attack, SHOUT)
    w = len(g[0])
    return [cell(f, K, w, 37, dy, dr, 17) for f, dy, dr in
            ((g, 0, 0), (g, -1, -1), (windup, 1, 0), (attack, -1, 0))]


if __name__ == '__main__':
    g = front(REF, PAL, CH)
    save_sheet(frames(g), OUT, PREVIEW)
    print('wrote', OUT, 'front', len(g[0]), 'x', len(g))
