"""땍꾸 시트에 태클(대시) 자세를 넣는다: 표정마다 마지막 줄(22번) 한 줄, 5방향.

실행: python tools/make_ttaekku_slide.py  → assets/ref/ttaekku_80.png (여러 번 돌려도 같다. make_ttaekku.py가 끝날 때도 부른다)
- 머리는 서기 칸 그대로 옮기고(머리띠가 그대로 맞게 세워 둔다), 몸통은 서기 칸을 뒤로 눕힌다
- 다리 · 짚은 팔은 시트의 바지 · 신발 색으로 새로 그린다: 한 다리는 가는 쪽으로 쭉, 한 다리는 접어서 깐다
"""
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'ref', 'ttaekku_80.png')
S, BASE, EXPRS = 80, 22, 3
K = (0, 0, 5)
JEAN = [(47, 56, 74), (43, 52, 70), (22, 28, 42)]      # 밝음 · 보통 · 그늘
JEAN_D = [(32, 39, 55), (22, 28, 42), (17, 23, 37)]    # 뒤쪽 다리
HOOD = [(48, 48, 48), (43, 43, 39), (23, 25, 31)]
SKIN = [(254, 196, 144), (254, 196, 144), (195, 122, 88)]
SHOE = [(105, 89, 79), (80, 72, 66), (80, 72, 66)]
SOLE = [(232, 230, 225), (232, 230, 225), (164, 166, 170)]
YY, XX = np.mgrid[0:S, 0:S].astype(float)


def limb(im, a, b, r0, r1, col):
    """a→b 굵은 선(반지름 r0→r1). 1px 외곽선, 위쪽은 밝게 아래쪽은 그늘."""
    (ax, ay), (bx, by) = a, b
    dx, dy = bx - ax, by - ay
    t = np.clip(((XX - ax) * dx + (YY - ay) * dy) / max(1e-6, dx * dx + dy * dy), 0, 1)
    ox, oy = XX - ax - t * dx, YY - ay - t * dy
    dist, r = np.hypot(ox, oy), r0 + (r1 - r0) * t
    im[dist <= r + 1] = K + (255,)
    inn = dist <= r
    for m, c in ((inn, col[1]), (inn & (oy < -r * 0.35), col[0]), (inn & (oy > r * 0.45), col[2])):
        im[m] = c + (255,)


def torso(im, cell, y0, y1, hip, pivot, ang, sy):
    """서기 칸의 y0~y1 줄을 허리(pivot) 축으로 ang도 뒤로 눕히고 세로를 sy배로 줄여 hip 자리에 놓는다."""
    c, s = np.cos(np.radians(ang)), np.sin(np.radians(ang))
    ux, uy = XX - hip[0], YY - hip[1]
    sx = np.rint(ux * c - uy * s + pivot[0]).astype(int)
    sv = np.rint((ux * s + uy * c) / sy + pivot[1]).astype(int)
    ok = (sx >= 0) & (sx < S) & (sv >= y0) & (sv <= y1)
    px = cell[np.clip(sv, 0, S - 1), np.clip(sx, 0, S - 1)]
    m = ok & (px[..., 3] > 0)
    ring = m.copy()
    ring[1:] |= m[:-1]; ring[:-1] |= m[1:]; ring[:, 1:] |= m[:, :-1]; ring[:, :-1] |= m[:, 1:]
    im[ring] = K + (255,)
    im[m] = px[m]


def head(im, cell, y1, dx, dy):
    for y in range(y1 + 1):
        for x in range(S):
            if y >= 22 and x < 33 and y1 < 28:
                continue  # 목 뒤 후드는 몸통 쪽에 그려져 있다
            if cell[y, x, 3] and 0 <= y + dy < S and 0 <= x + dx < S:
                im[y + dy, x + dx] = cell[y, x]


def shoe(im, a, b):
    """발목 a → 밑창 b. 밑창이 가는 쪽을 본다(태클하는 발)."""
    (ax, ay), (bx, by) = a, b
    n = np.hypot(bx - ax, by - ay); nx, ny = -(by - ay) / n, (bx - ax) / n
    if ny > 0:
        nx, ny = -nx, -ny  # 발끝은 위로
    toe = (bx + nx * 5, by + ny * 5); heel = (bx - nx * 2, by - ny * 2)
    ux, uy = (bx - ax) / n * 3.2, (by - ay) / n * 3.2
    limb(im, (heel[0] + ux, heel[1] + uy), (toe[0] + ux, toe[1] + uy), 1.6, 1.6, SOLE)
    limb(im, heel, toe, 2.4, 2.2, SHOE)


