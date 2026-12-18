# 이노랑 boss sheet taken pixel for pixel from the user's own pixel-art turnaround (assets/ref/inorang_ref.png: a pale
# yellow hippo in a tan hoodie with a kangaroo pocket, black shorts). The front view (35 x 46 once its cropped edges are
# outlined) is used 1:1, not resized. Four 48 px cells: idle, step, windup (eyes shut, both fists up, the sleeves
# running into the shoulders), attack (mouth thrown open, the right arm pointing). The hanging arms are taken off for
# the last two and drawn again. Shared steps: refpix.py. (The earlier hand-tuned version of this file is in git,
# commit 89d0c3e.)
#   python tools/pixelcore/inorang_ref.py [reference.png] [out.png] [preview.png]
import copy
import sys
from refpix import front, lay, cell, save_sheet

REF = sys.argv[1] if len(sys.argv) > 1 else 'assets/ref/inorang_ref.png'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/sprites/boss_inorang.png'
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None

# the reference's own colours: outline, shorts, line brown, hoodie shade, hoodie (and skin shade), skin, shine, blush
PAL = [(0, 0, 0), (29, 29, 29), (123, 96, 53), (199, 155, 90), (238, 208, 134), (252, 236, 145), (252, 247, 219),
       (250, 174, 161)]
CH = 'kKdHhYwp'
K = dict(zip(CH, PAL), m=(120, 40, 36))        # m: the open mouth (not in the reference, so not snapped to)
PAD = 6                                        # empty columns each side for a raised or pointing arm
W0 = 35                                        # the front view's width; it is symmetric about column 17
WIDTH, LEGS, SPLIT = W0 + 2 * PAD, 42, 17 + PAD

# fixes: the left shoulder's outline, a speck of paper by the right hand
FIX = [(22, 5, "k"), (35, 33, " ")]
# the torso's side outline by row (left; the right is its mirror): the hanging arm is everything outside it
EDGE = {26: 6, 27: 6, 28: 5, 29: 5, 30: 5, 31: 4, 32: 4, 33: 4, 34: 4, 35: 5}
SHUT = [(10, 11, "YY"), (10, 22, "YY"), (11, 10, "kkkk"), (11, 21, "kkkk")]
SHOUT = [(18, 14, "kkkkkkk"), (19, 13, "kwmmmmmwk"), (20, 13, "kmmpppmmk"), (21, 13, "kmmmmmmmk")]
# windup: a fist up beside the head, the sleeve down into the shoulder (left; mirrored)
FISTS_UP = [(8, -3, "kkkk"), (9, -4, "kYYYYk"), (10, -4, "kYYYYk"), (11, -4, "kdYdYk"), (12, -4, "kHHHHk")] + \
    [(j, -4, "khhhHk") for j in range(13, 20)] + \
    [(20, -3, "khhhHk"), (21, -2, "khhhhHk"), (22, -1, "khhhhhH"), (23, 0, "khhhhhh"), (24, 1, "khhhhhh"),
     (25, 2, "kkkhhh")]
# attack: the right sleeve out level, a fist with the finger pointing (right side, not mirrored)
POINT = [(22, 29, "kkkkkkk"), (23, 28, "hhhhhhhkkkk"), (24, 28, "hhhhhhhkYYYk"), (25, 28, "HHHHHHHkYYYYk"),
         (26, 28, "kkkkkkkkdYdk"), (27, 36, "kkkk")]


def at(over, mirror=False):
    """overlays moved onto the padded grid; with mirror, the right side's mirror image as well."""
    out = []
    for j, i, t in over:
        out.append((j, i + PAD, t))
        if mirror:
            out.append((j, (W0 - 1 - i) - (len(t) - 1) + PAD, t[::-1]))
    return out


def arm_off(side):
    """the hanging arm taken off one side (0 left, 1 right), leaving the torso's outline."""
    out = []
    for j, c in EDGE.items():
        out.append((j, 0, ' ' * c) if side == 0 else (j, W0 - c, ' ' * c))
    return out


def frames(g):
    lay(g, FIX)
    g = [['.'] * PAD + row + ['.'] * (W0 + PAD - len(row)) for row in g]
    windup = copy.deepcopy(g)
    lay(windup, at(arm_off(0) + arm_off(1))); lay(windup, at(FISTS_UP, True)); lay(windup, at(SHUT))
    attack = copy.deepcopy(g)
    lay(attack, at(arm_off(1))); lay(attack, at(POINT)); lay(attack, at(SHOUT))
    return [cell(f, K, WIDTH, LEGS, dy, dr, SPLIT) for f, dy, dr in
            ((g, 0, 0), (g, -1, -1), (windup, 1, 0), (attack, -1, 0))]


if __name__ == '__main__':
    g = front(REF, PAL, CH)
    save_sheet(frames(g), OUT, PREVIEW)
    print('wrote', OUT, 'front', len(g[0]), 'x', len(g))
