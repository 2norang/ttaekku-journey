"""적 · 보스 · 땍꾸 · 소재 그림의 알파(불투명한 점)를 칸마다 뽑아 data/masks.js로 적는다. 게임의 맞는 범위가 이것이다.

실행: python tools/make_masks.py   ← 적 · 보스 · 땍꾸 그림을 바꿀 때마다
바로가기(file://)로 연 게임은 그림 픽셀을 읽을 수 없어서(getImageData가 막힘) 미리 뽑아 둔다.
칸은 정사각형(한 변 = 시트 높이)이 가로로 늘어선 것, 땍꾸만 80칸 시트를 절반(게임에서 그리는 40 크기)으로 줄인다.
bits = 칸 순서 → 줄 순서로 이은 1비트(앞 점이 높은 비트)를 base64로.
"""
import base64
import hashlib
import json
import os
import re

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def data(name):
    return open(os.path.join(ROOT, 'data', name), encoding='utf-8').read()


def entry(path, cells):
    sha = hashlib.sha1(open(os.path.join(ROOT, path), 'rb').read()).hexdigest()
    return {'sha1': sha, 'cell': int(cells.shape[1]), 'n': int(cells.shape[0]),
            'bits': base64.b64encode(np.packbits(cells.reshape(-1)).tobytes()).decode()}


out = {}
for p in sorted(set(re.findall(r'"sprite": *"([^"?]+)', data('enemies.js') + data('bosses.js')))):
    if not os.path.exists(os.path.join(ROOT, p)):
        print('그림 없음:', p)
        continue
    a = np.array(Image.open(os.path.join(ROOT, p)).convert('RGBA'))[:, :, 3] > 0
    c = a.shape[0]
    assert a.shape[1] % c == 0, p
    out[p] = entry(p, np.stack([a[:, i:i + c] for i in range(0, a.shape[1], c)]))
p = 'assets/sprites/items.png'  # 소재 장애물: 가로 8칸씩, 왼쪽 위부터 item_icons order 순서
a = np.array(Image.open(os.path.join(ROOT, p)).convert('RGBA'))[:, :, 3] > 0
out[p] = entry(p, np.stack([a[y:y + 32, x:x + 32] for y in range(0, a.shape[0], 32) for x in range(0, a.shape[1], 32)]))
p = 'assets/sprites/ttaekku.png'
a = np.array(Image.open(os.path.join(ROOT, p)).convert('RGBA'))[:, :, 3] > 0
h = a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2).sum((1, 3)) >= 2
out[p] = entry(p, np.stack([h[y:y + 40, x:x + 40] for y in range(0, h.shape[0], 40) for x in range(0, h.shape[1], 40)]))
with open(os.path.join(ROOT, 'data', 'masks.js'), 'w', encoding='utf-8', newline='\n') as fp:
    fp.write('// tools/make_masks.py가 만든다(손으로 고치지 않는다). 그림 → 칸마다 불투명한 점(맞는 범위)\n'
             'var GAME_DATA = GAME_DATA || {};\nGAME_DATA.masks = {\n'
             + ',\n'.join(json.dumps(k) + ': ' + json.dumps(v) for k, v in out.items()) + '\n};\n')
print(len(out), 'files')
