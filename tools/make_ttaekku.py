"""땍꾸 8방향 도트 시트 (40×40 × 5칸: 앞 · 앞옆 · 옆 · 뒤옆 · 뒤). 왼쪽 3방향은 게임이 좌우 반전한다.

참고한 그림: 땍꾸 8방향 도트 시트(사용자가 준 그림).
- 반삭 머리(점 무늬 결), 굵은 검은 사각 안경, 웃는 입, 옅은 콧수염 · 턱수염
- 검은 후드티: 안쪽이 빨간 후드, 회색 끈, 앞주머니
- 진한 남색 청바지, 회색 운동화(흰 끈)
빛은 왼쪽 위에서 온다(오른쪽 · 아래가 어둡다).
실행: python tools/make_ttaekku.py → assets/sprites/ttaekku.png, assets/sprites/ttaekku_preview.png
"""
from PIL import Image
import os

S = 40
PAL = {
    'hair': (74, 70, 68), 'hair_l': (92, 87, 84), 'hair_d': (46, 42, 42),
    'skin': (236, 182, 140), 'skin_l': (248, 208, 172), 'skin_d': (208, 146, 108), 'skin_dd': (170, 112, 84), 'blush': (240, 168, 146),
    'glass': (20, 18, 20), 'lens': (246, 214, 184), 'eye': (40, 30, 28),
    'mouth': (120, 46, 42), 'teeth': (250, 246, 240), 'beard': (150, 120, 104),
    'hood': (38, 38, 42), 'hood_l': (64, 64, 70), 'hood_d': (22, 22, 26), 'red': (156, 30, 38), 'red_d': (110, 20, 28),
    'string': (150, 150, 156),
    'jean': (42, 48, 76), 'jean_l': (62, 70, 104), 'jean_d': (28, 32, 52),
    'shoe': (78, 78, 82), 'shoe_d': (50, 50, 54), 'lace': (236, 236, 236), 'sole': (196, 196, 196),
    'line': (14, 12, 14),
}


