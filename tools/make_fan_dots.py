# 사용자가 정리한 팬 도트 시트(assets/ref/fans_pixel_sheet.webp)에서 캐릭터를 잘라
# 게임용 작은 도트(assets/sprites/fan_<이름>.png)로 만든다.
#   흰 바탕 지우기(가장자리에서 채우기) → 긴 변을 칸 크기에 맞춰 줄이기(BOX) → 반투명 정리
#   → 색 수 줄이기 → 눈동자를 깔끔한 네모로 다시 찍기(fix_eyes) → 바깥 1px 테두리를 진하게(흐려진 외곽선을 다시 세운다)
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
SIZE = {'jeonggury': 36, 'rigom': 36, 'biong': 40, 'mabeubang': 40, 'wolhyangmi': 24, 'suga': 24, 'gog': 36,
        'gamjakkang': 40}  # 작은 캐릭터는 24, 누운 감자깡은 가로가 길어 40
HAND = {'biber', 'bada', 'nache', 'sergeant'}  # 손으로 찍은 그림(tools/fan_<이름>_px.py): 여기서 다시 만들지 않는다
COLORS = 20
KEEP_EYES = {'jini', 'mabeubang'}
# 자동으로 못 잡는 눈(안경 속 · 흐린 눈): 그림 이름 → (너비, 높이, [왼쪽 위 칸들])
# (너비, 높이, [왼쪽 위 칸들], 눈동자 색 또는 None, 둘레 지우기)
EYES_AT = {'gog': (1, 2, [(14, 13), (21, 13)], (40, 34, 44), False),          # 안경테는 남기고 눈동자만
           'rolurala': (2, 3, [(8, 7), (16, 7)], (70, 62, 52), True)}   # 눈이 크고 반짝임이 있거나(지니) 짝을 잘못 잡는(마브방) 그림은 눈을 그대로 둔다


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


def keep_lines(c, rgb, nw, nh, dark_sum=1.1, share=0.22):
    """줄이면 흐려지는 가는 선(외곽선 · 눈 · 입): 한 칸에 진한 칸이 share 넘게 있으면 그 칸은 진한 칸들의 색으로."""
    src = np.asarray(c).astype(float) / 255
    dark = ((src[..., :3].sum(2) < dark_sum) & (src[..., 3] > 0.5)).astype(float)
    dk = np.asarray(Image.fromarray((dark * 255).astype(np.uint8)).resize((nw, nh), Image.BOX)).astype(float) / 255
    dc = np.asarray(Image.fromarray((src[..., :3] * dark[..., None] * 255).astype(np.uint8), 'RGB').resize((nw, nh), Image.BOX)).astype(float) / 255
    return np.where((dk > share)[..., None], dc / np.maximum(dk[..., None], 1e-6), rgb)


