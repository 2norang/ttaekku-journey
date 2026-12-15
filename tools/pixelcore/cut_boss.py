"""매니저 보스 시트(garyang.js · mokbird.js가 그린 shots/first.png, 224×64)를 잘라 48px 4칸(192×48) 보스 그림으로 저장한다.
배경 회색을 지우고, 네 칸 모두 같은 바닥 줄에 발을 맞춘다(칸마다 가로 가운데는 그림의 뿌리 x).
python tools/pixelcore/cut_boss.py <shots/first.png> <boss_garyang | boss_mokbird>
"""
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'sprites', (sys.argv[2] if len(sys.argv) > 2 else 'boss_garyang') + '.png')
N = 48

im = Image.open(sys.argv[1] if len(sys.argv) > 1 else 'shots/first.png').convert('RGBA')
px = im.load()
key = px[1, 1][:3]
for y in range(im.height):
    for x in range(im.width):
        if sum(abs(a - b) for a, b in zip(px[x, y][:3], key)) <= 24:
            px[x, y] = (0, 0, 0, 0)

boxes = [im.crop((f * 56, 0, f * 56 + 56, im.height)).getbbox() for f in range(4)]
bottom = max(b[3] for b in boxes)
top = bottom - N
assert all(b[1] >= top for b in boxes), ('48px보다 큼', boxes)
sheet = Image.new('RGBA', (N * 4, N), (0, 0, 0, 0))
for f in range(4):
    cx = 28 + f * 56
    cell = im.crop((cx - N // 2, top, cx + N // 2, bottom))
    sheet.alpha_composite(cell, (f * N, 0))
    print(f, boxes[f])
sheet.save(OUT)