class Canvas:
    def __init__(self):
        self.im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        self.px = self.im.load()

    def put(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < S and 0 <= y < S:
            self.px[x, y] = (0, 0, 0, 0) if c is None else PAL[c] + (255,)

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.put(x, y, c)

    def ell(self, cx, cy, rx, ry, c, dark=None, light=None):
        for y in range(S):
            for x in range(S):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1:
                    col = c
                    if dark and (dx * 0.8 + dy * 0.6) > 0.5:
                        col = dark
                    elif light and (dx * 0.7 + dy * 0.7) < -0.5:
                        col = light
                    self.put(x, y, col)

    def outline(self):
        src = self.im.copy().load()
        for y in range(S):
            for x in range(S):
                if src[x, y][3]:
                    continue
                for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + a, y + b
                    if 0 <= nx < S and 0 <= ny < S and src[nx, ny][3]:
                        self.px[x, y] = PAL['line'] + (255,)
                        break


def buzz(cv, hx, hy, rx, ry, inside):
    """머리 타원 안에서 inside(x, y)가 참인 칸을 반삭 머리로 칠한다(점 무늬 결 + 오른쪽 그늘)."""
    for y in range(S):
        for x in range(S):
            dx, dy = (x + 0.5 - hx) / rx, (y + 0.5 - hy) / ry
            if dx * dx + dy * dy > 1 or not inside(x, y):
                continue
            c = 'hair'
            if (x * 3 + y * 5) % 7 == 0: c = 'hair_l'
            if dx * 0.8 + dy * 0.5 > 0.55: c = 'hair_d'
            cv.put(x, y, c)


# ---------- 아래: 다리 · 신발 ----------
def legs(cv, k):
    if k == 2:   # 옆: 두 다리가 겹친다
        cv.rect(15, 29, 24, 35, 'jean'); cv.rect(15, 29, 15, 35, 'jean_l'); cv.rect(23, 29, 24, 35, 'jean_d')
        cv.rect(19, 31, 19, 35, 'jean_d')
        cv.rect(14, 36, 26, 37, 'shoe'); cv.rect(14, 37, 26, 37, 'shoe_d'); cv.put(21, 36, 'lace'); cv.put(23, 36, 'lace')
        cv.rect(14, 38, 26, 38, 'sole')
        return
    cv.rect(12, 29, 27, 35, 'jean')
    cv.rect(19, 31, 20, 35, None)                              # 다리 사이
    cv.rect(12, 29, 13, 35, 'jean_l'); cv.rect(26, 29, 27, 35, 'jean_d'); cv.rect(17, 31, 18, 35, 'jean_d')
    cv.rect(12, 29, 27, 29, 'jean_d')                          # 허리 그늘
    front = k <= 1
    for x0, x1 in ((11, 18), (21, 28)):
        cv.rect(x0, 36, x1, 37, 'shoe'); cv.rect(x0, 37, x1, 37, 'shoe_d'); cv.rect(x0, 38, x1, 38, 'sole')
        if front:
            cv.put(x0 + 3, 36, 'lace'); cv.put(x0 + 5, 36, 'lace')


# ---------- 가운데: 후드티 ----------
def torso(cv, k):
    if k == 2:
        cv.ell(14.5, 17.5, 3.4, 2.8, 'hood_l', 'hood_d')       # 등 뒤로 넘어간 후드
        cv.rect(14, 18, 25, 28, 'hood')
        cv.ell(21.5, 23, 6, 6, 'hood', 'hood_d')               # 배
        cv.rect(14, 18, 15, 28, 'hood_l'); cv.rect(14, 28, 26, 28, 'hood_d')
        cv.rect(21, 16, 23, 17, 'red')                         # 목 앞 빨간 안감
        cv.rect(24, 18, 24, 22, 'string')
        cv.rect(23, 23, 26, 23, 'hood_d')                      # 앞주머니 윗선
        cv.rect(18, 18, 21, 26, 'hood_l'); cv.rect(21, 18, 21, 26, 'hood_d')   # 팔
        cv.rect(18, 27, 21, 27, 'hood_d'); cv.rect(18, 28, 21, 29, 'skin'); cv.put(21, 29, 'skin_d')
        return
    back = k >= 3
    cv.ell(20, 19.5, 9.5, 4, 'hood', None, 'hood_l')          # 둥근 어깨
    cv.rect(11, 19, 28, 28, 'hood')
    cv.rect(11, 19, 12, 28, 'hood_l'); cv.rect(27, 19, 28, 28, 'hood_d')
    cv.rect(11, 28, 28, 28, 'hood_d')                          # 밑단
    # 팔 · 손
    cv.rect(9, 19, 11, 27, 'hood_l'); cv.rect(9, 19, 9, 27, 'hood'); cv.rect(9, 27, 11, 27, 'hood_d')
    cv.rect(28, 19, 30, 27, 'hood_d'); cv.rect(28, 27, 30, 27, 'hood_d')
    cv.rect(9, 28, 11, 29, 'skin'); cv.put(9, 28, 'skin_l')
    cv.rect(28, 28, 30, 29, 'skin_d')
    cv.rect(12, 19, 12, 26, 'hood_d'); cv.rect(27, 19, 27, 26, 'hood_d')    # 팔과 몸 사이 그늘
    if back:
        sx = 1 if k == 3 else 0
        cv.ell(20 + sx, 19, 6.5, 3.4, 'hood_l', 'hood')        # 등에 늘어진 후드
        cv.ell(20 + sx, 17.2, 4.2, 1.4, 'red', 'red_d')        # 빨간 안감
        cv.rect(20 + sx, 21, 20 + sx, 23, 'hood_d')            # 후드 가운데 접힘
        return
    sx = 1 if k == 1 else 0
    s2 = sx + (1 if k == 1 else 0)
    cv.ell(20 + sx, 17.2, 6.5, 2.2, 'hood_l', 'hood')          # 목 둘레 후드
    cv.ell(20 + sx, 17, 4, 1.3, 'red', 'red_d')                # 빨간 안감
    cv.rect(18 + sx, 18, 18 + sx, 22, 'string'); cv.rect(21 + s2, 18, 21 + s2, 22, 'string')
    cv.put(18 + sx, 22, 'lace'); cv.put(21 + s2, 22, 'lace')
    px0, px1 = 15 + sx, 24 + sx                                # 앞주머니
    cv.rect(px0, 23, px1, 23, 'hood_d'); cv.rect(px0 - 1, 24, px0 - 1, 27, 'hood_d'); cv.rect(px1 + 1, 24, px1 + 1, 27, 'hood_d')
    cv.rect(px0, 24, px1, 24, 'hood_l')


# ---------- 위: 머리 ----------
def head(cv, k):
    hx, hy = 20, 8.5
    if k == 2:   # 옆얼굴(오른쪽을 본다)
        cv.ell(hx, hy, 6.5, 7.5, 'skin', 'skin_d', 'skin_l')
        cv.rect(19, 15, 23, 16, 'skin_d')                      # 목
        buzz(cv, hx, hy, 6.6, 7.6, lambda x, y: y < 4 or (x < 18 and y < 12) or (x < 21 and y < 6))
        cv.rect(18, 7, 20, 11, 'skin_d'); cv.rect(19, 8, 19, 10, 'skin_dd')   # 귀
        cv.rect(26, 9, 26, 11, 'skin'); cv.put(26, 11, 'skin_d')               # 코
        cv.rect(22, 8, 25, 10, 'glass'); cv.rect(23, 9, 24, 9, 'lens'); cv.put(24, 9, 'eye')
        cv.rect(20, 8, 21, 8, 'glass')                         # 안경다리
        cv.put(25, 12, 'beard')                                # 콧수염
        cv.put(24, 13, 'mouth'); cv.put(23, 12, 'mouth')            # 웃는 입꼬리
        cv.put(24, 15, 'beard')
        return
    if k >= 3:   # 뒤 · 뒤옆
        cv.ell(hx, hy, 7, 7.5, 'skin', 'skin_d', 'skin_l')
        cv.rect(17, 14, 22, 16, 'skin_d')                      # 목덜미
        if k == 4:
            buzz(cv, hx, hy, 7.1, 7.6, lambda x, y: y < 13)
            cv.rect(12, 8, 13, 11, 'skin_d'); cv.rect(26, 8, 27, 11, 'skin_dd')
            cv.rect(17, 13, 22, 13, 'skin_d')
        else:
            buzz(cv, hx, hy, 7.1, 7.6, lambda x, y: y < 13 and not (x >= 24 and 7 <= y <= 12))
            cv.rect(23, 8, 24, 11, 'skin_d'); cv.put(23, 9, 'skin_dd')          # 귀
            cv.rect(25, 8, 26, 12, 'skin'); cv.put(26, 11, 'skin_d')            # 볼 옆선
            cv.rect(25, 8, 27, 8, 'glass'); cv.rect(27, 8, 27, 10, 'glass')      # 안경 끝
        return
    # 앞 · 앞옆
    side = 1 if k == 1 else 0
    fx = 20 + 1.5 * side
    cv.ell(hx, hy, 7, 7.5, 'skin', 'skin_d', 'skin_l')
    cv.ell(hx + 0.5 * side, hy + 2.5, 7.3, 5, 'skin', 'skin_d')   # 통통한 볼
    cv.rect(17, 15, 22, 16, 'skin_d')
    if k == 0:
        buzz(cv, hx, hy, 7.1, 7.6, lambda x, y: y < 5 or ((x < 14 or x > 25) and y < 7))
        cv.rect(12, 8, 12, 11, 'skin_d'); cv.rect(27, 8, 27, 11, 'skin_dd')
    else:
        buzz(cv, hx, hy, 7.1, 7.6, lambda x, y: y < 5 or (x < 16 and y < 8) or (x > 26 and y < 7))
        cv.rect(13, 8, 14, 11, 'skin_d'); cv.put(14, 9, 'skin_dd')
    L = int(fx) - 6
    R = L + 12 - side
    cv.rect(L, 7, L + 5, 10, 'glass'); cv.rect(L + 1, 8, L + 4, 9, 'lens')
    cv.rect(L + 7, 7, R, 10, 'glass'); cv.rect(L + 8, 8, R - 1, 9, 'lens')
    cv.put(L + 6, 8, 'glass')
    cv.put(L - 1, 8, 'glass'); cv.put(R + 1, 8, 'glass')
    cv.rect(L + 2, 9, L + 3, 9, 'eye'); cv.rect(L + 9, 9, L + 10 - side, 9, 'eye')    # 웃는 눈
    cv.put(L + 1, 8, 'teeth'); cv.put(L + 8, 8, 'teeth')                              # 렌즈 반사
    nx = int(fx)
    cv.put(nx - 1, 11, 'skin_d'); cv.put(nx, 11, 'skin_dd')                           # 코
    cv.put(L, 11, 'blush'); cv.put(R, 11, 'blush')
    cv.put(nx - 2, 12, 'beard'); cv.put(nx + 1, 12, 'beard')                         # 옅은 콧수염
    cv.rect(nx - 2, 13, nx + 1, 13, 'teeth'); cv.put(nx - 3, 12, 'mouth'); cv.put(nx + 2, 12, 'mouth')   # 활짝 웃는 입
    cv.rect(nx - 1, 14, nx, 14, 'mouth')
    cv.put(nx - 1, 15, 'beard'); cv.put(nx, 15, 'beard')                             # 턱수염


def draw(k):
    cv = Canvas()
    legs(cv, k)
    torso(cv, k)
    head(cv, k)
    cv.outline()
    return cv.im


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, 'assets', 'sprites')
    sheet = Image.new('RGBA', (S * 5, S), (0, 0, 0, 0))
    for k in range(5):
        sheet.paste(draw(k), (k * S, 0))
    sheet.save(os.path.join(out, 'ttaekku.png'))
    order = [(0, False), (1, False), (2, False), (3, False), (4, False), (3, True), (2, True), (1, True)]
    pv = Image.new('RGBA', (S * 6 * 8, S * 6), (220, 230, 240, 255))
    for i, (k, flip) in enumerate(order):
        f = sheet.crop((k * S, 0, k * S + S, S))
        if flip:
            f = f.transpose(Image.FLIP_LEFT_RIGHT)
        pv.alpha_composite(f.resize((S * 6, S * 6), Image.NEAREST), (i * S * 6, 0))
    pv.save(os.path.join(out, 'ttaekku_preview.png'))
    print('ttaekku.png', sheet.size)


if __name__ == '__main__':
    main()
