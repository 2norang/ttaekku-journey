"""팬 캐릭터 9명을 직접 그린 24×24 도트 (자동 축소로는 알아보기 어려워서).
지니 · 비옹 · 주문 · 차세인 · 너굴 · 나체 · 오가 · 노랑 · 감자깡
python tools/make_fan_hand.py → assets/sprites/<적 id>.png, assets/sprites/fans_hand_preview.png

주의: 지니(blank_ghost) · 오가(typo_bug) · 감자깡(ink_blot)은 tools/pixelcore/fans.js 그림으로 바뀌었다. main을 돌리면 덮어쓴다.
"""
import os
from PIL import Image

N = 24
P = {
    'line': (16, 12, 14), 'white': (250, 248, 246), 'white_d': (214, 208, 214), 'pink': (244, 150, 180), 'pink_d': (214, 100, 140),
    'blush': (240, 150, 150), 'dark': (40, 32, 36), 'gray': (150, 150, 160), 'gray_d': (96, 96, 108),
    'black': (30, 28, 34), 'black_l': (64, 60, 70), 'gold': (250, 204, 21), 'gold_d': (202, 138, 4),
    'orange': (246, 140, 80), 'orange_d': (214, 100, 52), 'leaf': (74, 170, 70), 'leaf_d': (40, 120, 50),
    'r_hair': (20, 18, 22), 'r_hair_l': (64, 58, 68), 'r_face': (140, 122, 118), 'r_mask': (92, 78, 78),
    'skin': (240, 196, 160), 'skin_d': (206, 156, 120),
    't_dark': (52, 46, 50), 't_light': (150, 142, 150),
    'm_hi': (200, 236, 220), 'm': (150, 208, 186), 'm_d': (80, 138, 128), 'm_dd': (44, 70, 70), 'm_foot': (46, 58, 58),
    'green': (52, 190, 80), 'green_d': (28, 130, 56), 'green_l': (120, 224, 130),
    'yellow': (252, 226, 130), 'yellow_d': (222, 184, 80), 'hood_y': (240, 196, 90), 'hood_yd': (196, 150, 56),
    'shirt': (246, 160, 60), 'shirt_d': (206, 120, 36), 'purple': (110, 96, 170), 'purple_d': (76, 66, 124),
    'hair_b': (96, 76, 64), 'hair_bd': (64, 50, 42),
}


