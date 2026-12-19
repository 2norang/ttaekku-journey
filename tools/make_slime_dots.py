# 사용자가 준 슬라임 시트(assets/ref/slimes_sheet.webp, 12마리 한 줄)를 게임 도트로 만든다.
# 몸 너비가 20칸쯤 되게 줄이고(BLOCK), 색을 몇 개로 묶고 외곽선을 세워 번진 데 없이 또렷하게 만든다.
# 모두 24×24 칸, 바닥 · 가운데에 붙인다(머리 위 장식이 있어 몸보다 높다). 게임은 1:1(draw_size 24)로 그린다.
# 사용: python tools/make_slime_dots.py → assets/sprites/slime_<이름>.png
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from make_fan_dots import cut, quantize, outline, keep_lines
from PIL import Image
import numpy as np

SRC = 'assets/ref/slimes_sheet.webp'
DARK = 0.22                 # 진한 선을 남기는 비율
CELL, BLOCK = 24, 6.4      # 기본 슬라임 몸 128px ÷ 6.4 = 20칸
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
    rgb = keep_lines(c, rgb, nw, nh, share=DARK)      # 줄이면 사라지는 눈 · 입 · 외곽선
    out = np.zeros((CELL, CELL, 4), np.uint8)
    nw, nh = min(nw, CELL), min(nh, CELL)
    ox, oy = (CELL - nw) // 2, CELL - nh
    out[oy:, ox:ox + nw, :3] = (np.clip(rgb[-nh:, :nw], 0, 1) * 255).astype(np.uint8)
    out[oy:, ox:ox + nw, 3] = np.where(al[-nh:, :nw] > 0.45, 255, 0)
    return Image.fromarray(out, 'RGBA')


def main():
    im = Image.open(SRC)
    for name, x0, x1 in SLIMES:
        s = make(cut(im, (x0, x1, 0, im.size[1])))
        Image.fromarray(outline(quantize(s, 10)), 'RGBA').save(f'assets/sprites/slime_{name}.png')
    print('만든 슬라임', len(SLIMES))


if __name__ == '__main__':
    main()
