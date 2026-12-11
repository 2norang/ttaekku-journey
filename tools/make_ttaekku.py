"""땍꾸 8방향 도트 시트 (32×32 × 5칸: 앞 · 앞옆 · 옆 · 뒤옆 · 뒤). 왼쪽 3방향은 게임이 좌우 반전한다.

참고한 특징: 통통한 중년 남성, 머리띠 없는 반삭, 검은 사각 안경, 콧수염,
검은 후드티 위 열린 빨강 퀼팅 조끼, 짧은 다리.
실행: python tools/make_ttaekku.py → assets/sprites/ttaekku.png, assets/sprites/ttaekku_preview.png
"""
from PIL import Image
import os

S = 32
PAL = {
    'ear': (236, 112, 48), 'ear_d': (190, 78, 34), 'ear_in': (250, 224, 180),
    'hair': (52, 50, 54), 'hair_l': (78, 76, 82), 'buzz': (84, 80, 86), 'buzz_l': (118, 112, 118),
    'skin': (236, 184, 150), 'skin_d': (206, 150, 118), 'blush': (232, 138, 130),
    'glass': (24, 20, 22), 'lens': (214, 228, 236), 'eye': (40, 30, 30),
    'stache': (92, 64, 50),
    'hood': (58, 56, 62), 'hood_d': (34, 32, 38),
    'vest': (200, 30, 40), 'vest_d': (140, 18, 28), 'vest_dot': (236, 96, 96), 'zip': (245, 245, 244),
    'pants': (72, 66, 74), 'pants_a': (110, 100, 112), 'pants_b': (44, 40, 46),
    'shoe': (36, 34, 40),
    'line': (12, 10, 10),
}


