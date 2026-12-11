"""땍꾸 8방향 도트 시트 (40×40 × 5칸: 앞 · 앞옆 · 옆 · 뒤옆 · 뒤). 왼쪽 3방향은 게임이 좌우 반전한다.

참고한 특징: 통통한 중년 남성, 머리띠 없는 반삭, 굵은 검은 사각 안경, 콧수염 · 턱 수염 자국,
검은 후드티(흰 끈 · 앞주머니) 위 열린 빨강 퀼팅 조끼, 짧은 다리, 검은 운동화.
빛은 왼쪽 위에서 온다(오른쪽 · 아래가 어둡다).
실행: python tools/make_ttaekku.py → assets/sprites/ttaekku.png, assets/sprites/ttaekku_preview.png
"""
from PIL import Image
import os

S = 40
PAL = {
    'buzz': (78, 74, 80), 'buzz_l': (112, 106, 112), 'buzz_d': (52, 48, 54),
    'skin': (240, 192, 156), 'skin_l': (250, 214, 184), 'skin_d': (214, 156, 122), 'skin_dd': (180, 124, 96), 'blush': (236, 140, 128),
    'glass': (20, 18, 20), 'lens': (196, 216, 228), 'glint': (255, 255, 255), 'eye': (36, 28, 28), 'brow': (52, 40, 36),
    'stache': (70, 50, 40), 'stubble': (196, 150, 124), 'mouth': (120, 60, 50),
    'hood': (52, 50, 58), 'hood_l': (74, 72, 82), 'hood_d': (30, 28, 34), 'string': (236, 236, 236),
    'vest': (206, 34, 44), 'vest_l': (236, 72, 76), 'vest_d': (146, 20, 30), 'vest_q': (172, 26, 36),
    'pants': (70, 66, 76), 'pants_d': (46, 42, 50), 'shoe': (28, 26, 30), 'sole': (232, 232, 228),
    'line': (14, 10, 12),
}


