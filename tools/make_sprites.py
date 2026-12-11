"""파트너 형태의 5방향 도트 시트를 코드로 그린다 (오리지널 플레이스홀더 그림).

시트 한 장 = 가로 5칸: 0 앞(아래쪽을 봄) · 1 앞옆 · 2 옆 · 3 뒤옆 · 4 뒤(위쪽을 봄).
모두 오른쪽을 보는 모습으로 그린다. 왼쪽 3방향(앞옆 · 옆 · 뒤옆)은 게임이 좌우로 뒤집어 써서 8방향이 된다.

실행: python tools/make_sprites.py            → assets/sprites/<id>.png (+ assets/sprites/preview.png)
"""
import math
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'sprites')

# 보기별 값: 옆모습 정도(sx), 앞이 보이는 정도(fb: +앞, -뒤)
SX = [0.0, 0.6, 1.0, 0.6, 0.0]
FB = [1.0, 0.65, 0.0, -0.65, -1.0]


def hexc(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def mix(c, d, t):
    return tuple(int(c[i] + (d[i] - c[i]) * t) for i in range(3)) + (255,)


class Canvas:
    def __init__(self, s):
        self.s = s
        self.px = [[None] * s for _ in range(s)]

    def put(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.s and 0 <= y < self.s:
            self.px[y][x] = c

    def ellipse(self, cx, cy, rx, ry, pal, shade=True):
        """pal = (기본, 그늘, 빛). 왼쪽 위에서 빛이 온다."""
        base, dark, light = pal
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                nx, ny = (x + 0.5 - cx) / max(rx, 0.5), (y + 0.5 - cy) / max(ry, 0.5)
                if nx * nx + ny * ny > 1:
                    continue
                c = base
                if shade:
                    if nx * 0.45 + ny * 0.85 > 0.5:
                        c = dark
                    elif nx * -0.55 + ny * -0.8 > 0.62:
                        c = light
                self.put(x, y, c)

    def tri(self, a, b, c, col):
        xs, ys = [a[0], b[0], c[0]], [a[1], b[1], c[1]]
        for y in range(int(min(ys)) - 1, int(max(ys)) + 2):
            for x in range(int(min(xs)) - 1, int(max(xs)) + 2):
                p = (x + 0.5, y + 0.5)
                d1 = (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1])
                d2 = (p[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (p[1] - c[1])
                d3 = (p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1])
                neg = d1 < 0 or d2 < 0 or d3 < 0
                pos = d1 > 0 or d2 > 0 or d3 > 0
                if not (neg and pos):
                    self.put(x, y, col)

    def rect(self, x0, y0, w, h, col):
        for y in range(int(y0), int(y0 + h)):
            for x in range(int(x0), int(x0 + w)):
                self.put(x, y, col)

    def outline(self, col):
        s = self.s
        add = []
        for y in range(s):
            for x in range(s):
                if self.px[y][x] is not None:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < s and 0 <= yy < s and self.px[yy][xx] is not None and self.px[yy][xx] != col:
                        add.append((x, y))
                        break
        for x, y in add:
            self.px[y][x] = col

    def image(self):
        im = Image.new('RGBA', (self.s, self.s), (0, 0, 0, 0))
        for y in range(self.s):
            for x in range(self.s):
                if self.px[y][x] is not None:
                    im.putpixel((x, y), self.px[y][x])
        return im


def pal3(h):
    c = hexc(h)
    return (c, mix(c, (20, 20, 40), 0.35), mix(c, (255, 255, 255), 0.35))


# ---------- 몸 부품 ----------
def draw_flame(cv, x, y, k, colors, big=1.0):
    outer, mid, core = [hexc(c) for c in colors]
    r = 2.6 * k * big
    cv.ellipse(x, y, r, r * 1.1, (outer, outer, outer), shade=False)
    cv.tri((x - r, y - r * 0.2), (x + r, y - r * 0.2), (x + 0.3 * k, y - r * 2.6), outer)
    cv.ellipse(x, y + 0.3 * k, r * 0.6, r * 0.7, (mid, mid, mid), shade=False)
    cv.tri((x - r * 0.5, y), (x + r * 0.5, y), (x, y - r * 1.6), mid)
    cv.ellipse(x, y + 0.6 * k, r * 0.28, r * 0.35, (core, core, core), shade=False)


def draw_tail(cv, v, k, cx, gy, spec, front_layer):
    """꼬리: 몸 뒤쪽(왼쪽)으로 뻗어 끝에 장식(불꽃 · 결정). 뒤모습에서는 몸 앞(가운데)에 온다."""
    fb, sx = FB[v], SX[v]
    behind = fb > 0
    if behind == front_layer:
        return
    pal = pal3(spec['body'])
    if fb >= 0.6:      # 앞: 오른쪽 어깨 너머로 끝만 보임
        pts = [(cx + 6 * k, gy - 10 * k), (cx + 9 * k, gy - 15 * k), (cx + 10 * k, gy - 20 * k)]
    elif fb > 0:       # 앞옆: 왼쪽 뒤로
        pts = [(cx - 6 * k, gy - 7 * k), (cx - 10 * k, gy - 10 * k), (cx - 12 * k, gy - 15 * k)]
    elif fb == 0:      # 옆: 왼쪽으로 길게
        pts = [(cx - 7 * k, gy - 6 * k), (cx - 11 * k, gy - 8 * k), (cx - 13 * k, gy - 13 * k)]
    elif fb > -0.9:    # 뒤옆: 왼쪽 앞으로
        pts = [(cx - 5 * k, gy - 5 * k), (cx - 9 * k, gy - 6 * k), (cx - 11 * k, gy - 11 * k)]
    else:              # 뒤: 가운데 아래로 늘어졌다가 위로
        pts = [(cx, gy - 5 * k), (cx + 3 * k, gy - 4 * k), (cx + 6 * k, gy - 9 * k)]
    w = spec.get('tail_w', 2.2) * k
    for i, (x, y) in enumerate(pts):
        r = w * (1 - i * 0.22)
        cv.ellipse(x, y, r, r, pal)
    tip = pts[-1]
    if spec.get('flame'):
        ember = hexc(spec['flame'][1])
        cv.ellipse(tip[0], tip[1], 1.2 * k, 1.2 * k, (ember, ember, ember), shade=False)
    if spec.get('crystal_tail'):
        c = hexc(spec['crystal_tail'])
        cv.tri((tip[0] - 2 * k, tip[1]), (tip[0] + 2 * k, tip[1]), (tip[0] + 0.5 * k, tip[1] - 5 * k), c)


def draw_wings(cv, v, k, cx, gy, spec, front_layer):
    if not spec.get('wings'):
        return
    fb = FB[v]
    behind = fb >= 0
    if behind == front_layer:
        return
    c = hexc(spec['wings'])
    d = mix(c, (0, 0, 40), 0.3)
    span = spec.get('wing_span', 1.0)
    by = gy - 14 * k
    if v == 2:  # 옆: 한쪽 날개가 위로
        cv.tri((cx - 3 * k, by), (cx + 3 * k, by), (cx - 8 * k * span, by - 11 * k * span), c)
        cv.tri((cx - 3 * k, by), (cx - 1 * k, by + 1 * k), (cx - 11 * k * span, by - 6 * k * span), d)
    else:
        for side in (-1, 1):
            far = (v in (1, 3)) and side == -1
            col = d if far else c
            sp = span * (0.7 if far else 1.0)
            cv.tri((cx + side * 3 * k, by), (cx + side * 3 * k, by + 4 * k),
                   (cx + side * 14 * k * sp, by - 9 * k * sp), col)
            cv.tri((cx + side * 3 * k, by + 2 * k), (cx + side * 12 * k * sp, by - 3 * k * sp),
                   (cx + side * 9 * k * sp, by + 4 * k * sp), col)


def draw_spikes(cv, v, k, bx, by, rx, ry, spec, front_layer):
    """가시: 몸 둘레 뒤쪽에 방사형으로. 뒤모습에서는 몸 위를 덮는다."""
    if not spec.get('spikes'):
        return
    fb, sx = FB[v], SX[v]
    n = spec['spikes']
    c = hexc(spec['spike_color'])
    d = mix(c, (0, 0, 40), 0.3)
    length = spec.get('spike_len', 4.5) * k
    if front_layer and fb > -0.5:
        return
    if not front_layer and fb <= -0.5:
        return
    # 가시가 나는 각도 범위 (화면 각도, 위 = -90°)
    if fb >= 0.9:
        a0, a1 = -170, -10       # 앞: 머리 뒤 위쪽 테두리
    elif fb > 0:
        a0, a1 = -200, -40       # 앞옆: 왼쪽 위
    elif fb == 0:
        a0, a1 = -215, -60       # 옆: 등(왼쪽 위)
    else:
        a0, a1 = -200, 20        # 뒤옆 · 뒤: 몸 전체
    for i in range(n):
        a = math.radians(a0 + (a1 - a0) * (i + 0.5) / n)
        ex, ey = bx + math.cos(a) * rx * 0.85, by + math.sin(a) * ry * 0.85
        tx, ty = bx + math.cos(a) * (rx + length), by + math.sin(a) * (ry + length)
        px, py = -math.sin(a) * 1.8 * k, math.cos(a) * 1.8 * k
        cv.tri((ex + px, ey + py), (ex - px, ey - py), (tx, ty), c if i % 2 == 0 else d)


def draw_creature(v, spec, s):
    cv = Canvas(s)
    k = s / 32.0
    sx, fb = SX[v], FB[v]
    cx = s / 2 - sx * 1.5 * k
    gy = s - 2 * k
    body = pal3(spec['body'])
    belly = pal3(spec.get('belly', spec['body']))
    bw = spec.get('body_w', 1.0)

    # 뒤쪽 층
    draw_wings(cv, v, k, cx, gy, spec, front_layer=False)
    draw_tail(cv, v, k, cx, gy, spec, front_layer=False)

    # 다리
    leg = body[1]
    spread = (4.5 - sx * 2.0) * k
    for side in (-1, 1):
        lx = cx + side * spread + sx * 1.5 * k
        cv.rect(lx - 1.5 * k, gy - 4 * k, 3 * k, 4 * k, leg)

    # 몸
    brx, bry = (7.5 + 1.5 * sx) * k * bw, 7.0 * k * bw
    bx, by = cx - sx * 1.5 * k, gy - 8.5 * k
    draw_spikes(cv, v, k, bx, by - 3 * k, brx + 1 * k, bry + 4 * k, spec, front_layer=False)
    cv.ellipse(bx, by, brx, bry, body)
    if fb > 0:  # 배
        cv.ellipse(bx + sx * 3 * k, by + 1.5 * k, brx * 0.55 * (1 - sx * 0.35), bry * 0.65, belly)

    # 머리
    hx, hy = cx + sx * 5.5 * k, gy - 17.5 * k
    hr = spec.get('head_r', 6.2) * k
    cv.ellipse(hx, hy, hr, hr * 0.92, body)
    if spec.get('snout') and sx > 0:
        cv.ellipse(hx + hr * 0.75 * sx, hy + 1.5 * k, hr * 0.55, hr * 0.42, body)
    if spec.get('nose') and fb > 0.3:
        cv.ellipse(hx + sx * 3 * k, hy + 2.5 * k, 1.6 * k, 1.2 * k, (hexc(spec['nose']),) * 3, shade=False)

    # 뿔 · 볏
    if spec.get('horns'):
        hc = hexc(spec['horns'])
        for side in ((-1, 1) if sx < 0.9 else (1,)):
            ox = hx + side * 3 * k * (1 - sx * 0.6) - sx * 1 * k
            cv.tri((ox - 1.3 * k, hy - hr * 0.6), (ox + 1.3 * k, hy - hr * 0.6), (ox + side * 1.2 * k - sx * 2 * k, hy - hr - 4 * k), hc)
    if spec.get('crest'):
        cc = hexc(spec['crest'])
        for i in range(3):
            ox = hx - 2 * k + i * 2.2 * k - sx * 2 * k
            cv.tri((ox - 1.2 * k, hy - hr * 0.7), (ox + 1.2 * k, hy - hr * 0.7), (ox - 1.5 * k, hy - hr - (3 - abs(i - 1)) * 1.6 * k), cc)

    # 머리 위 불꽃 (불 계열)
    if spec.get('flame'):
        draw_flame(cv, hx - sx * 1.5 * k, hy - hr - 1.5 * k, k, spec['flame'], spec.get('flame_big', 1.0) * 0.9)

    # 눈 (앞쪽이 보일 때만)
    eye, white = hexc(spec.get('eye', '#111827')), hexc('#ffffff')
    if fb >= 0:
        if v == 0:
            eyes = [(hx - 2.6 * k, 1.0), (hx + 2.6 * k, 1.0)]
        elif v == 1:
            eyes = [(hx + 0.2 * k, 0.75), (hx + 3.6 * k, 1.0)]
        else:
            eyes = [(hx + 3.2 * k, 1.0)]
        for ex, sc in eyes:
            ey = hy - 0.5 * k
            cv.rect(ex - 1 * k * sc, ey - 1.5 * k, max(1, 2 * k * sc), 3 * k, eye)
            cv.put(ex - 0.5 * k * sc, ey - 1.2 * k, white)
    elif v == 3:  # 뒤옆: 볼 끝만
        cv.put(hx + hr - 1, hy, mix(body[0], (0, 0, 0), 0.4))

    # 무늬
    if spec.get('stripes'):
        sc = hexc(spec['stripes'])
        for i in range(3):
            yy = by - 3 * k + i * 2.5 * k
            cv.rect(bx - brx * 0.5 + (0 if fb >= 0 else 0), yy, brx * (1.0 if fb < 0 else 0.5), max(1, k * 0.8), sc)
    if spec.get('drips'):
        dc = hexc(spec['drips'])
        for i in range(4):
            xx = bx - brx * 0.6 + i * brx * 0.4
            cv.rect(xx, by + bry * 0.3, max(1, k), (2 + i % 2 * 2) * k, dc)
    if spec.get('facets'):
        fc = hexc(spec['facets'])
        cv.tri((bx - 2 * k, by - 3 * k), (bx + 2 * k, by - 3 * k), (bx, by - 7 * k), fc)
        cv.tri((hx - 1.5 * k, hy - 2 * k), (hx + 1.5 * k, hy - 2 * k), (hx, hy - 5 * k), fc)

    # 앞쪽 층
    draw_spikes(cv, v, k, bx, by - 3 * k, brx + 1 * k, bry + 4 * k, spec, front_layer=True)
    draw_tail(cv, v, k, cx, gy, spec, front_layer=True)
    draw_wings(cv, v, k, cx, gy, spec, front_layer=True)

    cv.outline(hexc(spec.get('outline', '#1b1b24')))
    return cv.image()


# ---------- 형태별 모양 (data/monsters.js의 id와 같게) ----------
FLAME = ['#f97316', '#facc15', '#fff7cc']
BLUE_FLAME = ['#2563eb', '#38bdf8', '#e0f2fe']
SPECS = {
    # 지크 계열: 불꽃 꼬리 도마뱀
    'zik':          dict(size=32, body='#4a3f45', belly='#8a6f5e', snout=True, flame=FLAME, tail_w=2.0, stripes='#f97316'),
    'flareback':    dict(size=32, body='#5a4048', belly='#9a7a62', snout=True, flame=FLAME, wings='#f59e0b', stripes='#fb923c'),
    'volcano':      dict(size=48, body='#8b3a1e', belly='#d8a06a', snout=True, flame=['#dc2626', '#f97316', '#fde68a'],
                         flame_big=1.4, horns='#3f3f46', body_w=1.1, tail_w=2.6),
    'corona_drake': dict(size=48, body='#ea7a1f', belly='#fde68a', snout=True, flame=['#f59e0b', '#fde047', '#ffffff'],
                         flame_big=1.5, wings='#fbbf24', wing_span=1.15, crest='#fef08a', horns='#fde68a'),
    'bluefuse':     dict(size=48, body='#3b6fb6', belly='#cbd5e1', snout=True, flame=BLUE_FLAME, flame_big=1.3,
                         stripes='#94a3b8', horns='#64748b'),
    'thermal_run':  dict(size=48, body='#b91c1c', belly='#fca5a5', snout=True, flame=['#7f1d1d', '#ef4444', '#fecaca'],
                         flame_big=1.3, drips='#450a0a', body_w=1.05),
    # 프로스 계열: 얼음 가시 고슴도치
    'fros':         dict(size=32, body='#9bd4ee', belly='#eef8fc', nose='#1e3a5f', spikes=9, spike_color='#e0f7ff',
                         head_r=6.0, crystal_tail=None),
    'crispine':     dict(size=32, body='#6cc0e6', belly='#e6f6fc', nose='#1e3a5f', spikes=12, spike_color='#d6f3ff', spike_len=5.5),
    'glacia':       dict(size=48, body='#3f9fd0', belly='#d6f0fb', nose='#0f2a44', spikes=14, spike_color='#c8ecff',
                         spike_len=6.0, body_w=1.1, horns='#e0f7ff'),
    'aurora_spine': dict(size=48, body='#5fc8e0', belly='#f0fbff', nose='#0f2a44', spikes=14, spike_color='#a5f3fc',
                         spike_len=6.0, wings='#c4b5fd', wing_span=1.1, crest='#f0abfc'),
    'prismatic':    dict(size=48, body='#c7d2fe', belly='#ffffff', nose='#312e81', spikes=10, spike_color='#f5f3ff',
                         spike_len=6.5, facets='#a5b4fc', wings='#e0e7ff', wing_span=0.9),
    'black_ice':    dict(size=48, body='#334155', belly='#64748b', nose='#0b1220', spikes=14, spike_color='#1e293b',
                         spike_len=6.5, eye='#ef4444', drips='#0f172a'),
}


def make_sheet(fid):
    spec = SPECS[fid]
    s = spec['size']
    sheet = Image.new('RGBA', (s * 5, s), (0, 0, 0, 0))
    for v in range(5):
        sheet.paste(draw_creature(v, spec, s), (v * s, 0))
    return sheet


def main(ids):
    os.makedirs(OUT, exist_ok=True)
    sheets = []
    for fid in ids:
        sh = make_sheet(fid)
        sh.save(os.path.join(OUT, fid + '.png'))
        sheets.append((fid, sh))
    # 미리보기: 5장 + 뒤집은 3장 = 8방향, 6배 확대
    z, pad = 4, 6
    rows = []
    for fid, sh in sheets:
        s = sh.height
        frames = [sh.crop((v * s, 0, v * s + s, s)) for v in range(5)]
        mirrored = [frames[v].transpose(Image.FLIP_LEFT_RIGHT) for v in (1, 2, 3)]
        eight = [frames[0], frames[1], frames[2], frames[3], frames[4], mirrored[2], mirrored[1], mirrored[0]]
        rows.append(eight)
    cell = 48 * z + pad
    prev = Image.new('RGBA', (cell * 8 + pad, cell * len(rows) + pad), (40, 44, 56, 255))
    for r, eight in enumerate(rows):
        for c, im in enumerate(eight):
            big = im.resize((im.width * z, im.height * z), Image.NEAREST)
            prev.paste(big, (pad + c * cell + (48 * z - big.width) // 2, pad + r * cell + (48 * z - big.height)), big)
    prev.save(os.path.join(OUT, 'preview.png'))
    print('시트', len(sheets), '장 →', OUT)


if __name__ == '__main__':
    main(sys.argv[1:] or list(SPECS.keys()))
