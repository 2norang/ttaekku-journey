"""땍꾸 8방향 도트 시트 (40×40 × 5칸: 앞 · 앞옆 · 옆 · 뒤옆 · 뒤). 왼쪽 3방향은 게임이 좌우 반전한다.

참고한 그림: 땍꾸 프로필(빨간 테두리 원 안의 얼굴).
- 검은 캡 모자 + 빨간 챙(옆에 빨간 패치), 관자놀이에 짧은 검은 머리
- 굵은 검은 사각 안경, 흰 렌즈 위로 지그시 감은 눈
- 크고 둥근 코, 발그레한 볼, 듬성듬성한 콧수염, 웃는 입, 턱 수염 자국, 통통한 볼 · 턱
- 검은 후드티, 빨간 후드(목 둘레), 흰 끈
빛은 왼쪽 위에서 온다(오른쪽 · 아래가 어둡다).
실행: python tools/make_ttaekku.py → assets/sprites/ttaekku.png, assets/sprites/ttaekku_preview.png
"""
from PIL import Image
import os

S = 40
PAL = {
    'cap': (34, 32, 36), 'cap_l': (66, 64, 70), 'cap_d': (18, 16, 20),
    'brim': (200, 30, 40), 'brim_l': (230, 64, 70), 'brim_d': (140, 18, 28), 'patch': (214, 36, 44), 'patch_w': (250, 240, 236),
    'hair': (24, 22, 26),
    'skin': (238, 184, 146), 'skin_l': (248, 206, 174), 'skin_d': (212, 150, 116), 'skin_dd': (178, 118, 90), 'blush': (232, 128, 120),
    'glass': (18, 16, 18), 'lens': (250, 248, 244), 'lens_d': (214, 206, 204), 'eye': (24, 20, 20),
    'nose_d': (190, 128, 98), 'stache': (150, 104, 84), 'mouth': (40, 24, 22), 'stubble': (214, 160, 128),
    'hood': (40, 38, 44), 'hood_l': (64, 62, 70), 'hood_d': (24, 22, 28),
    'red': (196, 32, 40), 'red_l': (228, 66, 70), 'red_d': (136, 18, 26), 'string': (240, 240, 238),
    'pants': (56, 54, 62), 'pants_d': (36, 34, 40), 'shoe': (24, 22, 26), 'sole': (232, 232, 228),
    'line': (12, 10, 12),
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

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.put(x, y, c)

    def ell(self, cx, cy, rx, ry, c, dark=None, light=None, ymax=99, ymin=-99):
        for y in range(S):
            if y > ymax or y < ymin:
                continue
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


def legs(cv, k):
    if k == 2:
        cv.rect(16, 33, 23, 36, 'pants'); cv.rect(21, 33, 23, 36, 'pants_d')
        cv.rect(15, 37, 25, 38, 'shoe'); cv.rect(15, 39, 25, 39, 'sole')
        return
    for lx, dark in ((13, False), (22, True)):
        cv.rect(lx, 33, lx + 4, 36, 'pants_d' if dark else 'pants'); cv.rect(lx + 3, 33, lx + 4, 36, 'pants_d')
        w = 1 if (k == 1 and dark) else 0
        cv.rect(lx, 37, lx + 4 + w, 38, 'shoe'); cv.rect(lx, 39, lx + 4 + w, 39, 'sole')


def body(cv, k):
    back = k >= 3
    bw = BODY_W[k]
    bcx = 20 + (2 if k == 2 else 0.5 if k == 1 else -0.5 if k == 3 else 0)
    if k == 2:
        cv.rect(13, 22, 16, 30, 'hood_d')
    # 검은 후드티: 둥근 배
    cv.ell(bcx, 27.5, bw, 8.2, 'hood', 'hood_d', 'hood_l')
    if k == 2:
        cv.ell(bcx + 3, 28.5, 7.5, 6.6, 'hood', 'hood_d')
    cv.rect(bcx - bw + 4, 20, bcx + bw - 5, 22, 'hood')
    # 빨간 후드: 목 둘레를 감싼 두툼한 고리
    if back:
        cv.ell(bcx, 22, 8, 4.2, 'red', 'red_d', 'red_l'); cv.ell(bcx, 22.6, 5, 2.2, 'red_d')
        cv.rect(bcx - 3, 25, bcx + 2, 26, 'red_d')
    else:
        cv.ell(bcx + (1.5 if k == 2 else 0), 21.2, 8.5 if k != 2 else 7, 3, 'red', 'red_d', 'red_l')
        if k == 0:
            cv.ell(20, 21.5, 4.5, 1.6, 'hood_d')                      # 목 안쪽 그늘
            cv.rect(17, 23, 17, 28, 'string'); cv.rect(23, 23, 23, 27, 'string')   # 흰 끈
            cv.put(17, 22, 'red_l'); cv.put(23, 22, 'red_l')
            cv.rect(16, 31, 24, 31, 'hood_d'); cv.rect(16, 31, 16, 33, 'hood_d'); cv.rect(24, 31, 24, 33, 'hood_d')  # 앞주머니
        elif k == 1:
            cv.ell(bcx + 2, 21.6, 3.6, 1.4, 'hood_d')
            cv.rect(int(bcx + 1), 23, int(bcx + 1), 27, 'string'); cv.rect(int(bcx + 5), 23, int(bcx + 5), 26, 'string')
            cv.rect(bcx - 2, 31, bcx + 7, 31, 'hood_d')
        else:
            cv.rect(int(bcx + 6), 23, int(bcx + 6), 27, 'string')
    # 팔 · 손
    if k in (0, 4):
        for ax, side in ((bcx - bw - 1.5, -1), (bcx + bw - 1, 1)):
            cv.rect(ax, 22, ax + 2, 29, 'hood_l' if side < 0 else 'hood_d')
            cv.rect(ax, 30, ax + 2, 30, 'hood' if side < 0 else 'hood_d')
            cv.rect(ax, 31, ax + 2, 32, 'skin' if side < 0 else 'skin_d')
    elif k == 2:
        cv.rect(bcx - 2, 22, bcx + 1, 29, 'hood_l'); cv.rect(bcx - 2, 22, bcx - 2, 29, 'hood_d')
        cv.rect(bcx - 2, 30, bcx + 1, 30, 'hood'); cv.rect(bcx - 2, 31, bcx + 1, 32, 'skin')
    else:
        cv.rect(bcx - bw - 1, 22, bcx - bw + 1, 29, 'hood_d')
        cv.rect(bcx + bw - 1, 22, bcx + bw + 1, 29, 'hood')
        cv.rect(bcx + bw - 1, 30, bcx + bw + 1, 31, 'skin' if k == 1 else 'hood_d')


def head(cv, k):
    back = k >= 3
    fdx = FACE_DX[k]
    hx, hy = 20 + (0.5 if k == 2 else 0), 12
    # 통통한 얼굴 + 아래로 넓은 볼 · 턱
    cv.ell(hx, hy, 9.2, 8.4, 'skin', 'skin_d', 'skin_l')
    cv.ell(hx + fdx * 0.25, hy + 3.6, 9.8, 5.6, 'skin', 'skin_d')
    # 귀 · 관자놀이 짧은 머리
    if k == 0:
        cv.rect(hx - 10, 11, hx - 9, 15, 'skin_d'); cv.rect(hx + 9, 11, hx + 10, 15, 'skin_dd')
        cv.rect(hx - 9, 8, hx - 8, 12, 'hair'); cv.rect(hx + 8, 8, hx + 9, 12, 'hair')
    elif k == 1:
        cv.rect(hx - 8, 11, hx - 7, 15, 'skin_d'); cv.put(hx - 7, 13, 'skin_dd')
        cv.rect(hx - 8, 8, hx - 5, 11, 'hair')
    elif k == 2:
        cv.rect(hx - 5, 11, hx - 3, 15, 'skin_d'); cv.rect(hx - 4, 12, hx - 4, 14, 'skin_dd')
        cv.rect(hx - 8, 8, hx - 2, 10, 'hair'); cv.rect(hx - 8, 11, hx - 6, 14, 'hair')
    else:
        cv.ell(hx, 12.5, 8.8, 5, 'hair', ymin=8, ymax=16)
        if k == 3:
            cv.rect(hx + 8, 11, hx + 9, 15, 'skin_d')
        else:
            cv.rect(hx - 10, 11, hx - 9, 15, 'skin_d'); cv.rect(hx + 9, 11, hx + 10, 15, 'skin_dd')
    # 검은 캡 모자: 둥근 정수리
    cv.ell(hx - (0.5 if k == 2 else 0), 7.5, 9.6, 6.5, 'cap', 'cap_d', 'cap_l', ymax=8)
    cv.rect(hx - 9, 7, hx + 9, 8, 'cap')
    cv.put(hx - 3, 2, 'cap_l'); cv.rect(hx - 5, 3, hx - 3, 3, 'cap_l')
    cv.rect(hx - 1, 1, hx, 1, 'cap_l')                                   # 꼭지 단추
    # 빨간 챙 · 옆 패치(흰 세모)
    if k == 0:
        cv.ell(hx, 8.6, 11.5, 2.6, 'brim', 'brim_d', 'brim_l', ymin=7)
        cv.rect(hx - 10, 9, hx + 10, 9, 'brim_d')
    elif k == 1:
        cv.ell(hx + 4, 8.6, 10.5, 2.6, 'brim', 'brim_d', 'brim_l', ymin=7)
        cv.rect(hx - 7, 5, hx - 4, 7, 'patch'); cv.put(hx - 6, 6, 'patch_w')
    elif k == 2:
        cv.rect(hx + 2, 7, hx + 13, 8, 'brim'); cv.rect(hx + 2, 9, hx + 12, 9, 'brim_d'); cv.rect(hx + 2, 7, hx + 9, 7, 'brim_l')
        cv.rect(hx - 6, 4, hx - 2, 6, 'patch'); cv.rect(hx - 5, 5, hx - 4, 5, 'patch_w')
    elif k == 3:
        cv.rect(hx + 5, 4, hx + 8, 6, 'patch'); cv.put(hx + 6, 5, 'patch_w')
        cv.rect(hx + 8, 8, hx + 11, 9, 'brim_d')
    else:
        cv.rect(hx - 3, 7, hx + 2, 8, 'cap_d'); cv.rect(hx - 2, 7, hx + 1, 7, 'brim')   # 뒤 조절끈 구멍

    if back:
        cv.rect(hx - 4, 19, hx + 3, 19, 'skin_d')          # 목 뒤 살 접힘
        return

    fx = hx + fdx
    if k == 0:
        cv.rect(fx - 7, 10, fx - 3, 10, 'mouth'); cv.rect(fx + 2, 10, fx + 6, 10, 'mouth')     # 굵은 눈썹
        for lx in (fx - 8, fx + 1):                                                       # 굵은 사각 안경 · 흰 렌즈
            cv.rect(lx, 11, lx + 6, 15, 'glass'); cv.rect(lx + 1, 12, lx + 5, 14, 'lens'); cv.rect(lx + 1, 14, lx + 5, 14, 'lens_d')
            cv.rect(lx + 2, 12, lx + 4, 12, 'eye')                                         # 지그시 감은 눈
        cv.rect(fx - 2, 12, fx, 12, 'glass'); cv.put(fx - 9, 12, 'glass'); cv.put(fx + 8, 12, 'glass')
        cv.rect(fx - 2, 16, fx + 1, 17, 'skin_l'); cv.rect(fx - 2, 18, fx + 1, 18, 'nose_d')    # 크고 둥근 코
        cv.put(fx - 3, 17, 'nose_d'); cv.put(fx + 2, 17, 'nose_d'); cv.put(fx - 1, 16, 'lens')
        cv.rect(fx - 8, 16, fx - 6, 17, 'blush'); cv.rect(fx + 5, 16, fx + 7, 17, 'blush')     # 볼
        for x in (fx - 4, fx - 2, fx + 1, fx + 3): cv.put(x, 19, 'stache')                   # 듬성 콧수염
        cv.rect(fx - 3, 20, fx + 2, 20, 'mouth'); cv.put(fx - 4, 19, 'mouth'); cv.put(fx + 3, 19, 'mouth')   # 웃는 입
        cv.put(fx - 1, 21, 'stubble'); cv.put(fx + 1, 22, 'stubble'); cv.put(fx - 2, 22, 'stubble')
    elif k == 1:
        cv.rect(fx - 6, 10, fx - 3, 10, 'mouth'); cv.rect(fx + 2, 10, fx + 5, 10, 'mouth')
        cv.rect(fx - 6, 11, fx - 1, 15, 'glass'); cv.rect(fx - 5, 12, fx - 2, 14, 'lens'); cv.rect(fx - 5, 14, fx - 2, 14, 'lens_d'); cv.rect(fx - 4, 12, fx - 3, 12, 'eye')
        cv.rect(fx + 1, 11, fx + 6, 15, 'glass'); cv.rect(fx + 2, 12, fx + 5, 14, 'lens'); cv.rect(fx + 2, 14, fx + 5, 14, 'lens_d'); cv.rect(fx + 3, 12, fx + 4, 12, 'eye')
        cv.put(fx, 12, 'glass'); cv.rect(hx - 7, 12, fx - 7, 12, 'glass')
        cv.rect(fx, 16, fx + 3, 17, 'skin_l'); cv.rect(fx, 18, fx + 3, 18, 'nose_d'); cv.put(fx + 4, 17, 'nose_d')
        cv.rect(fx - 6, 16, fx - 4, 17, 'blush'); cv.rect(fx + 5, 16, fx + 6, 17, 'blush')
        for x in (fx - 1, fx + 1, fx + 3): cv.put(x, 19, 'stache')
        cv.rect(fx - 1, 20, fx + 3, 20, 'mouth'); cv.put(fx + 4, 19, 'mouth')
        cv.put(fx + 1, 22, 'stubble'); cv.put(fx, 21, 'stubble')
    else:
        cv.rect(fx, 10, fx + 3, 10, 'mouth')
        cv.rect(fx - 1, 11, fx + 3, 15, 'glass'); cv.rect(fx, 12, fx + 2, 14, 'lens'); cv.rect(fx, 14, fx + 2, 14, 'lens_d'); cv.rect(fx + 1, 12, fx + 2, 12, 'eye')
        cv.rect(hx - 3, 12, fx - 2, 12, 'glass')
        cv.rect(fx + 3, 16, fx + 5, 17, 'skin'); cv.rect(fx + 3, 18, fx + 5, 18, 'nose_d')        # 튀어나온 코
        cv.rect(fx - 2, 16, fx - 1, 17, 'blush')
        cv.put(fx + 2, 19, 'stache'); cv.put(fx + 4, 19, 'stache')
        cv.rect(fx + 1, 20, fx + 3, 20, 'mouth')
        cv.put(fx + 1, 22, 'stubble')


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