class Canvas:
    def __init__(self):
        self.im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        self.px = self.im.load()

    def put(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < S and 0 <= y < S:
            self.px[x, y] = PAL[c] + (255,)

    def get(self, x, y):
        x, y = int(x), int(y)
        if 0 <= x < S and 0 <= y < S and self.px[x, y][3]:
            return self.px[x, y][:3]
        return None

    def is_(self, x, y, c):
        return self.get(x, y) == PAL[c]

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.put(x, y, c)

    def ell(self, cx, cy, rx, ry, c, dark=None, light=None):
        """채운 타원. dark/light를 주면 오른쪽 아래는 어둡게, 왼쪽 위는 밝게."""
        for y in range(S):
            for x in range(S):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1:
                    col = c
                    if dark and (dx * 0.8 + dy * 0.6) > 0.55:
                        col = dark
                    elif light and (dx * 0.7 + dy * 0.7) < -0.55:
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


# 보는 방향: 0 앞, 1 앞옆, 2 옆, 3 뒤옆, 4 뒤 (모두 오른쪽을 본다)
FACE_DX = [0, 2.5, 4.5, 2.5, 0]
BODY_W = [11.5, 11, 9.5, 11, 11.5]


def quilt(cv):
    for y in range(19, 37):
        for x in range(S):
            if cv.is_(x, y, 'vest') and ((x + y) % 5 == 0 or (x - y) % 5 == 0):
                cv.put(x, y, 'vest_q')


def legs(cv, k):
    if k == 2:
        cv.rect(16, 33, 23, 36, 'pants'); cv.rect(21, 33, 23, 36, 'pants_d'); cv.rect(19, 34, 19, 36, 'pants_d')
        cv.rect(15, 37, 25, 38, 'shoe'); cv.rect(15, 39, 25, 39, 'sole')
        return
    for lx, dark in ((13, False), (22, True)):
        cv.rect(lx, 33, lx + 4, 36, 'pants_d' if dark else 'pants')
        cv.rect(lx + 3, 33, lx + 4, 36, 'pants_d')
        w = 1 if (k == 1 and dark) else 0
        cv.rect(lx, 37, lx + 4 + w, 38, 'shoe'); cv.rect(lx, 39, lx + 4 + w, 39, 'sole')


def body(cv, k):
    back = k >= 3
    bw = BODY_W[k]
    bcx = 20 + (2 if k == 2 else 0.5 if k == 1 else -0.5 if k == 3 else 0)
    if k == 2:
        cv.rect(13, 22, 16, 30, 'hood_d')                       # 뒤쪽 팔
    cv.ell(bcx, 27.5, bw, 8.2, 'hood', 'hood_d', 'hood_l')     # 후드티 몸통(둥근 배)
    if k == 2:
        cv.ell(bcx + 3, 28.5, 7.5, 6.6, 'hood', 'hood_d')       # 옆에서 본 배
    cv.rect(bcx - bw + 4, 20, bcx + bw - 5, 22, 'hood')         # 어깨
    if not back:
        cv.ell(bcx + (2 if k == 2 else 0), 27.3, bw - 1, 7.8, 'vest', 'vest_d', 'vest_l')   # 열린 빨강 조끼
        cv.rect(bcx - bw + 4, 20, bcx + bw - 5, 21, 'vest')
        if k == 0:
            cv.ell(20, 29.5, 3.4, 6.5, 'hood', 'hood_d'); cv.rect(18, 20, 22, 24, 'hood')
            edges = (16, 24)
        elif k == 1:
            cv.ell(bcx + 3.5, 29.5, 3.2, 6.5, 'hood', 'hood_d'); cv.rect(bcx + 2, 20, bcx + 5, 24, 'hood')
            edges = (bcx + 0.5, bcx + 6.5)
        else:
            cv.ell(bcx + 9, 29, 2.2, 5.5, 'hood', 'hood_d')
            edges = None
        quilt(cv)
        if edges:   # 조끼 앞섶: 왼쪽 판은 밝게, 오른쪽 판은 어둡게 테두리
            for y in range(21, 35):
                for ex, d in ((edges[0], -1), (edges[1], 1)):
                    xx = int(round(ex))
                    for t in range(3):
                        if cv.get(xx + d * t, y) in (PAL['vest'], PAL['vest_q'], PAL['vest_d'], PAL['vest_l']):
                            cv.put(xx + d * t, y, 'vest_l' if d < 0 else 'vest_d')
                            break
        if k == 0:   # 후드 끈 · 앞주머니
            cv.rect(18, 22, 18, 27, 'string'); cv.rect(22, 22, 22, 26, 'string')
            cv.rect(18, 31, 22, 31, 'hood_d')
        elif k == 1:
            cv.rect(int(bcx + 2), 22, int(bcx + 2), 26, 'string'); cv.rect(int(bcx + 5), 22, int(bcx + 5), 25, 'string')
    else:
        cv.ell(bcx, 27.6, bw - 1.4, 7.5, 'vest', 'vest_d', 'vest_l')
        quilt(cv)
        cv.ell(bcx, 21.5, 6, 3, 'hood', 'hood_d', 'hood_l'); cv.ell(bcx, 22, 4, 1.6, 'hood_d')   # 등에 늘어진 후드
    # 팔 · 손
    if k in (0, 4):
        for ax, side in ((bcx - bw - 1.5, -1), (bcx + bw - 1, 1)):
            cv.rect(ax, 22, ax + 2, 29, 'hood' if side < 0 else 'hood_d')
            cv.rect(ax, 30, ax + 2, 30, 'hood_l' if side < 0 else 'hood')
            cv.rect(ax, 31, ax + 2, 32, 'skin' if side < 0 else 'skin_d')
    elif k == 2:
        cv.rect(bcx - 2, 22, bcx + 1, 29, 'hood'); cv.rect(bcx - 2, 22, bcx - 2, 29, 'hood_d')
        cv.rect(bcx - 2, 30, bcx + 1, 30, 'hood_l'); cv.rect(bcx - 2, 31, bcx + 1, 32, 'skin')
    else:
        cv.rect(bcx - bw - 1, 22, bcx - bw + 1, 29, 'hood_d')
        cv.rect(bcx + bw - 1, 22, bcx + bw + 1, 29, 'hood')
        cv.rect(bcx + bw - 1, 30, bcx + bw + 1, 31, 'skin' if k == 1 else 'hood_d')


def head(cv, k):
    back = k >= 3
    fdx = FACE_DX[k]
    hx, hy = 20 + (0.5 if k == 2 else 0), 11.5
    cv.ell(hx, hy, 9.2, 8.6, 'skin', 'skin_d', 'skin_l')         # 얼굴
    cv.ell(hx + fdx * 0.25, hy + 3.4, 9.8, 5.8, 'skin', 'skin_d')  # 볼살
    for y in range(S):                                            # 반삭: 짧은 머리 + 점 무늬 결
        for x in range(S):
            if not cv.get(x, y) or y > 19:
                continue
            dx, dy = (x + 0.5 - hx) / 9.2, (y + 0.5 - hy) / 8.6
            if dx * dx + dy * dy > 1:
                continue
            if back:
                hit = y < 16
            else:
                rel = x + 0.5 - (hx + fdx)
                hairline = 7 if abs(rel) < 5.5 else 9.5
                behind = x + 0.5 < hx - 9.2 + fdx * 1.8
                hit = y + 0.5 < hairline or (behind and y < 15)
            if hit:
                c = 'buzz'
                if (x + y * 3) % 7 == 0: c = 'buzz_l'
                if dx * 0.8 + dy * 0.6 > 0.6: c = 'buzz_d'
                cv.put(x, y, c)
    cv.rect(hx - 4 + (fdx if not back else 0), 4, hx - 2 + (fdx if not back else 0), 4, 'buzz_l')   # 정수리 윤기

    if back:
        if k == 3:
            cv.rect(hx + 8, 11, hx + 8, 14, 'skin_d')
        else:
            cv.rect(hx - 10, 11, hx - 10, 14, 'skin_d'); cv.rect(hx + 9, 11, hx + 9, 14, 'skin_dd')
        cv.rect(hx - 4, 18, hx + 3, 18, 'skin_d')      # 목 뒤 살 접힘
        return

    fx = hx + fdx
    if k == 0:
        cv.rect(hx - 10, 11, hx - 10, 14, 'skin_d'); cv.rect(hx + 9, 11, hx + 9, 14, 'skin_dd')   # 귀
        cv.rect(fx - 7, 7, fx - 2, 7, 'brow'); cv.rect(fx + 1, 7, fx + 6, 7, 'brow')            # 눈썹
        for lx in (fx - 8, fx + 1):                                                           # 굵은 사각 안경
            cv.rect(lx, 8, lx + 6, 12, 'glass'); cv.rect(lx + 1, 9, lx + 5, 11, 'lens')
            cv.rect(lx + 2, 10, lx + 3, 11, 'eye'); cv.put(lx + 5, 9, 'glint')
        cv.rect(fx - 2, 9, fx, 9, 'glass')
        cv.put(fx - 9, 9, 'glass'); cv.put(fx + 8, 9, 'glass')
        cv.rect(fx - 1, 13, fx, 14, 'skin_d'); cv.put(fx + 1, 14, 'skin_dd')                     # 코
        cv.rect(fx - 7, 14, fx - 6, 14, 'blush'); cv.rect(fx + 6, 14, fx + 7, 14, 'blush')
        cv.rect(fx - 3, 15, fx + 2, 15, 'stache'); cv.put(fx - 4, 16, 'stache'); cv.put(fx + 3, 16, 'stache')   # 콧수염
        cv.rect(fx - 1, 17, fx, 17, 'mouth')
        for x, y in ((fx - 3, 18), (fx - 1, 19), (fx + 1, 18), (fx + 3, 19), (fx - 5, 18), (fx + 5, 18)):   # 턱 수염 자국
            cv.put(x, y, 'stubble')
        cv.rect(fx - 5, 20, fx + 4, 20, 'skin_d')                                              # 이중턱
    elif k == 1:
        cv.rect(hx - 8, 11, hx - 8, 14, 'skin_d')
        cv.rect(fx - 6, 7, fx - 2, 7, 'brow'); cv.rect(fx + 1, 7, fx + 5, 7, 'brow')
        cv.rect(fx - 6, 8, fx - 1, 12, 'glass'); cv.rect(fx - 5, 9, fx - 2, 11, 'lens'); cv.rect(fx - 3, 10, fx - 2, 11, 'eye'); cv.put(fx - 2, 9, 'glint')
        cv.rect(fx + 1, 8, fx + 6, 12, 'glass'); cv.rect(fx + 2, 9, fx + 5, 11, 'lens'); cv.rect(fx + 4, 10, fx + 5, 11, 'eye'); cv.put(fx + 5, 9, 'glint')
        cv.put(fx, 9, 'glass'); cv.rect(hx - 8, 9, fx - 7, 9, 'glass')
        cv.rect(fx + 1, 13, fx + 2, 14, 'skin_d')
        cv.put(fx - 5, 14, 'blush'); cv.put(fx + 6, 14, 'blush')
        cv.rect(fx - 1, 15, fx + 4, 15, 'stache'); cv.put(fx + 5, 16, 'stache')
        cv.rect(fx + 1, 17, fx + 2, 17, 'mouth')
        for x, y in ((fx - 2, 18), (fx, 19), (fx + 2, 18), (fx + 4, 19)):
            cv.put(x, y, 'stubble')
        cv.rect(fx - 4, 20, fx + 5, 20, 'skin_d')
    else:
        cv.rect(hx - 5, 11, hx - 3, 14, 'skin_d'); cv.put(hx - 4, 12, 'skin_dd')                 # 귀
        cv.rect(fx, 7, fx + 3, 7, 'brow')
        cv.rect(fx - 1, 8, fx + 3, 12, 'glass'); cv.rect(fx, 9, fx + 2, 11, 'lens'); cv.rect(fx + 2, 10, fx + 2, 11, 'eye'); cv.put(fx + 2, 9, 'glint')
        cv.rect(hx - 4, 9, fx - 2, 9, 'glass')
        cv.rect(fx + 4, 12, fx + 4, 13, 'skin'); cv.put(fx + 4, 14, 'skin_d')                    # 코끝
        cv.put(fx - 2, 14, 'blush')
        cv.rect(fx + 1, 15, fx + 3, 15, 'stache'); cv.put(fx + 3, 17, 'mouth')
        cv.put(fx, 18, 'stubble'); cv.put(fx + 2, 19, 'stubble')
        cv.rect(fx - 3, 20, fx + 3, 20, 'skin_d')


def draw(k):
    cv = Canvas()
    legs(cv, k)
    body(cv, k)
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
    pv = Image.new('RGBA', (S * 6 * 8, S * 6), (40, 40, 48, 255))
    for i, (k, flip) in enumerate(order):
        f = sheet.crop((k * S, 0, k * S + S, S))
        if flip:
            f = f.transpose(Image.FLIP_LEFT_RIGHT)
        pv.alpha_composite(f.resize((S * 6, S * 6), Image.NEAREST), (i * S * 6, 0))
    pv.save(os.path.join(out, 'ttaekku_preview.png'))
    print('ttaekku.png', sheet.size)


if __name__ == '__main__':
    main()