class Canvas:
    def __init__(self):
        self.im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        self.px = self.im.load()

    def put(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < S and 0 <= y < S:
            self.px[x, y] = PAL[c] + (255,) if isinstance(c, str) else c

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.put(x, y, c)

    def ellipse(self, cx, cy, rx, ry, c, shade=None, shade_dx=0):
        for y in range(S):
            for x in range(S):
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1:
                    col = c
                    if shade and (x + 0.5 - cx) * shade_dx > rx * 0.45:
                        col = shade
                    self.put(x, y, col)

    def tri(self, pts, c):
        (ax, ay), (bx, by), (cx, cy) = pts
        def side(px, py, x1, y1, x2, y2):
            return (px - x2) * (y1 - y2) - (x1 - x2) * (py - y2)
        for y in range(S):
            for x in range(S):
                p = (x + 0.5, y + 0.5)
                d1, d2, d3 = side(*p, ax, ay, bx, by), side(*p, bx, by, cx, cy), side(*p, cx, cy, ax, ay)
                neg, pos = d1 < 0 or d2 < 0 or d3 < 0, d1 > 0 or d2 > 0 or d3 > 0
                if not (neg and pos):
                    self.put(x, y, c)

    def outline(self):
        src = self.im.copy().load()
        for y in range(S):
            for x in range(S):
                if src[x, y][3]:
                    continue
                for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + ddx, y + ddy
                    if 0 <= nx < S and 0 <= ny < S and src[nx, ny][3]:
                        self.px[x, y] = PAL['line'] + (255,)
                        break


# 보는 방향: 0 앞, 1 앞옆, 2 옆, 3 뒤옆, 4 뒤 (모두 오른쪽을 본다)
FACE_DX = [0, 2, 3.5, 2, 0]   # 얼굴 부품이 오른쪽으로 밀리는 정도
BODY_W = [9, 8.5, 7.5, 8.5, 9]  # 배 반폭


def paint_if(cv, x, y, want, c):
    x, y = int(x), int(y)
    if 0 <= x < S and 0 <= y < S and cv.px[x, y][:3] == PAL[want]:
        cv.put(x, y, c)


def draw(k):
    cv = Canvas()
    fdx = FACE_DX[k]
    back = k >= 3
    shade = -1 if k < 2 else 1
    hx, hy = 16 + (0.5 if k == 2 else 0), 9.5
    bw = BODY_W[k]
    bcx = 16 + (1.5 if k == 2 else 0.5 if k == 1 else -0.5 if k == 3 else 0)

    # --- 짧은 다리 · 신발 ---
    if k == 2:
        cv.rect(13, 27, 18, 28, 'pants'); cv.rect(15, 27, 15, 28, 'pants_b')
        cv.rect(13, 29, 20, 30, 'shoe')
    else:
        for lx in (11, 18):
            cv.rect(lx, 27, lx + 3, 28, 'pants')
            cv.rect(lx, 29, lx + 3 + (1 if k == 1 and lx == 18 else 0), 30, 'shoe')

    # --- 뒤쪽 팔(옆모습) ---
    if k == 2:
        cv.rect(11, 18, 13, 24, 'hood_d')

    # --- 몸: 둥근 배 + 어깨 ---
    cv.ellipse(bcx, 21.5, bw, 6.6, 'hood', 'hood_d', shade)
    cv.rect(bcx - bw + 3, 17, bcx + bw - 4, 18, 'hood')
    if k == 2:  # 옆에서 보면 배가 앞으로 나온다
        cv.ellipse(bcx + 2, 22.5, 6, 5.2, 'hood')

    # --- 빨강 조끼(앞은 열려 검은 후드 배가 보임) ---
    if not back:
        cv.ellipse(bcx + (1.5 if k == 2 else 0), 21.6 if k == 2 else 21.3, bw - (0 if k == 2 else 1), 6.2, 'vest', 'vest_d', shade)
        cv.rect(bcx - bw + 3, 17, bcx + bw - 4, 17, 'vest')
        if k == 0:
            cv.ellipse(16, 23.5, 2.4, 4.6, 'hood'); cv.rect(15, 17, 16, 19, 'hood')
        elif k == 1:
            cv.ellipse(bcx + 2.5, 23.5, 2.2, 4.6, 'hood'); cv.rect(bcx + 2, 17, bcx + 3, 19, 'hood')
        else:
            cv.ellipse(bcx + 6.5, 23, 1.6, 4.2, 'hood')
    else:
        cv.ellipse(bcx, 21.6, bw - 1.2, 6, 'vest', 'vest_d', shade)
        cv.ellipse(bcx, 17.2, 4.6, 2.2, 'hood'); cv.ellipse(bcx, 17.6, 3, 1.2, 'hood_d')  # 등에 늘어진 후드
    # 퀼팅: 가로줄
    for y in (20, 24):
        for x in range(S):
            paint_if(cv, x, y, 'vest', 'vest_d')

    # --- 팔 · 손 (배 옆에 짧게) ---
    if k in (0, 4):
        for ax in (bcx - bw - 1, bcx + bw - 1):
            cv.rect(ax, 18, ax + 1, 23, 'hood')
            cv.rect(ax, 24, ax + 1, 24, 'skin')
    elif k == 2:
        cv.rect(bcx - 2, 18, bcx, 23, 'hood'); cv.rect(bcx - 2, 18, bcx - 2, 23, 'hood_d')
        cv.rect(bcx - 2, 24, bcx, 24, 'skin')
    else:
        cv.rect(bcx - bw - 1, 18, bcx - bw, 23, 'hood_d')
        cv.rect(bcx + bw - 1, 18, bcx + bw, 23, 'hood')
        cv.rect(bcx + bw - 1, 24, bcx + bw, 24, 'skin')

    # --- 머리: 넓은 얼굴 + 볼살 ---
    cv.ellipse(hx, hy, 7.4, 6.8, 'skin')
    cv.ellipse(hx + fdx * 0.3, hy + 2.6, 7.8, 4.6, 'skin')
    # 반삭: 머리 위를 얇게 덮는 짧은 머리
    for y in range(S):
        for x in range(S):
            if not cv.px[x, y][3] or y > 15:
                continue
            dx, dy = (x + 0.5 - hx) / 7.4, (y + 0.5 - hy) / 6.8
            if dx * dx + dy * dy > 1:
                continue
            if back:
                if y < 13: cv.put(x, y, 'buzz')
                continue
            rel = x + 0.5 - (hx + fdx)
            hairline = 6 if abs(rel) < 4.5 else 7.5
            behind = x + 0.5 < hx - 7.4 + fdx * 1.7
            if y + 0.5 < hairline or (behind and y < 13):
                cv.put(x, y, 'buzz')
    # 정수리 윤기 두 칸
    cv.rect(hx - 3 + (fdx if not back else 0), 4, hx - 2 + (fdx if not back else 0), 4, 'buzz_l')

    # --- 얼굴 ---
    if not back:
        fx = hx + fdx
        if k == 0:
            for lx in (fx - 5, fx + 1):
                cv.rect(lx, 8, lx + 4, 11, 'glass'); cv.rect(lx + 1, 9, lx + 3, 10, 'lens')
                cv.put(lx + 2, 10, 'eye')
            cv.rect(fx - 1, 9, fx, 9, 'glass')
            cv.put(fx - 7, 10, 'skin_d'); cv.put(fx + 6, 10, 'skin_d')       # 귀
            cv.rect(fx - 1, 12, fx, 12, 'skin_d')                             # 코
            cv.put(fx - 5, 12, 'blush'); cv.put(fx + 4, 12, 'blush')
            cv.rect(fx - 2, 13, fx + 1, 13, 'stache')                         # 콧수염
            cv.rect(fx - 1, 14, fx, 14, 'eye')                                # 입
            cv.rect(fx - 3, 16, fx + 2, 16, 'skin_d')                         # 이중턱
        elif k == 1:
            cv.rect(fx - 4, 8, fx - 1, 11, 'glass'); cv.rect(fx - 3, 9, fx - 2, 10, 'lens'); cv.put(fx - 2, 10, 'eye')
            cv.rect(fx + 1, 8, fx + 4, 11, 'glass'); cv.rect(fx + 2, 9, fx + 3, 10, 'lens'); cv.put(fx + 3, 10, 'eye')
            cv.put(fx, 9, 'glass')
            cv.rect(hx - 6, 9, fx - 5, 9, 'glass')
            cv.rect(hx - 6, 10, hx - 6, 11, 'skin_d')                         # 귀
            cv.put(fx + 1, 12, 'skin_d')
            cv.put(fx - 4, 12, 'blush'); cv.put(fx + 5, 12, 'blush')
            cv.rect(fx - 1, 13, fx + 2, 13, 'stache'); cv.rect(fx, 14, fx + 1, 14, 'eye')
            cv.rect(fx - 3, 16, fx + 3, 16, 'skin_d')
        else:
            cv.rect(fx - 1, 8, fx + 2, 11, 'glass'); cv.rect(fx, 9, fx + 1, 10, 'lens'); cv.put(fx + 1, 10, 'eye')
            cv.rect(hx - 4, 9, fx - 2, 9, 'glass')
            cv.rect(hx - 4, 10, hx - 3, 12, 'skin_d')                         # 귀
            cv.put(fx + 3, 11, 'skin'); cv.put(fx + 3, 12, 'skin_d')          # 코끝
            cv.put(fx - 1, 12, 'blush')
            cv.rect(fx + 1, 13, fx + 2, 13, 'stache'); cv.put(fx + 2, 14, 'eye')
            cv.rect(fx - 2, 16, fx + 2, 16, 'skin_d')
    else:
        if k == 3:
            cv.rect(hx + 6, 10, hx + 6, 12, 'skin_d')
        else:
            cv.put(hx - 8, 10, 'skin_d'); cv.put(hx + 7, 10, 'skin_d')
        cv.rect(hx - 3, 15, hx + 2, 15, 'skin_d')                             # 목살 주름

    cleanup(cv)
    cv.outline()
    return cv.im


def cleanup(cv):
    src = cv.im.copy().load()
    for y in range(1, S - 1):
        for x in range(1, S - 1):
            c = src[x, y]
            if not c[3]:
                continue
            nb = [src[x + 1, y], src[x - 1, y], src[x, y + 1], src[x, y - 1]]
            if all(n != c for n in nb):
                opaque = [n for n in nb if n[3]]
                if len(opaque) >= 3:
                    cv.px[x, y] = max(set(opaque), key=opaque.count)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, 'assets', 'sprites')
    sheet = Image.new('RGBA', (S * 5, S), (0, 0, 0, 0))
    for k in range(5):
        sheet.paste(draw(k), (k * S, 0))
    sheet.save(os.path.join(out, 'ttaekku.png'))
    # 확인용: 8방향을 8배로
    order = [(0, False), (1, False), (2, False), (3, False), (4, False), (3, True), (2, True), (1, True)]
    pv = Image.new('RGBA', (S * 8 * 8, S * 8), (40, 40, 48, 255))
    for i, (k, flip) in enumerate(order):
        f = sheet.crop((k * S, 0, k * S + S, S))
        if flip:
            f = f.transpose(Image.FLIP_LEFT_RIGHT)
        pv.alpha_composite(f.resize((S * 8, S * 8), Image.NEAREST), (i * S * 8, 0))
    pv.save(os.path.join(out, 'ttaekku_preview.png'))
    print('ttaekku.png', sheet.size)


if __name__ == '__main__':
    main()
