# 주황문어 boss sheet taken pixel for pixel from the user's own pixel-art turnaround (assets/ref/jumun_ref.png: a round
# orange octopus with a green tomato stem on top, pursed lips spitting a black ink jet). The front view (35 x 36) is
# used 1:1, not resized. The reference's mouth is half lost in the ink, so the lips and the jet are drawn again on the
# reference's own grid. Four 48 px cells: idle (lips pursed, no ink), step, windup (eyes squeezed shut), attack (the
# ink jet). Shared steps: refpix.py.
#   python tools/pixelcore/jumun_ref.py [reference.png] [out.png] [preview.png]
import copy
import sys
from refpix import front, lay, cell, save_sheet

REF = sys.argv[1] if len(sys.argv) > 1 else 'assets/ref/jumun_ref.png'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/sprites/boss_jumun.png'
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None

# outline red brown, ink, ink grey, orange shade, orange, light, shine, stem green, stem light, blush
PAL = [(160, 60, 52), (28, 26, 28), (60, 60, 60), (245, 110, 80), (253, 146, 90), (253, 175, 150), (253, 198, 162),
       (90, 130, 55), (150, 180, 80), (236, 110, 120)]
CH = 'kDgsOpwGlr'
K = dict(zip(CH, PAL))

# the mouth area cleared of the reference's ink, then blush on both cheeks and small pursed lips
CLEAR = [(j, 14, "O" * 13) for j in range(17, 24)]
FACE = [(17, 9, "rr"), (18, 8, "rrr"), (17, 24, "rr"), (18, 24, "rrr"),
        (17, 16, "sss"), (18, 15, "skDks"), (19, 15, "skDks"), (20, 16, "sss")]
SHUT = [(14, 11, "OO"), (16, 11, "OO"), (15, 10, "kDDk"), (14, 22, "OO"), (16, 22, "OO"), (15, 21, "kDDk"),
        (18, 15, ".sDs."), (19, 15, ".sss.")]
JET = [(17, 15, ".sss"), (18, 15, "skDDDDDDDDDDDDDDDD"), (19, 15, "skDDgggDDDDDDDDDDDDD"),
       (20, 16, "sssDDDDDDDDDDDDDD"), (21, 26, "DDDD"), (16, 31, "D"), (17, 34, "D"), (15, 36, "D"), (18, 37, "DD"),
       (21, 35, "D"), (22, 32, "D"), (23, 36, "D")]


def frames(g):
    lay(g, CLEAR); lay(g, FACE)
    windup = copy.deepcopy(g); lay(windup, SHUT)
    attack = copy.deepcopy(g); lay(attack, JET)
    w = len(g[0])
    return [cell(f, K, w, 25, dy, dr, 17) for f, dy, dr in
            ((g, 0, 0), (g, -1, -1), (windup, 1, 0), (attack, -1, 0))]


if __name__ == '__main__':
    g = front(REF, PAL, CH)
    save_sheet(frames(g), OUT, PREVIEW)
    print('wrote', OUT, 'front', len(g[0]), 'x', len(g))
