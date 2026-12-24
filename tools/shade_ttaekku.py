"""땍꾸 시트의 명암을 다듬고 5% 키운다: assets/ref/ttaekku_80.png(80칸) → assets/sprites/ttaekku.png(84칸).

실행: python tools/shade_ttaekku.py   (make_ttaekku.py · make_ttaekku_slide.py가 끝날 때도 부른다)
- 부위(머리카락 · 피부 · 후드 · 바지)마다 왼쪽 위에서 오는 빛으로 둥근 명암을 계산해 정해진 색 단계로 칠한다.
  머리 · 옷은 쿨그레이, 피부는 붉은 그레이. 원래 있던 주름은 어두운 단계로 남기고 외곽선 · 안경 · 눈 · 입은 그대로 둔다.
- 늘려 그리면 도트가 뭉개지므로, 줄 4개와 칸 4개를 겹쳐 넣어 키운다. 게임은 42 크기로 그려 화면에서 1:1이다.
"""
import os
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'ref', 'ttaekku_80.png')
OUT = os.path.join(ROOT, 'assets', 'sprites', 'ttaekku.png')
S = 80
ROWS, COLS = (9, 34, 44, 62), (1, 34, 44, 78)  # 한 번 더 넣는 줄 · 칸(눈 · 입 · 신발을 피한 자리)
HEX = lambda s: [tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for h in s.split()]
RAMP = {  # 어두움 → 밝음
    'hair': HEX('2b2f37 3c414b 4d535e 5f6671 727a86'),
    'skin': HEX('b07f7c d3a096 ecb99f fcc79a ffd9b3'),
    'hood': HEX('14161b 1e2127 292d35 353a44 454b57'),
    'jean': HEX('161c2b 212a3d 2d3850 3b4966 4c5c7c'),
}
HAIR = {(105, 89, 79), (80, 72, 66), (139, 112, 94)}
SKIN = {(254, 196, 144), (235, 141, 98), (241, 167, 123), (195, 122, 88), (160, 87, 56), (124, 48, 28), (230, 172, 138)}
MARK = {(226, 160, 118): (211, 160, 150), (138, 98, 80): (176, 127, 124)}  # 귀 · 코에 일부러 찍은 점: 자리는 두고 색만
JEAN = {(43, 52, 70), (47, 56, 74), (22, 28, 42), (17, 23, 37), (26, 32, 48), (32, 39, 55), (38, 46, 62)}
HOOD = {(37, 39, 41), (43, 43, 39), (44, 44, 44), (48, 48, 48), (21, 21, 25), (23, 25, 31), (29, 29, 31), (42, 43, 43), (32, 33, 37), (42, 43, 47), (43, 47, 48), (45, 46, 41)}


def light(m, r):
    """부위 모양을 둥근 덩어리로 보고 왼쪽 위 빛을 비춘 밝기(-1~1)."""
    h = nd.gaussian_filter(np.sqrt(np.minimum(nd.distance_transform_edt(m), r) / r), 1.3)
    gy, gx = np.gradient(h)
    return np.clip((gx * 0.75 + gy * 0.65) * r * 0.9, -1, 1)


def shade(cell):
    out = cell.copy(); on = cell[..., 3] > 0
    if not on.any():
        return out
    rgb = [[tuple(int(v) for v in p[:3]) for p in row] for row in cell]
    pick = lambda s: on & np.array([[c in s for c in row] for row in rgb])
    for c, to in MARK.items():
        out[pick({c}), :3] = to
    top = int(np.argmax(on.sum(1) >= 4)); yy = np.mgrid[:S, :S][0]
    lum = cell[..., :3] @ np.array([.3, .59, .11])
    hair, skin, jean, hood = pick(HAIR), pick(SKIN), pick(JEAN), pick(HOOD)
    up = (yy <= top + 19) & nd.binary_dilation(hair & (yy <= top + 19), iterations=6)
    hair |= up & (hood | jean); hood &= ~hair; jean &= ~hair
    share = lambda m: nd.uniform_filter(m.astype(float), 5)  # 옷 색이 섞인 점은 둘레에 많은 쪽으로
    cloth = hood | jean; j = share(jean) > share(hood) * 1.1
    jean, hood = cloth & j, cloth & ~j
    for name, m, r, base, gain in (('hair', hair, 9, 2.1, 1.9), ('skin', skin, 6, 3.0, 1.1), ('hood', hood, 9, 1.9, 1.7), ('jean', jean, 5, 1.9, 1.5)):
        if not m.any():
            continue
        solid = nd.binary_closing(np.pad(m, 4), iterations=2)[4:-4, 4:-4] | m  # 주름 · 끈에 끊긴 데를 이어서 본다
        lv = base + gain * light(solid, r)
        if name in ('hood', 'jean'):
            lv -= 0.9 * (m & (lum < 30))                     # 원래 주름
            lv -= 0.7 * (yy > nd.maximum_filter1d(np.where(solid, yy, 0), 9, axis=1).max() - 3) * (name == 'hood')
        if name == 'skin':
            lv = np.minimum(lv, np.where(lum < 100, 0.6, np.where(lum < 160, 1.6, 4)))  # 귀 · 턱 · 손의 원래 그늘
            chin = nd.binary_dilation(hood, np.array([[0, 0, 0], [0, 0, 0], [0, 1, 0]]), iterations=1) & (yy < top + 28)
            lv -= 0.8 * chin
        q = np.clip(np.rint(lv), 0, 4).astype(int)
        # 외딴 점 정리: 같은 부위 여덟 이웃에 같은 단계가 하나도 없으면 가장 많은 단계로
        cnt = np.stack([nd.convolve((m & (q == k)).astype(int), np.ones((3, 3), int), mode='constant') for k in range(5)])
        own = np.take_along_axis(cnt, q[None], 0)[0]
        q = np.where(own <= 2, cnt.argmax(0), q)
        out[m, :3] = np.array(RAMP[name])[q[m]]
    return out


def grow(cell):
    for axis, at in ((0, ROWS), (1, COLS)):
        n = np.ones(S, int); n[list(at)] = 2
        cell = np.repeat(cell, n, axis=axis)
    return cell


def main():
    a = np.array(Image.open(SRC).convert('RGBA'))
    done = {}
    rows = []
    for y in range(0, a.shape[0], S):
        row = []
        for x in range(0, a.shape[1], S):
            c = a[y:y + S, x:x + S]; key = c.tobytes()
            if key not in done:
                done[key] = grow(shade(c))
            row.append(done[key])
        rows.append(np.concatenate(row, 1))
    Image.fromarray(np.concatenate(rows)).save(OUT)
    for t in ('make_avatar_head.py', 'make_masks.py'):  # 머리띠 자리 · 맞는 범위 다시 재기
        subprocess.run([sys.executable, os.path.join(ROOT, 'tools', t)], check=True)


if __name__ == '__main__':
    main()
