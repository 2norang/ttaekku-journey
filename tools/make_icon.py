"""게임 아이콘: 동그라미 얼굴 그림 → 안쪽 배경은 붉은색, 테두리는 검정, 바깥은 투명.
쓰는 법: python tools/make_icon.py <그림.png>  → assets/icon.png · icon.ico"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

RED, BG = (220, 38, 38), 38                # 채울 색 · 원본 안쪽 배경의 밝기
CX, CY, R_OUT, R_IN = 452, 468.5, 396, 354  # 원본 913x913에서 잰 테두리 원
src = Image.open(sys.argv[1]).convert('RGB')
a = np.asarray(src).astype(float)
h, w = a.shape[:2]
yy, xx = np.mgrid[0:h, 0:w]
d = np.hypot(xx - CX, yy - CY)

# 안쪽 배경: 원 안의 한 점에서 이어진 어두운 회색만(얼굴 속 회색 그림자는 검은 선 안쪽이라 닿지 않는다)
m = Image.fromarray(((a.max(2) <= BG + 6) & (a.min(2) >= 3) & (d < R_IN - 2)).astype('uint8') * 255).copy()  # copy: fromarray 그림에는 floodfill이 안 먹는다
for p in [(150, 470), (750, 470), (452, 135), (452, 808)]:
    if m.getpixel(p) == 255:
        ImageDraw.floodfill(m, p, 128)
bg = np.asarray(m) == 128
assert bg.sum() > 10000, '안쪽 배경을 찾지 못함'
k = np.clip(a.mean(2) / BG, 0, 1)[..., None]  # 검은 선과 섞인 가장자리는 섞인 만큼만 붉게
a = np.where(bg[..., None], np.array(RED) * k, a)
ring = np.clip(d - (R_IN - 2), 0, 1)[..., None]
a = a * (1 - ring)
alpha = np.clip(R_OUT - d, 0, 1) * 255
out = Image.fromarray(np.dstack([a, alpha]).round().astype('uint8'), 'RGBA')
r = R_OUT + 1
out = out.crop((int(CX - r), int(CY - r), int(CX + r), int(CY + r)))
assets = Path(__file__).parent.parent / 'assets'
out.resize((256, 256), Image.LANCZOS).save(assets / 'icon.png')
out.resize((256, 256), Image.LANCZOS).save(assets / 'icon.ico', sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