def quantize(s, colors=None):
    a = np.asarray(s)
    on = a[..., 3] > 0
    rgb = Image.fromarray(a[..., :3], 'RGB').quantize(colors or COLORS, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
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


def src_eyes(c):
    """원본(큰 그림)에서 눈동자 찾기: 밝은 얼굴 안의 작은 진한 덩어리. (가운데 x, y, 너비, 높이) 원본 px."""
    from scipy import ndimage
    a = np.asarray(c).astype(int)
    on = a[..., 3] > 0
    lum = (a[..., :3] * [0.3, 0.59, 0.11]).sum(2)
    H, W = lum.shape
    lab, n = ndimage.label(on & (lum < 85))
    out = []
    for k in range(1, n + 1):
        ys, xs = np.nonzero(lab == k)
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        ew, eh = x1 - x0 + 1, y1 - y0 + 1
        if not (0.0012 * H * W <= len(ys) <= 0.02 * H * W) or ew > eh * 1.8:
            continue
        sl = (slice(max(0, y0 - 4), y1 + 5), slice(max(0, x0 - 4), x1 + 5))
        ring = lab[sl] != k
        if (((lum[sl] > 150) & on[sl])[ring]).mean() < 0.55:
            continue
        out.append(((x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2, ew, eh))
    return out


def eye_pair(eyes, k):
    """같은 높이 · 비슷한 크기의 두 눈(작은 그림 px). 없으면 None(안경 · 선글라스 · 윙크는 건드리지 않는다)."""
    best = None
    for i in range(len(eyes)):
        for j in range(i + 1, len(eyes)):
            a, b = sorted((eyes[i], eyes[j]))
            if abs(a[1] - b[1]) * k > 1.2 or not (2 <= (b[0] - a[0]) * k <= 12):
                continue
            if max(a[2], b[2]) > 1.6 * min(a[2], b[2]) or max(a[3], b[3]) > 1.6 * min(a[3], b[3]):
                continue
            if max(a[2], a[3], b[2], b[3]) * k > 4:
                continue
            if best is None or a[1] < best[0][1]:
                best = (a, b)
    return best


def paint_eye(q, lum, x0, y0, ew, eh, ink=None, clear=True):
    """눈동자 하나를 (x0, y0)에서 ew×eh 네모로: 둘레의 번진 진한 조각은 피부색으로 지우고, 가장 진한 색으로 찍는다."""
    box = q[max(0, y0 - 1):y0 + eh + 1, max(0, x0 - 1):x0 + ew + 1]
    bl = lum[max(0, y0 - 1):y0 + eh + 1, max(0, x0 - 1):x0 + ew + 1]
    on = box[..., 3] > 0
    ink = ink or tuple(box[..., :3][on][bl[on].argmin()])                   # 눈 둘레에서 가장 진한 색 = 눈동자
    ring = q[max(0, y0 - 2):y0 + eh + 2, max(0, x0 - 2):x0 + ew + 2]
    rl = lum[max(0, y0 - 2):y0 + eh + 2, max(0, x0 - 2):x0 + ew + 2]
    ro = ring[..., 3] > 0
    light = ring[..., :3][ro & (rl > rl[ro].max() - 40)]
    cols, cnt = np.unique(light.reshape(-1, 3), axis=0, return_counts=True)
    skin = cols[cnt.argmax()]                                                  # 둘레의 가장 흔한 밝은 색 = 피부
    if clear:
        box[..., :3][on & (bl < (skin * [0.3, 0.59, 0.11]).sum() - 25)] = skin
    q[y0:y0 + eh, x0:x0 + ew, :3] = ink
    q[y0:y0 + eh, x0:x0 + ew, 3] = 255


def fix_eyes(q, c, cell, name=''):
    """줄이면서 ㄱ자 · 번진 꼴이 된 눈동자를 원본 눈 크기대로 깔끔한 네모(1×2 · 1×3 · 2×3 …)로 다시 찍는다.
    EYES_AT에 적힌 그림은 그 자리에, 나머지는 원본에서 찾은 두 눈(eye_pair) 자리에."""
    q = q.copy()
    lum = (q[..., :3].astype(int) * [0.3, 0.59, 0.11]).sum(2)
    if name in EYES_AT:
        ew, eh, spots, ink, clear = EYES_AT[name]
        for x0, y0 in spots:
            paint_eye(q, lum, x0, y0, ew, eh, ink, clear)
        return q
    w, h = c.size
    k = cell / max(w, h)
    nw, nh = max(1, round(w * k)), max(1, round(h * k))
    ox, oy = (cell - nw) // 2, cell - nh
    pair = None if name in KEEP_EYES else eye_pair(src_eyes(c), k)
    if not pair:
        return q
    ew = 1 if (pair[0][2] + pair[1][2]) / 2 * k < 1.6 else 2
    eh = max(2, round((pair[0][3] + pair[1][3]) / 2 * k))
    cy = (pair[0][1] + pair[1][1]) / 2 * k + oy
    for ex, _, _, _ in pair:
        paint_eye(q, lum, int(round(ex * k + ox - ew / 2)), int(round(cy - eh / 2)), ew, eh)
    return q


def make(name, im, box=None):
    cell = SIZE.get(name, CELL)
    c = cut(im, box or BOX[name])
    return Image.fromarray(outline(fix_eyes(quantize(shrink(c, cell)), c, cell, name)), 'RGBA')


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
        if name in HAND:
            out[name] = Image.open(f'assets/sprites/fan_{name}.png').convert('RGBA'); continue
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
