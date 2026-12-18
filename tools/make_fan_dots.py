# 사용자가 정리한 팬 도트 시트(assets/ref/fans_pixel_sheet.webp)에서 캐릭터를 잘라
# 게임용 작은 도트(assets/sprites/fan_<이름>.png)로 만든다.
#   흰 바탕 지우기(가장자리에서 채우기) → 긴 변을 칸 크기에 맞춰 줄이기(BOX) → 반투명 정리
#   → 색 수 줄이기 → 바깥 1px 테두리를 진하게(흐려진 외곽선을 다시 세운다)
# 사용: python tools/make_fan_dots.py            (전부)
#       python tools/make_fan_dots.py --sheet tmp/fans/sheet.png  (미리보기 한 장 더)
import sys, os
from collections import deque
from PIL import Image
import numpy as np

SRC = 'assets/ref/fans_pixel_sheet.webp'
# 시트 속 칸: 이름 → (x0, x1, y0, y1). 줄마다 잘라 본 값(가장자리 흰 칸은 자동으로 잘린다)
BOX = {
    'bada': (69, 180, 121, 301), 'jeonggury': (180, 347, 121, 301), 'aporia': (363, 488, 121, 301),
    'rigom': (516, 639, 121, 301), 'wangguk': (685, 779, 121, 301), 'biong': (828, 926, 121, 301),
    'biber': (973, 1078, 121, 301),
    'jjaereong': (50, 195, 372, 539), 'gog': (228, 323, 372, 539), 'junsarang': (357, 488, 372, 539),
    'wolhyangmi': (533, 617, 372, 539), 'jini': (677, 773, 372, 539), 'kimeunhui': (819, 932, 372, 539),
    'mabeubang': (959, 1096, 372, 539),
    'nache': (99, 239, 595, 774), 'oga': (277, 412, 595, 774), 'suga': (450, 540, 595, 774),
    'dasima': (572, 724, 595, 774), 'gamjakkang': (741, 921, 595, 774), 'saseumkun': (952, 1037, 595, 774),
}
# 두 번째 그림(assets/ref/fans2_sheet.png, 사용자가 더 보낸 5명): 이름 → (x0, x1, y0, y1)
SRC2 = 'assets/ref/fans2_sheet.png'
BOX2 = {'sh': (23, 160, 12, 248), 'quokka': (369, 583, 12, 248), 'sergeant': (783, 927, 12, 248),
        'neogulkim': (1144, 1336, 12, 248), 'rolurala': (1534, 1707, 12, 248)}
CELL = 32   # 기본 칸(일반 적). 40px 적은 40으로(아래 SIZE)
SIZE = {'jeonggury': 40, 'rigom': 40, 'biong': 40, 'mabeubang': 40, 'wolhyangmi': 28, 'suga': 28}  # 작은 캐릭터는 28
HAND = {'biber'}  # 손으로 찍은 그림(tools/fan_biber_px.py): 여기서 다시 만들지 않는다
COLORS = 20


def cut(im, box):
    x0, x1, y0, y1 = box
    a = np.asarray(im.crop((x0, y0, x1, y1)).convert('RGB')).astype(int)
    h, w, _ = a.shape
    white = (255 * 3 - a.sum(2)) < 45           # 거의 흰 칸
    bg = np.zeros((h, w), bool)
    q = deque([(y, x) for y in range(h) for x in (0, w - 1)] + [(y, x) for x in range(w) for y in (0, h - 1)])
    while q:
        y, x = q.popleft()
        if 0 <= y < h and 0 <= x < w and white[y, x] and not bg[y, x]:
            bg[y, x] = True
            q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    rgba = np.dstack([a, np.where(bg, 0, 255)]).astype(np.uint8)
    ys, xs = np.where(~bg)
    return Image.fromarray(rgba, 'RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def shrink(c, cell):
    w, h = c.size
    k = cell / max(w, h)
    nw, nh = max(1, round(w * k)), max(1, round(h * k))
    # 미리 곱한 알파로 줄인다(흰 바탕이 가장자리에 번지지 않게)
    a = np.asarray(c).astype(float) / 255
    pm = np.dstack([a[..., :3] * a[..., 3:], a[..., 3]])
    s = np.asarray(Image.fromarray((pm * 255).astype(np.uint8), 'RGBA').resize((nw, nh), Image.BOX)).astype(float) / 255
    al = s[..., 3]
    rgb = np.where(al[..., None] > 0, s[..., :3] / np.maximum(al[..., None], 1e-6), 0)
    on = al > 0.45
    out = np.zeros((cell, cell, 4), np.uint8)
    ox, oy = (cell - nw) // 2, cell - nh               # 가운데 · 바닥에 붙인다
    out[oy:oy + nh, ox:ox + nw, :3] = (np.clip(rgb, 0, 1) * 255).astype(np.uint8)
    out[oy:oy + nh, ox:ox + nw, 3] = np.where(on, 255, 0)
    return Image.fromarray(out, 'RGBA')


def quantize(s):
    a = np.asarray(s)
    on = a[..., 3] > 0
    rgb = Image.fromarray(a[..., :3], 'RGB').quantize(COLORS, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    q = np.asarray(rgb).copy()
    out = np.dstack([q, np.where(on, 255, 0)]).astype(np.uint8)
    return out


def outline(a):
    # 바깥에 닿은 칸은 그 칸 색을 진하게(원래 외곽선이 줄이면서 흐려진 것을 다시 세움)
    on = a[..., 3] > 0
    h, w = on.shape
    edge = np.zeros_like(on)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        sh = np.zeros_like(on)
        ys = slice(max(0, dy), h + min(0, dy)); yd = slice(max(0, -dy), h + min(0, -dy))
        xs = slice(max(0, dx), w + min(0, dx)); xd = slice(max(0, -dx), w + min(0, -dx))
        sh[yd, xd] = on[ys, xs]
        edge |= on & ~sh
    b = a.copy()
    lum = a[..., :3].astype(int).sum(2)
    dark = (a[..., :3].astype(float) * 0.45).astype(np.uint8)
    b[..., :3] = np.where((edge & (lum > 150))[..., None], dark, a[..., :3])
    return b


def make(name, im, box=None):
    cell = SIZE.get(name, CELL)
    c = cut(im, box or BOX[name])
    return Image.fromarray(outline(quantize(shrink(c, cell))), 'RGBA')


def main():
    im = Image.open(SRC)
    out = {}
    for name in BOX:
        if name in HAND:
            out[name] = Image.open(f'assets/sprites/fan_{name}.png').convert('RGBA'); continue
        s = make(name, im)
        s.save(f'assets/sprites/fan_{name}.png')
        out[name] = s
    im2 = Image.open(SRC2)
    for name, box in BOX2.items():
        s = make(name, im2, box)
        s.save(f'assets/sprites/fan_{name}.png')
        out[name] = s
    if '--sheet' in sys.argv:
        path = sys.argv[sys.argv.index('--sheet') + 1]
        cw = 44
        sh = Image.new('RGBA', (len(out) * cw, cw), (226, 222, 218, 255))
        for i, (n, s) in enumerate(out.items()):
            sh.alpha_composite(s, (i * cw + (cw - s.size[0]) // 2, cw - s.size[1] - 2))
        sh.resize((sh.size[0] * 3, sh.size[1] * 3), Image.NEAREST).save(path)
    print('만든 그림', len(out))


if __name__ == '__main__':
    main()
