"""fans.js가 그린 시트(shots/first.png, 320×48)를 잘라 24×24 적 그림으로 저장한다.
배경 회색을 지우고, 칸마다 그림을 가로 가운데 · 발을 바닥 줄에 맞춘다.
python tools/pixelcore/cut_fans.py <shots/first.png> → assets/sprites/<적 그림>.png, assets/sprites/fans_px_preview.png
"""
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'sprites')
# fans.js의 칸 순서 → 게임 그림 파일
NAMES = ['eraser_crumb', 'fan_mokbird', 'fan_gog', 'ink_blot', 'fan_garyang', 'typo_bug', 'fan_wangguk', 'fan_jjaereong', 'blank_ghost', 'notif_popup']
N = 24

im = Image.open(sys.argv[1] if len(sys.argv) > 1 else 'shots/first.png').convert('RGBA')
px = im.load()
key = px[1, 1][:3]
for y in range(im.height):
    for x in range(im.width):
        if sum(abs(a - b) for a, b in zip(px[x, y][:3], key)) <= 24:
            px[x, y] = (0, 0, 0, 0)

cells = {}
for i, name in enumerate(NAMES):
    c = im.crop((i * 32, 0, i * 32 + 32, im.height))
    bb = c.getbbox()
    spr = c.crop(bb)
    assert spr.width <= N and spr.height <= N, (name, spr.size)
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    out.alpha_composite(spr, ((N - spr.width) // 2, N - spr.height))
    out.save(os.path.join(OUT, name + '.png'))
    cells[name] = out
    print(name, spr.size)

# 작은 바다(갈라진 조각): 바다를 14px 안으로 줄이지 않고 같은 그림을 쓴다(크기는 게임이 size_mult로 줄임)
cells['eraser_crumb'].save(os.path.join(OUT, 'crumb_small.png'))

pv = Image.new('RGBA', (len(NAMES) * 26 * 4, 26 * 4), (60, 56, 64, 255))
for i, name in enumerate(NAMES):
    pv.alpha_composite(cells[name].resize((96, 96), Image.NEAREST), (i * 104 + 4, 4))
pv.save(os.path.join(OUT, 'fans_px_preview.png'))
