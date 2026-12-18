# 사용자가 준 슬라임 시트(assets/ref/slimes_sheet.webp, 12마리 한 줄)를 게임 도트로 만든다.
# 시트는 이미 도트(한 칸 ≈ 4.8px)라서 같은 비율로 줄이면 원래 칸 수(몸 너비 27칸)가 된다.
# 모두 34×34 칸, 바닥 · 가운데에 붙인다(머리 위 장식이 있어 몸보다 높다).
# 사용: python tools/make_slime_dots.py → assets/sprites/slime_<이름>.png
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from make_fan_dots import cut
from PIL import Image
import numpy as np

SRC = 'assets/ref/slimes_sheet.webp'
CELL, BLOCK = 34, 4.75
# 시트 왼쪽부터: (이름, x0, x1)
SLIMES = [('tiny', 29, 83), ('small', 131, 225), ('base', 263, 391), ('water', 429, 557), ('fire', 599, 727),
          ('sprout', 780, 908), ('bolt', 966, 1098), ('ice', 1151, 1283), ('pirate', 1331, 1464), ('horn', 1511, 1649),
          ('halo', 1692, 1820), ('crown', 1863, 1991)]


def make(c):
    w, h = c.size
    nw, nh = max(1, round(w / BLOCK)), max(1, round(h / BLOCK))
    a = np.asarray(c).astype(float) / 255
    pm = np.dstack([a[..., :3] * a[..., 3:], a[..., 3]])
    s = np.asarray(Image.fromarray((pm * 255).astype(np.uint8), 'RGBA').resize((nw, nh), Image.BOX)).astype(float) / 255
    al = s[..., 3]
    rgb = np.where(al[..., None] > 0, s[..., :3] / np.maximum(al[..., None], 1e-6), 0)
    out = np.zeros((CELL, CELL, 4), np.uint8)
    nw, nh = min(nw, CELL), min(nh, CELL)
    ox, oy = (CELL - nw) // 2, CELL - nh
    out[oy:, ox:ox + nw, :3] = (np.clip(rgb[-nh:, :nw], 0, 1) * 255).astype(np.uint8)
    out[oy:, ox:ox + nw, 3] = np.where(al[-nh:, :nw] > 0.45, 255, 0)
    return Image.fromarray(out, 'RGBA')


def main():
    im = Image.open(SRC)
    for name, x0, x1 in SLIMES:
        make(cut(im, (x0, x1, 0, im.size[1]))).save(f'assets/sprites/slime_{name}.png')
    print('만든 슬라임', len(SLIMES))


if __name__ == '__main__':
    main()