def slide(cell, d):
    im = np.zeros((S, S, 4), np.uint8)
    if d == 2:      # 옆: 오른쪽으로 미끄러진다
        limb(im, (22, 60), (11, 74), 3, 2.4, HOOD); limb(im, (10, 76), (9, 76), 1.8, 1.8, SKIN)
        limb(im, (37, 71), (53, 70), 4.4, 4, JEAN_D); limb(im, (53, 71), (43, 75), 3.4, 2.8, JEAN_D); limb(im, (41, 75), (37, 75), 2.4, 2.2, SHOE)
        torso(im, cell, 24, 54, (37, 72), (40, 53), 42, 1)
        limb(im, (38, 70), (52, 67), 4.6, 4, JEAN); limb(im, (52, 67), (65, 69), 4, 3.2, JEAN); shoe(im, (65, 69), (69, 69))
        head(im, cell, 25, -20, 24)
    elif d == 1:    # 앞옆: 오른쪽 아래로
        limb(im, (24, 54), (13, 68), 3, 2.4, HOOD); limb(im, (12, 70), (11, 70), 1.8, 1.8, SKIN)
        torso(im, cell, 25, 54, (38, 65), (40, 53), 26, 0.85)
        limb(im, (33, 65), (28, 72), 4.2, 3.8, JEAN_D); limb(im, (28, 73), (39, 74), 3.4, 2.8, JEAN_D); limb(im, (40, 74), (43, 74), 2.2, 2, SHOE)
        limb(im, (41, 64), (52, 66), 4.6, 4.2, JEAN); limb(im, (52, 66), (61, 71), 4.2, 3.6, JEAN); shoe(im, (61, 71), (64, 73))
        head(im, cell, 26, -13, 19)
    elif d == 0:    # 앞: 아래(화면 쪽)로
        for s in (-1, 1):
            limb(im, (40 + 11 * s, 52), (40 + 21 * s, 65), 3, 2.6, HOOD); limb(im, (40 + 22 * s, 68), (40 + 22 * s, 69), 2, 2, SKIN)
        torso(im, cell, 26, 54, (40, 64), (40, 53), 0, 0.62)
        limb(im, (35, 64), (25, 69), 4.2, 3.8, JEAN_D); limb(im, (25, 70), (36, 73), 3.4, 2.8, JEAN_D); limb(im, (37, 73), (39, 73), 2.2, 2, SHOE)
        limb(im, (44, 63), (47, 70), 4.8, 4.8, JEAN)
        limb(im, (47, 69), (47, 74), 4.2, 3.6, SOLE); limb(im, (47, 70), (47, 73), 2, 1.6, [(164, 166, 170)] * 3)  # 이쪽을 보는 밑창
        head(im, cell, 28, 0, 19)
    elif d == 3:    # 뒤옆: 오른쪽 위로
        limb(im, (45, 63), (56, 67), 4, 3.6, JEAN_D); limb(im, (56, 68), (47, 72), 3.2, 2.8, JEAN_D); limb(im, (46, 72), (43, 73), 2.2, 2, SHOE)
        limb(im, (42, 64), (54, 59), 4.6, 4.2, JEAN); limb(im, (54, 59), (64, 55), 4, 3.2, JEAN); shoe(im, (64, 55), (67, 54))
        torso(im, cell, 25, 54, (39, 70), (40, 53), 24, 0.85)
        limb(im, (25, 58), (15, 71), 3, 2.4, HOOD); limb(im, (14, 73), (13, 73), 1.8, 1.8, SKIN)
        head(im, cell, 25, -13, 24)
    else:           # 뒤: 위로. 뻗은 다리는 몸 너머로 간다
        limb(im, (45, 66), (57, 59), 4.6, 4.2, JEAN); limb(im, (57, 59), (65, 50), 4, 3.2, JEAN); shoe(im, (65, 50), (67, 47))
        limb(im, (36, 66), (24, 66), 4.2, 3.8, JEAN_D); limb(im, (24, 67), (34, 72), 3.2, 2.8, JEAN_D)
        torso(im, cell, 25, 54, (40, 73), (40, 53), 0, 0.72)
        for s in (-1, 1):
            limb(im, (40 + 11 * s, 58), (40 + 19 * s, 70), 3, 2.6, HOOD); limb(im, (40 + 20 * s, 73), (40 + 20 * s, 74), 1.9, 1.9, SKIN)
        head(im, cell, 25, 0, 28)
    return im


def main():
    a = np.array(Image.open(SRC).convert('RGBA'))
    n = a.shape[0] // S // EXPRS
    assert n in (BASE, BASE + 1), n
    rows = []
    for e in range(EXPRS):
        block = a[e * n * S:(e * n + BASE) * S]
        rows += [block, np.concatenate([slide(block[:S, d * S:d * S + S], d) for d in range(5)], axis=1)]
    Image.fromarray(np.concatenate(rows)).save(SRC)
    import subprocess
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'shade_ttaekku.py')], check=True)  # 명암 · 5% 키우기 → 게임 시트


if __name__ == '__main__':
    main()
