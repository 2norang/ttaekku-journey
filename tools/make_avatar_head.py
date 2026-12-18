"""땍꾸 시트 칸마다 머리 꼭대기 · 폭을 재서 data/avatar_head.js로 적는다(머리띠를 씌울 자리).

실행: python tools/make_avatar_head.py   ← assets/sprites/ttaekku.png를 다시 만들 때마다
바로가기(file://)로 연 게임은 그림 픽셀을 읽을 수 없어서(getImageData가 막힘) 미리 재 둔다.
"""
import hashlib
import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'sprites', 'ttaekku.png')
S = 80

a = np.array(Image.open(SRC).convert('RGBA'))[:, :, 3] > 0
out = []
for r in range(a.shape[0] // S):
    for f in range(a.shape[1] // S):
        c = a[r * S:(r + 1) * S, f * S:(f + 1) * S]
        top = int(np.argmax(c.sum(1) >= 4))  # 불투명 점이 4개 이상인 첫 줄
        xs = np.flatnonzero(c[top + 6])
        out.append([top, int(xs[0]), int(xs[-1])])
sha = hashlib.sha1(open(SRC, 'rb').read()).hexdigest()
with open(os.path.join(ROOT, 'data', 'avatar_head.js'), 'w', encoding='utf-8', newline='\n') as fp:
    fp.write('// tools/make_avatar_head.py가 만든다(손으로 고치지 않는다). 땍꾸 시트 칸(줄 × 5 + 방향)마다 [머리 꼭대기, 왼쪽, 오른쪽]\n'
             'var GAME_DATA = GAME_DATA || {};\n'
             'GAME_DATA.avatar_head = { "sha1": "%s", "cells": %s };\n' % (sha, str(out).replace(' ', '')))
print(len(out), '칸')
