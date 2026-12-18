# 차세인 boss sheet taken pixel for pixel from the user's own pixel-art turnaround (assets/ref/chasein_ref.png: a fox
# mask, a black round hat with a wide brim, a long black coat). The front view (30 x 42) is used 1:1, not resized; the
# four game cells (idle, step, windup, attack) are made from it. The shared steps are in refpix.py.
#   python tools/pixelcore/chasein_ref.py [reference.png] [out.png] [preview.png]
import copy
import sys
from refpix import front, lay, cell, save_sheet

REF = sys.argv[1] if len(sys.argv) > 1 else 'assets/ref/chasein_ref.png'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/sprites/boss_chasein.png'
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None

# the reference's own colours: outline, coat shade, coat, coat light, dark red, red, mask pink, mask white
PAL = [(0, 0, 0), (25, 24, 28), (40, 40, 40), (66, 66, 70), (84, 18, 22), (146, 42, 50), (222, 186, 188),
       (255, 255, 255)]
CH = 'kdcgrRpw'
K = dict(zip(CH, PAL))
WIDTH, LEGS, SPLIT = 30, 39, 15    # the front view's width; rows from LEGS down are the legs; the right leg from SPLIT

# overlays on the front view (its own rows and columns; '.' leaves a pixel alone, ' ' clears it)
SQUINT = [(12, 8, "wwww"), (12, 18, "wwww"), (14, 8, "wwww"), (14, 18, "wwww")]      # windup: eyes narrowed to a slit
SHOUT = [(18, 11, "rrrrrrrr"), (19, 11, "rRRRRRRr"), (20, 12, "rrrrrr")]             # attack: mouth open
# attack: the right sleeve thrown out to the side, a pale hand pointing; the hanging arm under it taken off
ARM_OFF = [(j, 24, "k     ") for j in range(28, 37)] + [(j, 23, "d") for j in range(29, 37)]
POINT = [(26, 22, "kkkkkkkkkkkkkkk"), (27, 22, "ccccccccccdkwwk"), (28, 22, "ccccccccccdkwwwk"),
         (29, 22, "ddddddddddkkpwk"), (30, 22, "kkkkkkkkkkkkkkk")]


def frames(g):
    squint = copy.deepcopy(g); lay(squint, SQUINT)
    attack = copy.deepcopy(g); lay(attack, SHOUT); lay(attack, ARM_OFF); lay(attack, POINT)
    return [cell(f, K, WIDTH, LEGS, dy, dr, SPLIT) for f, dy, dr in
            ((g, 0, 0), (g, -1, -1), (squint, 1, 0), (attack, -1, 0))]


if __name__ == '__main__':
    g = front(REF, PAL, CH)
    save_sheet(frames(g), OUT, PREVIEW)
    print('wrote', OUT, 'front', len(g[0]), 'x', len(g))