class Cv:
    def __init__(self):
        self.im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
        self.px = self.im.load()

    def put(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < N and 0 <= y < N:
            self.px[x, y] = P[c] + (255,)

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.put(x, y, c)

    def ell(self, cx, cy, rx, ry, c):
        for y in range(N):
            for x in range(N):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1:
                    self.put(x, y, c)

    def tri(self, pts, c):
        (ax, ay), (bx, by), (cx, cy) = pts
        def side(px, py, x1, y1, x2, y2):
            return (px - x2) * (y1 - y2) - (x1 - x2) * (py - y2)
        for y in range(N):
            for x in range(N):
                p = (x + 0.5, y + 0.5)
                d = (side(*p, ax, ay, bx, by), side(*p, bx, by, cx, cy), side(*p, cx, cy, ax, ay))
                if not (any(v < 0 for v in d) and any(v > 0 for v in d)):
                    self.put(x, y, c)

    def outline(self):
        src = self.im.copy().load()
        for y in range(N):
            for x in range(N):
                if src[x, y][3]:
                    continue
                if any(0 <= x + a < N and 0 <= y + b < N and src[x + a, y + b][3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    self.px[x, y] = P['line'] + (255,)
        return self.im


def jini():   # 지니: 하얀 유령, 머리에 분홍 꽃, 질끈 감은 눈
    c = Cv()
    c.ell(12, 11, 8, 7.5, 'white')
    c.rect(5, 12, 18, 19, 'white')
    for x in (6, 10, 14, 18): c.ell(x, 20, 2, 1.6, 'white')
    c.rect(15, 13, 18, 19, 'white_d'); c.ell(18, 20, 2, 1.6, 'white_d')
    c.ell(3.5, 15, 1.6, 1.4, 'white'); c.ell(20.5, 15, 1.6, 1.4, 'white_d')
    for dx, dy in ((0, -2), (2, 0), (0, 2), (-2, 0)): c.ell(17 + dx, 5 + dy, 1.7, 1.7, 'pink')
    c.put(17, 5, 'pink_d')
    c.put(8, 9, 'dark'); c.put(9, 10, 'dark'); c.put(8, 11, 'dark')       # >
    c.put(15, 9, 'dark'); c.put(14, 10, 'dark'); c.put(15, 11, 'dark')    # <
    c.put(7, 13, 'blush'); c.put(16, 13, 'blush')
    c.rect(11, 13, 12, 14, 'dark')
    return c.outline()


def biong():  # 비옹: 왕관 쓴 검은 망토, 둥근 하얀 탈, 손에 스패너
    c = Cv()
    c.ell(11.5, 9, 6, 5.5, 'black'); c.rect(5.5, 9, 17, 22, 'black')
    c.rect(6, 9, 7, 22, 'black_l')
    c.tri([(5.5, 18), (5.5, 23), (3, 23)], 'black'); c.tri([(17, 18), (17, 23), (20, 23)], 'black')
    c.ell(12, 11.5, 3.6, 4.2, 'white'); c.rect(14, 9, 15, 14, 'white_d')
    c.put(10, 10, 'dark'); c.put(13, 10, 'dark')
    c.rect(11, 13, 12, 13, 'gray_d')
    c.rect(8, 3, 15, 4, 'gold'); c.rect(8, 4, 15, 4, 'gold_d')
    for x in (8, 11, 15): c.rect(x, 1, x, 2, 'gold')
    c.put(12, 2, 'gold')
    c.rect(18, 15, 19, 17, 'black')               # 팔
    c.rect(20, 14, 21, 18, 'gray'); c.put(20, 13, 'gray'); c.put(21, 19, 'gray_d'); c.put(22, 13, 'gray')
    return c.outline()


def jumun():  # 주문: 잎사귀 달린 주황 열매, 동그란 얼굴
    c = Cv()
    c.ell(12, 15, 9.5, 7.5, 'orange')
    c.ell(15.5, 17.5, 5, 4, 'orange_d'); c.ell(12, 14.5, 8, 6, 'orange')
    c.rect(11, 6, 12, 8, 'leaf_d')
    c.tri([(12, 7), (17, 5), (15, 8)], 'leaf'); c.tri([(11, 7), (7, 5), (9, 8)], 'leaf')
    c.put(9, 13, 'dark'); c.put(15, 13, 'dark')
    c.put(7, 15, 'blush'); c.put(17, 15, 'blush')
    c.rect(11, 16, 13, 16, 'orange_d'); c.put(12, 17, 'dark')
    c.put(8, 11, 'white'); c.put(9, 10, 'white')
    return c.outline()


def chasein():  # 차세인: 검은 머리, 하얀 고양이 탈, 검은 옷
    c = Cv()
    c.rect(8, 17, 16, 22, 'black'); c.rect(9, 21, 11, 22, 'black_l'); c.rect(13, 21, 15, 22, 'black_l')
    c.rect(6, 17, 7, 20, 'black'); c.rect(17, 17, 18, 20, 'black')
    c.ell(12, 10, 8, 7.5, 'r_hair')
    c.rect(4.5, 10, 6, 17, 'r_hair'); c.rect(18, 10, 19.5, 17, 'r_hair')
    c.ell(12, 11.5, 5, 5, 'white')
    c.tri([(7.5, 9), (10, 8), (8, 5)], 'white'); c.tri([(14, 8), (16.5, 9), (16, 5)], 'white')
    c.put(8, 7, 'pink'); c.put(15, 7, 'pink')
    c.rect(9, 10, 10, 10, 'dark'); c.rect(14, 10, 15, 10, 'dark')
    c.put(8, 12, 'blush'); c.put(16, 12, 'blush')
    c.put(11, 13, 'dark'); c.put(13, 13, 'dark'); c.put(12, 14, 'dark')   # ω
    c.put(10, 14, 'dark'); c.put(14, 14, 'dark')
    return c.outline()


def neogul():  # 너굴: 검은 단발 + 너구리 귀, 눈가 무늬, 졸린 눈, 줄무늬 꼬리
    c = Cv()
    for i, (x, y) in enumerate([(17, 21), (19, 20), (20, 18), (21, 16), (21, 14)]):
        c.ell(x, y, 1.6, 1.6, 't_dark' if i % 2 == 0 else 't_light')
    c.ell(12, 19.5, 4.5, 3.5, 'skin'); c.rect(9, 21, 10, 22, 'skin_d'); c.rect(13, 21, 14, 22, 'skin_d')
    for ex in (5.5, 18.5):
        c.ell(ex, 4, 2.6, 2.6, 'r_hair'); c.ell(ex, 4.2, 1.1, 1.1, 'r_hair_l')
    c.ell(12, 9.5, 7.5, 6.8, 'r_hair')
    c.rect(4.5, 9, 6, 15, 'r_hair'); c.rect(18, 9, 19.5, 15, 'r_hair')
    c.ell(12, 11.5, 5.2, 3.8, 'r_face')
    c.rect(7, 7, 17, 8, 'r_hair')
    c.ell(12, 10.5, 5, 1.5, 'r_mask')
    c.rect(8, 10, 10, 10, 'white'); c.rect(14, 10, 16, 10, 'white')
    c.rect(8, 9, 10, 9, 'dark'); c.rect(14, 9, 16, 9, 'dark'); c.put(10, 10, 'dark'); c.put(16, 10, 'dark')
    c.put(12, 12, 'dark'); c.rect(11, 14, 13, 14, 'dark'); c.put(14, 13, 'dark')
    return c.outline()


def nache():  # 나체: 민트색 네모 로봇, 하얀 뿔
    c = Cv()
    c.rect(8, 19, 9, 20, 'm_d'); c.rect(14, 19, 15, 20, 'm_d')
    c.rect(7, 21, 10, 22, 'm_foot'); c.rect(13, 21, 16, 22, 'm_foot')
    c.rect(5, 12, 5, 16, 'm_d'); c.rect(4, 17, 6, 17, 'm'); c.put(4, 18, 'm'); c.put(6, 18, 'm')
    c.rect(18, 12, 18, 15, 'm_d'); c.rect(18, 16, 20, 16, 'm'); c.put(20, 15, 'm'); c.put(20, 17, 'm')
    c.rect(7, 11, 16, 18, 'm'); c.rect(15, 11, 16, 18, 'm_d'); c.rect(7, 11, 14, 11, 'm_hi')
    c.rect(9, 13, 13, 17, 'm_dd'); c.rect(10, 14, 10, 16, 'm'); c.rect(12, 14, 12, 16, 'm')
    c.rect(10, 10, 13, 10, 'm_dd')
    c.rect(5, 3, 17, 9, 'm'); c.rect(16, 3, 17, 9, 'm_d'); c.rect(5, 3, 15, 3, 'm_hi')
    c.rect(7, 5, 14, 6, 'm_dd'); c.put(8, 5, 'm_hi')
    c.tri([(5.5, 3.5), (8, 3.5), (6, 0.5)], 'white')
    return c.outline()


def oga():    # 오가: 선글라스 낀 초록 악어
    c = Cv()
    c.rect(6, 9, 16, 21, 'green'); c.ell(11, 15, 6, 7, 'green')
    c.rect(7, 21, 9, 22, 'green_d'); c.rect(13, 21, 15, 22, 'green_d')
    c.tri([(16, 16), (16, 21), (22, 22)], 'green_d')                     # 꼬리
    c.rect(7, 4, 20, 11, 'green'); c.rect(15, 9, 21, 12, 'green')      # 머리 · 주둥이
    c.rect(7, 4, 18, 4, 'green_l')
    for y in (8, 12, 16): c.tri([(6, y), (6, y + 3), (3, y + 1.5)], 'green_d')   # 등 가시
    c.rect(8, 5, 18, 6, 'black'); c.rect(9, 5, 11, 5, 'gray'); c.rect(15, 5, 16, 5, 'gray')
    c.rect(12, 7, 13, 7, 'black')
    c.rect(13, 12, 21, 12, 'green_d')
    for x in (15, 17, 19): c.put(x, 11, 'white')
    c.rect(9, 14, 13, 19, 'green_l')
    return c.outline()


def norang():  # 노랑: 노란 후드티 입은 노랑 하마
    c = Cv()
    c.rect(6, 15, 18, 22, 'hood_y'); c.rect(15, 15, 18, 22, 'hood_yd')
    c.rect(9, 18, 15, 20, 'hood_yd'); c.rect(4, 16, 6, 20, 'hood_y'); c.rect(18, 16, 20, 20, 'hood_yd')
    c.rect(8, 22, 10, 22, 'yellow_d'); c.rect(14, 22, 16, 22, 'yellow_d')
    c.ell(6.5, 3.5, 2, 2, 'yellow'); c.ell(17.5, 3.5, 2, 2, 'yellow')
    c.put(6, 3, 'pink'); c.put(17, 3, 'pink')
    c.ell(12, 8, 7, 5.5, 'yellow')
    c.ell(12, 12.5, 8.5, 4, 'yellow'); c.ell(14, 13.5, 6, 3, 'yellow_d'); c.ell(12, 12.3, 8, 3.4, 'yellow')
    c.put(9, 7, 'dark'); c.put(15, 7, 'dark')
    c.put(7, 9, 'blush'); c.put(17, 9, 'blush')
    c.put(9, 12, 'dark'); c.put(15, 12, 'dark')
    c.rect(8, 15, 16, 15, 'yellow_d')
    return c.outline()


def gamja():  # 감자깡: 엎드려 쓰러진 사람(주황 티, 보라 바지, 묶은 머리)
    c = Cv()
    c.rect(1, 17, 8, 20, 'purple'); c.rect(1, 20, 8, 20, 'purple_d')
    c.rect(0, 15, 2, 16, 'skin_d')                                   # 발
    c.rect(8, 15, 16, 21, 'shirt'); c.rect(8, 20, 16, 21, 'shirt_d')
    c.rect(11, 21, 15, 22, 'skin'); c.rect(15, 22, 16, 22, 'skin')   # 팔
    c.ell(19, 17, 4.2, 4.2, 'skin'); c.ell(19.5, 15.5, 4, 3.2, 'hair_b')
    c.ell(22, 13, 1.6, 1.6, 'hair_bd')                               # 묶은 머리
    c.rect(18, 18, 20, 18, 'dark'); c.put(21, 19, 'blush'); c.put(17, 19, 'blush')
    for x, y in ((18, 9), (20, 8), (22, 9)):                          # 어지러움 별
        c.put(x, y, 'gold'); c.put(x, y - 1, 'gold_d')
    return c.outline()


DRAW = {
    'blank_ghost': jini, 'nib_bird': biong, 'layer_ghost': jumun, 'messy_line': chasein,
    'doodle_bug': neogul, 'notif_popup': nache, 'typo_bug': oga, 'bucket_turret': norang, 'ink_blot': gamja,
}


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, 'assets', 'sprites')
    ims = []
    for id_, fn in DRAW.items():
        im = fn(); im.save(os.path.join(out, id_ + '.png')); ims.append(im)
    pv = Image.new('RGBA', (len(ims) * N * 6, N * 6), (60, 56, 64, 255))
    for i, im in enumerate(ims):
        pv.alpha_composite(im.resize((N * 6, N * 6), Image.NEAREST), (i * N * 6, 0))
    pv.save(os.path.join(out, 'fans_hand_preview.png'))
    print(len(ims), 'hand sprites')


if __name__ == '__main__':
    main()
