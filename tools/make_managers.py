"""매니저 보스 도트(48×48, 가로 4칸: 0 서기 · 1 걸음 · 2 힘 모으기 · 3 공격) + 같이 나오는 나체 · 오가(24×24).
팬 단체 그림(assets/ref/fans_clean.webp)과 매니저 프로필 썸네일(assets/ref/manager_avatars.png)을 보고 특징만 따서
도형(타원 · 다각형)으로 새로 그린다. 그림을 베끼거나 줄여 쓰지 않는다.
면은 위 왼쪽에서 빛: 타원마다 오른쪽 아래는 한 단계 어둡게, 왼쪽 위는 한 단계 밝게. 바깥은 1px 검은 외곽선.
python tools/make_managers.py"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SP = os.path.join(ROOT, 'assets', 'sprites')
K = (28, 25, 23)
WHITE = (250, 250, 249)


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


class Pix:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.c = [[None] * w for _ in range(h)]
        self.line = set()  # 안쪽 선(외곽선 계산에서 그림으로 친다)

    def put(self, x, y, col):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h and col is not None:
            self.c[y][x] = col

    def ell(self, cx, cy, rx, ry, col, dark=None, light=None, shade=0.5, hl=0.95):
        for y in range(self.h):
            for x in range(self.w):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1:
                    c = col
                    # 둥근 그늘: 빛 쪽(왼쪽 위)으로 옮긴 원 밖은 어둡게, 왼쪽 위 작은 원 안은 밝게
                    if dark and (dx + 0.32) ** 2 + (dy + 0.38) ** 2 > (0.62 + shade) ** 2:
                        c = dark
                    elif light and (dx + 0.42) ** 2 + (dy + 0.5) ** 2 < (0.28 * hl) ** 2:
                        c = light
                    self.c[y][x] = c

    def rect(self, x0, y0, x1, y1, col):
        for y in range(int(y0), int(y1)):
            for x in range(int(x0), int(x1)):
                self.put(x, y, col)

    def poly(self, pts, col):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            xs = []
            n = len(pts)
            for i in range(n):
                (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % n]
                if (y1 <= y + 0.5 < y2) or (y2 <= y + 0.5 < y1):
                    xs.append(x1 + (y + 0.5 - y1) * (x2 - x1) / (y2 - y1))
            xs.sort()
            for a, b in zip(xs[::2], xs[1::2]):
                for x in range(int(round(a)), int(round(b))):
                    self.put(x, y, col)

    def ink(self, pts, col=K):
        for x, y in pts:
            self.put(x, y, col)
            self.line.add((int(x), int(y)))

    def outline(self):
        out = [row[:] for row in self.c]
        for y in range(self.h):
            for x in range(self.w):
                if self.c[y][x] is not None:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h and self.c[ny][nx] is not None and self.c[ny][nx] != K:
                        out[y][x] = K
                        break
        self.c = out

    def img(self):
        im = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        for y in range(self.h):
            for x in range(self.w):
                if self.c[y][x] is not None:
                    im.putpixel((x, y), self.c[y][x] + (255,))
        return im


def pose_off(f):
    """칸마다: 몸 위아래(bob), 납작(squash: 몸 폭 +, 키 -), 발 벌림."""
    return [dict(bob=0, sq=0, step=0), dict(bob=1, sq=0, step=1), dict(bob=2, sq=1, step=0), dict(bob=-2, sq=-1, step=0)][f]


def eyes_dot(p, cx, cy, gap, h=2):
    for sx in (-1, 1):
        p.rect(cx + sx * gap - 1, cy, cx + sx * gap + 1, cy + h, K)
        p.put(cx + sx * gap - 1, cy, WHITE)


# ---------- 너굴: 너구리 귀 · 까만 단발 · 회갈색 얼굴 · 졸린 눈 · 줄무늬 꼬리 ----------
def neogul(f):
    o = pose_off(f); p = Pix(48, 48)
    hair, hair_d, hair_l = hexc('#1f1d24'), hexc('#121016'), hexc('#3b3745')
    skin, skin_d = hexc('#8a7a72'), hexc('#6b5d57')
    cloth, cloth_d = hexc('#e9b48a'), hexc('#c98d63')
    tail, tail_d = hexc('#9ca3af'), hexc('#3f3f46')
    b = o['bob']
    # 꼬리(오른쪽 뒤, 줄무늬)
    for i in range(10):
        x, y = 34 + i * 1.1, 38 - i * 1.3 + (1 if f == 3 else 0)
        p.ell(x, y + b, 3.2, 3.2, tail if (i // 2) % 2 == 0 else tail_d)
    # 몸 · 발
    w = 9 + o['sq']
    p.ell(24, 39 + b, w, 6 - o['sq'] * 0.5, cloth, cloth_d)
    for sx in (-1, 1):
        lift = 1 if o['step'] and sx > 0 else 0
        p.ell(24 + sx * 5, 45 - lift, 3, 2, hexc('#57534e'))
    # 팔(공격: 앞으로 뻗음)
    if f == 3:
        p.ell(34, 34 + b, 5, 2.5, skin, skin_d)
    else:
        p.ell(15, 38 + b, 2.5, 3, skin, skin_d); p.ell(33, 38 + b, 2.5, 3, skin, skin_d)
    # 머리: 귀 → 머리카락 → 얼굴 → 앞머리
    hy = 20 + b
    for sx in (-1, 1):
        p.ell(24 + sx * 11, hy - 11, 5, 5, hair, hair_d, hair_l)
        p.ell(24 + sx * 11, hy - 10.5, 2.5, 2.5, hexc('#6b6470'))
    p.ell(24, hy, 15 + o['sq'], 13 - o['sq'] * 0.5, hair, hair_d, hair_l)
    p.ell(24, hy + 3, 10.5, 8, skin, skin_d)
    # 앞머리(톱니)
    for x in range(14, 35):
        p.rect(x, hy - 7, x + 1, hy - 3 + (x % 3 == 0), hair)
    # 눈: 반쯤 감은 눈(검은 띠 + 흰 점), 공격 칸은 번쩍
    for sx in (-1, 1):
        ex = 24 + sx * 5
        p.rect(ex - 3, hy + 1, ex + 3, hy + 3, K)
        p.put(ex - 1 if sx < 0 else ex, hy + 1, (254, 240, 138) if f >= 2 else WHITE)
    # 입: 씩 웃음
    p.ink([(22, hy + 7), (23, hy + 8), (24, hy + 8), (25, hy + 8), (26, hy + 7)])
    p.put(18, hy + 6, hexc('#a1887f')); p.put(30, hy + 6, hexc('#a1887f'))
    p.outline(); return p.img()


# ---------- 차세인: 흰 여우 탈(분홍 귀 속 · 붉은 눈매) · 긴 까만 머리 · 까만 옷 ----------
def chasein(f):
    o = pose_off(f); p = Pix(48, 48)
    hair, hair_d, hair_l = hexc('#18161c'), hexc('#0c0b0e'), hexc('#34303c')
    mask, mask_d = hexc('#f5f5f4'), hexc('#d6d3d1')
    pink, red = hexc('#f9a8d4'), hexc('#dc2626')
    b = o['bob']
    # 긴 머리 뒤판 + 몸(까만 옷, 아래로 퍼짐)
    p.poly([(12, 16 + b), (36, 16 + b), (38 + o['sq'], 44), (10 - o['sq'], 44)], hair)
    p.poly([(16, 28 + b), (32, 28 + b), (35, 45), (13, 45)], hexc('#26232b'))
    p.rect(16, 42, 33, 45, hexc('#1a181e'))
    for sx in (-1, 1):  # 발(걸음 칸은 한쪽 들기)
        p.ell(24 + sx * 5, 46 - (1 if o['step'] and sx < 0 else 0), 3, 1.5, hexc('#0c0b0e'))
    # 손(공격: 소매에서 앞으로 부채질하듯)
    if f == 3:
        p.ell(36, 32 + b, 3, 2.5, hexc('#fde2cf'), hexc('#f5c4a8'))
        for i in range(4):
            p.put(39 + i, 30 + b - i, red)
    # 머리 뒤 둥근 판
    p.ell(24, 17 + b, 13, 12, hair, hair_d, hair_l)
    # 탈: 여우 귀 → 얼굴 판
    my = 17 + b
    for sx in (-1, 1):
        p.poly([(24 + sx * 4, my - 8), (24 + sx * 11, my - 17), (24 + sx * 11, my - 5)], mask)
        p.poly([(24 + sx * 6, my - 8), (24 + sx * 10, my - 14), (24 + sx * 10, my - 7)], pink)
    p.ell(24, my, 10 + o['sq'] * 0.5, 11, mask, mask_d, shade=0.62)
    # 탈 무늬: 붉은 눈매(가늘게 치켜 올라감), 코 · 입
    for sx in (-1, 1):
        for i in range(4):
            p.put(24 + sx * (3 + i), my - 1 - (i // 2), red if f < 2 else hexc('#991b1b'))
        p.put(24 + sx * 4, my, K)
    p.rect(23, my + 4, 25, my + 5, K)
    p.ink([(21, my + 7), (22, my + 8), (23, my + 7), (25, my + 7), (26, my + 8), (27, my + 7)])
    p.put(17, my + 3, pink); p.put(31, my + 3, pink)
    # 얼굴 옆 머리카락 가닥
    for sx in (-1, 1):
        p.rect(24 + sx * 11 - (1 if sx > 0 else 0), my - 4, 24 + sx * 11 + (1 if sx < 0 else 0) + 1, my + 12, hair)
    p.outline(); return p.img()


# ---------- 주황문어: 주황 귤빛 문어 · 꼭지 잎 · 점 눈 · 볼 · 물결 다리 ----------
def jumun(f):
    o = pose_off(f); p = Pix(48, 48)
    org, org_d, org_l = hexc('#f59e5b'), hexc('#d9733a'), hexc('#fcc799')
    leaf, leaf_d = hexc('#4ade80'), hexc('#15803d')
    b = o['bob']
    # 다리 6개(걸음 칸은 물결이 반대로)
    for i in range(6):
        x = 9 + i * 6
        wave = ((i + (1 if o['step'] else 0) + (f == 3)) % 2) * 2
        reach = 3 if f == 3 else 0
        p.ell(x + (i - 2.5) * reach * 0.4, 40 + wave + b * 0.5, 4, 5 - (1 if f == 2 else 0), org, org_d)
        p.put(x - 1 + (i - 2.5) * reach * 0.4, 42 + wave, org_l)
    # 머리(크고 둥근 몸)
    p.ell(24, 24 + b, 17 + o['sq'] * 1.5, 15 - o['sq'], org, org_d, org_l, shade=0.55)
    # 꼭지 · 잎
    hy = 9 + b - (1 if f == 3 else 0)
    p.rect(23, hy - 1, 26, hy + 2, leaf_d)
    p.poly([(25, hy), (33, hy - 5), (36, hy - 1), (29, hy + 2)], leaf)
    p.poly([(23, hy), (16, hy - 4), (14, hy), (20, hy + 2)], leaf)
    p.ink([(27, hy - 1), (30, hy - 3), (33, hy - 2)], leaf_d)
    # 귤 껍질 점
    for (x, y) in [(15, 18), (31, 16), (35, 24), (12, 27), (19, 13)]:
        p.put(x, y + b, org_l)
    # 얼굴
    ey = 25 + b
    eyes_dot(p, 24, ey, 5, 3 if f != 2 else 1)
    p.rect(14, ey + 4, 17, ey + 5, hexc('#f472b6')); p.rect(31, ey + 4, 34, ey + 5, hexc('#f472b6'))
    if f == 3:  # 먹물 뿜기: 동그란 입
        p.ell(24, ey + 6, 2, 2, K)
    else:
        p.ink([(23, ey + 5), (24, ey + 6), (25, ey + 5)])
    p.outline(); return p.img()


# ---------- 이노랑: 노란 하마 · 큰 주둥이 · 작은 귀 · 노란 후드 ----------
def inorang(f):
    o = pose_off(f); p = Pix(48, 48)
    yel, yel_d, yel_l = hexc('#fcd977'), hexc('#e0b54a'), hexc('#fff1b8')
    hood, hood_d = hexc('#f6c35c'), hexc('#d69a32')
    b = o['bob']
    # 몸(후드) · 다리
    p.ell(24, 37 + b, 13 + o['sq'], 9 - o['sq'] * 0.5, hood, hood_d)
    p.rect(19, 30 + b, 29, 33 + b, hood_d)  # 후드 끈 자리
    p.put(22, 33 + b, WHITE); p.put(26, 33 + b, WHITE)
    for sx in (-1, 1):
        lift = 1 if o['step'] and sx > 0 else 0
        p.ell(24 + sx * 7, 45 - lift, 4, 2.2, yel, yel_d)
        p.put(24 + sx * 7 - 1, 45 - lift, yel_d); p.put(24 + sx * 7 + 1, 45 - lift, yel_d)
    # 팔
    if f == 3:
        p.ell(38, 30 + b, 4, 3, yel, yel_d)  # 주먹 앞으로
    else:
        p.ell(11, 37 + b, 3, 4, hood, hood_d); p.ell(37, 37 + b, 3, 4, hood, hood_d)
    # 머리 뒤 · 귀
    hy = 16 + b
    for sx in (-1, 1):
        p.ell(24 + sx * 9, hy - 9, 3, 3, yel, yel_d)
        p.put(24 + sx * 9, hy - 9, hexc('#f0a3a3'))
    p.ell(24, hy - 1, 12, 9, yel, yel_d, yel_l)
    # 큰 주둥이(아래로 넓게) — 공격 칸은 입을 크게 벌림
    p.ell(24, hy + 8, 15 + o['sq'], 7.5, yel, yel_d, yel_l, shade=0.6)
    if f == 3:
        p.ell(24, hy + 11, 8, 3, hexc('#7f1d1d')); p.rect(19, hy + 9, 21, hy + 11, WHITE); p.rect(27, hy + 9, 29, hy + 11, WHITE)
    else:
        p.ink([(19, hy + 11), (20, hy + 12), (28, hy + 12), (29, hy + 11)] + [(x, hy + 12) for x in range(21, 28)])
    # 콧구멍 · 눈 · 볼
    p.rect(17, hy + 5, 19, hy + 7, yel_d); p.rect(29, hy + 5, 31, hy + 7, yel_d)
    eyes_dot(p, 24, hy - 3, 4, 2 if f != 2 else 1)
    p.rect(13, hy + 2, 16, hy + 3, hexc('#f9a8a8')); p.rect(32, hy + 2, 35, hy + 3, hexc('#f9a8a8'))
    p.outline(); return p.img()


# ---------- 비디피아: 흰 바탕 · 검은 선 낙서체 남자 얼굴(프로필 썸네일 assets/ref/vidipia_ref.png) ----------
# 부스스한 곱슬 머리(흰 머리에 검은 선), 굵은 앞머리 선, 붙어 있는 동그란 큰 눈(검은 눈동자 + 비스듬한 흰 반사), 오른쪽 귀, 메롱
def bdpia(f):
    o = pose_off(f); p = Pix(48, 48)
    wht, wht_d, wht_l = hexc('#f4f5f7'), hexc('#d9dce1'), WHITE
    b = o['bob']
    # 몸: 흰 티 · 검은 선, 발
    p.ell(24, 41 + b * 0.5, 8 + o['sq'], 4.5, wht, wht_d)
    p.ink([(24, 38 + b), (24, 39 + b)])  # 티 가운데 선
    for sx in (-1, 1):
        p.ell(24 + sx * 4, 45.5 - (1 if o['step'] and sx < 0 else 0), 2.5, 1.5, wht, wht_d)
    if f == 3:  # 공격: 오른팔을 들어 손가락질
        p.ell(35, 36 + b, 3, 2, wht, wht_d); p.ink([(38, 35 + b), (39, 34 + b)])
    hy = 20 + b
    # 귀(오른쪽) — 머리보다 먼저(얼굴이 덮는다)
    p.ell(39 + o['sq'], hy + 4, 3.2, 4, wht, wht_d)
    # 머리 · 얼굴(한 덩어리, 아래가 조금 넓은 얼굴)
    p.ell(23, hy + 1, 16 + o['sq'], 14 - o['sq'] * 0.5, wht, wht_d, wht_l, shade=0.66)
    # 부스스한 머리: 위쪽에 겹친 둥근 덩이들(외곽선이 울퉁불퉁해진다)
    for (x, y, r) in [(10, hy - 6, 4.5), (15, hy - 10, 5), (22, hy - 12, 5.2), (29, hy - 11, 5), (35, hy - 7, 4.5), (8, hy - 1, 3.5)]:
        p.ell(x, y + (1 if f == 3 and x > 20 else 0), r, r, wht, wht_d)
    p.outline()  # 여기까지 바깥 외곽선, 아래는 안쪽 선
    # 귀 안 선
    p.ink([(40, hy + 3), (40, hy + 4), (39, hy + 5)])
    # 머리 덩이 사이 곱슬 선
    for pts in [[(13, hy - 7), (14, hy - 8), (16, hy - 8)], [(20, hy - 9), (22, hy - 10), (24, hy - 9)], [(28, hy - 8), (30, hy - 9), (31, hy - 8)], [(34, hy - 4), (35, hy - 5)]]:
        p.ink(pts)
    # 굵은 앞머리 선(2줄, 물결) + 이마로 내려온 곱슬 두 가닥
    for x in range(9, 37):
        y = hy - 3 + (1 if x % 6 in (2, 3) else 0)
        p.ink([(x, y), (x, y + 1)] if 13 <= x <= 33 else [(x, y)])
    p.ink([(17, hy - 1), (18, hy), (17, hy + 1), (16, hy)])
    p.ink([(27, hy - 1), (28, hy), (29, hy - 1)])
    # 큰 눈 두 개(붙어 있음): 검은 테 → 검은 눈동자 → 비스듬한 흰 반사
    pe = 1 if f == 2 else 0
    for k, ex in enumerate((19, 27)):
        ey = hy + 4
        p.ell(ex, ey, 4.2, 4.2, K)
        p.ell(ex, ey, 3.2, 3.2, WHITE)
        p.ell(ex + (pe if k == 0 else -pe), ey + 0.5, 2.6, 2.6, K)
        p.put(ex - 1 + (pe if k == 0 else -pe), ey - 1, WHITE); p.put(ex + (pe if k == 0 else -pe), ey - 2, WHITE)
    # 입: 왼쪽 짧은 선 + 가운데 메롱(분홍 혀, 가운데 선)
    p.ink([(12, hy + 10), (13, hy + 11), (14, hy + 11), (15, hy + 11)])
    p.ink([(x, hy + 11) for x in range(20, 27)])
    tl = 4 if f == 3 else 3
    p.rect(21, hy + 12, 26, hy + 12 + tl, hexc('#f9a8d4'))
    p.ink([(20, hy + 12 + y) for y in range(tl)] + [(26, hy + 12 + y) for y in range(tl)] + [(x, hy + 12 + tl) for x in range(21, 26)])
    p.ink([(23, hy + 13), (23, hy + 12 + tl - 1)])
    p.put(23, hy + 14, hexc('#f472b6'))
    return p.img()


# ---------- 나체: 회색 · 민트 상자 로봇(안테나 · 네모 얼굴판 · 가슴 칸 · 집게손) 24×24 ----------
def nache():
    p = Pix(24, 24)
    g, g_d, g_l = hexc('#8fb3aa'), hexc('#5f8079'), hexc('#c4ddd6')
    dk = hexc('#3d524d')
    p.rect(11, 1, 13, 4, dk); p.rect(10, 0, 14, 2, hexc('#f87171'))  # 안테나
    p.rect(6, 4, 18, 11, g); p.rect(6, 4, 18, 5, g_l); p.rect(16, 5, 18, 11, g_d)  # 머리
    p.rect(8, 6, 16, 9, dk); p.rect(9, 7, 11, 8, hexc('#a7f3d0')); p.rect(13, 7, 15, 8, hexc('#a7f3d0'))  # 얼굴판 · 눈
    p.rect(7, 12, 17, 19, g); p.rect(15, 12, 17, 19, g_d); p.rect(7, 12, 17, 13, g_l)  # 몸
    p.rect(9, 14, 15, 18, dk); p.rect(10, 15, 11, 17, g_l); p.rect(13, 15, 14, 17, g_l)  # 가슴 칸
    p.rect(3, 13, 6, 15, g_d); p.rect(2, 15, 4, 17, dk); p.rect(18, 13, 21, 15, g_d); p.rect(20, 15, 22, 17, dk)  # 팔 · 집게
    p.rect(8, 19, 11, 23, dk); p.rect(13, 19, 16, 23, dk)  # 다리
    p.outline(); return p.img()


# ---------- 오가: 초록 악어 · 검은 선글라스 · 등 가시 · 이빨 웃음 24×24 ----------
def oga():
    p = Pix(24, 24)
    g, g_d, g_l = hexc('#34c759'), hexc('#1f8f3d'), hexc('#7ee39a')
    for i in range(5):  # 등 가시
        p.poly([(14 + i * 2, 6 + i * 2), (17 + i * 2, 5 + i * 2), (16 + i * 2, 9 + i * 2)], g_d)
    p.ell(13, 15, 7, 7, g, g_d, g_l)  # 몸
    p.ell(9, 8, 8, 4.5, g, g_d, g_l)  # 긴 주둥이 · 머리
    p.rect(2, 4, 13, 7, K); p.rect(3, 5, 6, 6, hexc('#57534e')); p.rect(8, 5, 11, 6, hexc('#57534e'))  # 선글라스
    for x in range(3, 15, 2):
        p.put(x, 11, WHITE)  # 이빨
    p.ink([(x, 10) for x in range(2, 15)])
    p.ell(8, 20, 2.5, 2, g, g_d); p.ell(17, 20, 2.5, 2, g, g_d)  # 발
    p.ell(21, 17, 3, 2, g, g_d)  # 꼬리
    p.outline(); return p.img()


BOSSES = {'boss_neogul': neogul, 'boss_chasein': chasein, 'boss_jumun': jumun, 'boss_inorang': inorang, 'boss_bdpia': bdpia}


# sprite-gen pixel-draw로 다시 그린 것은 tools/pixeldraw/<이름>.grid.txt가 원본이다. 여기서 덮어쓰지 않는다.
PD = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pixeldraw')


# pixelcore로 참고 그림에서 다시 렌더한 것(tools/pixelcore/managers.js → cut.py)도 덮어쓰지 않는다
PIXELCORE = {'boss_neogul', 'boss_jumun', 'boss_inorang', 'notif_popup', 'typo_bug'}


def drawn(name):
    return name in PIXELCORE or os.path.exists(os.path.join(PD, name + '.grid.txt'))


def main():
    for name, fn in BOSSES.items():
        if drawn(name):
            continue
        sheet = Image.new('RGBA', (48 * 4, 48), (0, 0, 0, 0))
        for f in range(4):
            sheet.alpha_composite(fn(f), (f * 48, 0))
        sheet.save(os.path.join(SP, name + '.png'))
    if not drawn('notif_popup'):
        nache().save(os.path.join(SP, 'notif_popup.png'))
    if not drawn('typo_bug'):
        oga().save(os.path.join(SP, 'typo_bug.png'))
    print('ok', list(BOSSES))


if __name__ == '__main__':
    main()
