# 가량 boss sheet taken pixel for pixel from the user's own pixel-art turnaround (assets/ref/garyang_ref.png: a girl with
# a big red bow, long blue-grey hair, a black dress, hands on her hips holding a black hooked staff). The front view
# (35 x 48) is used 1:1, not resized; it is too tall for a 48 px cell once she bobs, so her cells are 52 px (the boss's
# size in data/bosses.js is 52 to match). The staff is lifted off the drawing and drawn again for each pose: held across
# her (idle, step, as drawn), stood upright (windup), thrust out to the side (attack). Shared steps: refpix.py.
#   python tools/pixelcore/garyang_ref.py [reference.png] [out.png] [preview.png]
import copy
import sys
from refpix import front, lay, cell, save_sheet

REF = sys.argv[1] if len(sys.argv) > 1 else 'assets/ref/garyang_ref.png'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/sprites/boss_garyang.png'
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None

# the reference's own colours: outline, dress shade, dress, hair shade, hair, hair light, bow shade, bow, blush, skin
PAL = [(0, 0, 0), (40, 40, 52), (62, 52, 64), (66, 78, 100), (124, 138, 148), (170, 208, 218), (162, 28, 32),
       (230, 54, 40), (230, 180, 165), (250, 230, 216)]
CH = 'kDchHLrRsw'
K = dict(zip(CH, PAL))
CELL = 52
WIDTH, LEGS, SPLIT = 35, 44, 16    # the front view's width; rows from LEGS down are the legs; the right leg from SPLIT


def span(r, a, b, f):
    return [(r, a, f * (b - a + 1))]


# a bit of the paper's dashed line left on the hair's left edge, and the hair's outline there
CLEAN = [(22, 0, "  "), (21, 2, " k"), (20, 3, "k")]
# the staff as drawn, taken off (filled with what lies under it: dress, hair, or nothing); her hands stay on her hips
NO_STAFF = (span(39, 6, 8, ' ') + span(40, 4, 6, ' ') + span(41, 2, 5, ' ') + span(42, 1, 3, ' ') + span(43, 1, 1, ' ')
            + span(37, 13, 14, 'c') + span(36, 13, 15, 'c') + span(35, 15, 17, 'c') + span(34, 16, 19, 'c')
            + span(32, 23, 24, 'h') + span(31, 23, 26, 'h') + span(31, 29, 30, ' ') + span(30, 25, 28, 'h')
            + span(29, 26, 27, 'h') + span(24, 29, 32, ' ') + span(25, 29, 33, ' ') + span(26, 28, 34, ' ')
            + span(27, 28, 34, ' ') + span(28, 28, 34, ' ') + span(29, 29, 34, ' ') + span(30, 29, 29, ' '))
# the staff's hooked head as drawn (rows 24-29), its foot joining the shaft at (29, 27)
HOOK = [(24, 29, "kkkk"), (25, 28, "kkkkkk"), (26, 27, "kkkk..kk"), (27, 27, "kkk....k"), (28, 27, "kk..kk.k"),
        (29, 26, "kkk..kk")]


def hook_at(r, c):
    """the hooked head moved so its foot sits at (r, c)."""
    return [(j - 29 + r, i - 27 + c, t) for j, i, t in HOOK]


# windup: the staff stood upright out past her hair, gripped from her right hand, its hook high over her shoulder
UPRIGHT = [(33, 22, "kkkkkkkkk")] + [(j, 30, "k") for j in range(16, 41)] + hook_at(16, 30)
# attack: the staff thrust out level from her right hand, the hook at its far end
THRUST = [(33, 22, "kkkkkkkkkkkkkk")] + hook_at(33, 35)
SHUT = [(j, c, "w") for j in (20, 21, 23) for c in (11, 19)] + [(22, 10, "kkk"), (22, 18, "kkk")]   # eyes shut
SHOUT = [(26, 14, "kkk"), (27, 14, "krk")]                                                          # mouth open


def frames(g):
    lay(g, CLEAN)
    bare = copy.deepcopy(g); lay(bare, NO_STAFF)
    windup = copy.deepcopy(bare); lay(windup, SHUT); lay(windup, UPRIGHT)
    attack = copy.deepcopy(bare); lay(attack, SHOUT); lay(attack, THRUST)
    return [cell(f, K, WIDTH, LEGS, dy, dr, SPLIT, CELL) for f, dy, dr in
            ((g, 0, 0), (g, -1, -1), (windup, 1, 0), (attack, -1, 0))]


if __name__ == '__main__':
    g = front(REF, PAL, CH)
    save_sheet(frames(g), OUT, PREVIEW)
    print('wrote', OUT, 'front', len(g[0]), 'x', len(g))
