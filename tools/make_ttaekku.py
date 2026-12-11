"""땍꾸 8방향 도트 시트 (32×32 × 5칸: 앞 · 앞옆 · 옆 · 뒤옆 · 뒤). 왼쪽 3방향은 게임이 좌우 반전한다.

참고한 특징: 여우 귀 머리띠, 짧은 까까머리, 검은 사각 안경, 볼터치, 콧수염,
회색 후드티 위 갈색 퀼팅 조끼, 분홍 · 갈색 무늬 바지.
실행: python tools/make_ttaekku.py → assets/sprites/ttaekku.png, assets/sprites/ttaekku_preview.png
"""
from PIL import Image
import os

S = 32
PAL = {
    'ear': (236, 112, 48), 'ear_d': (190, 78, 34), 'ear_in': (250, 224, 180),
    'hair': (52, 50, 54), 'hair_l': (78, 76, 82),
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
FACE_DX = [0, 2, 4, 2, 0]     # 얼굴 부품이 오른쪽으로 밀리는 정도
BODY_W = [7, 6.5, 5, 6.5, 7]  # 몸통 반폭


def ear(cv, base_x, tip_dx, front, k):
    """여우 귀 하나. base_x: 귀 밑 가운데, front: 안쪽 색이 보이는지."""
    bx, by = base_x, 6
    tip = (bx + tip_dx, 0.5)
    cv.tri([(bx - 3.2, by), (bx + 3.2, by), tip], 'ear')
    cv.tri([(bx + 0.8, by), (bx + 3.2, by), tip], 'ear_d')
    if front:
        cv.tri([(bx - 1.6, by), (bx + 1.4, by), (tip[0] - 0.2 * tip_dx, 2.6)], 'ear_in')


def draw(k):
    cv = Canvas()
    fdx = FACE_DX[k]
    back = k >= 3
    hx, hy = 16 + (0.5 if k == 2 else 0), 10.5  # 머리 가운데
    bw = BODY_W[k]

    # --- 다리 · 신발 ---
    if k in (0, 4):
        for lx in (12.5, 17.5):
            cv.rect(lx - 2, 25, lx + 1, 28, 'pants')
            cv.rect(lx - 2, 29, lx + 1, 30, 'shoe')
    elif k == 2:
        cv.rect(13, 25, 17, 28, 'pants'); cv.rect(13, 29, 19, 30, 'shoe')
        cv.rect(15, 26, 15, 28, 'pants_b')
    else:
        cv.rect(11, 25, 14, 28, 'pants'); cv.rect(17, 25, 20, 28, 'pants')
        cv.rect(11, 29, 14, 30, 'shoe'); cv.rect(17, 29, 21 if k == 1 else 20, 30, 'shoe')
    # 바지 무늬
    for (x, y, c) in [(12, 25, 'pants_a'), (18, 26, 'pants_b'), (13, 27, 'pants_b'), (19, 28, 'pants_a'), (16, 25, 'pants_a'), (14, 28, 'pants_a')]:
        if cv.px[x, y][3]:
            cv.put(x, y, c)

    # --- 팔(후드 소매) : 몸 뒤쪽 팔 먼저 ---
    if k == 2:
        cv.rect(12, 17, 14, 23, 'hood_d')
    # --- 몸통: 후드티 + 조끼 ---
    cv.ellipse(16, 21, bw + 0.5, 5.2, 'hood', 'hood_d', -1 if k < 2 else 1)
    cv.rect(16 - bw, 18, 16 + bw - 1, 25, 'hood')
    if not back:
        vx0, vx1 = (16 - bw + 2, 16 + bw - 3) if k == 0 else (16 - bw + 1, 16 + bw - 2)
        cv.rect(vx0, 17, vx1, 25, 'vest')
        cv.rect(vx1, 18, vx1, 25, 'vest_d')
        # 퀼팅 점무늬
        for y in range(18, 26, 2):
            for x in range(int(vx0) + (y // 2) % 2, int(vx1), 2):
                cv.put(x, y, 'vest_dot')
        if k == 0:
            cv.rect(16, 17, 16, 25, 'zip')
            cv.rect(15, 17, 17, 17, 'hood')   # 후드 끈 자리
        elif k == 1:
            cv.rect(18, 17, 18, 25, 'zip')
    else:
        cv.rect(16 - bw + 2, 18, 16 + bw - 3, 25, 'vest')
        for y in range(19, 26, 2):
            for x in range(int(16 - bw + 2) + (y // 2) % 2, int(16 + bw - 3), 2):
                cv.put(x, y, 'vest_dot')
        cv.ellipse(16, 18, 4.5, 2.6, 'hood')   # 등에 늘어진 후드
        cv.ellipse(16, 18.4, 3, 1.4, 'hood_d')

    # --- 팔 · 손 ---
    if k in (0, 4):
        for ax in (16 - bw - 1.5, 16 + bw + 0.5):
            cv.rect(ax, 18, ax + 1, 23, 'hood')
            cv.rect(ax, 24, ax + 1, 24, 'skin')
    elif k == 2:
        cv.rect(16, 18, 18, 23, 'hood'); cv.rect(16, 18, 16, 23, 'hood_d')
        cv.rect(16, 24, 18, 24, 'skin')
    else:
        cv.rect(16 - bw - 1, 18, 16 - bw, 23, 'hood_d')
        cv.rect(16 + bw - 0.5, 18, 16 + bw + 0.5, 23, 'hood')
        cv.rect(16 + bw - 0.5, 24, 16 + bw + 0.5, 24, 'skin')

    # --- 귀(머리띠) : 뒤쪽 귀 먼저 ---
    if k == 2:
        ear(cv, 12, -1, False, k)
    # --- 머리 ---
    cv.ellipse(hx, hy, 7.2, 6.6, 'skin', 'skin_d', -1 if not back else 1)
    if not back:
        # 까까머리: 정수리 + 관자놀이까지
        for y in range(3, 17):
            for x in range(S):
                dx, dy = (x + 0.5 - hx) / 7.2, (y + 0.5 - hy) / 6.6
                if dx * dx + dy * dy > 1:
                    continue
                rel = x + 0.5 - (hx + fdx)          # 얼굴 가운데 기준
                hairline = 8 if abs(rel) < 4 else 9.5   # 이마는 높게, 관자놀이는 낮게
                behind = x + 0.5 < hx - 7.2 + fdx * 1.6  # 옆을 볼수록 뒤통수가 보임
                if y + 0.5 < hairline or (behind and y < 15):
                    cv.put(x, y, 'hair')
        # 머리 결
        pass  # 머리 결 점은 32px에서 지저분해 보여 뺐다
    else:
        cv.ellipse(hx, hy, 7.2, 6.6, 'hair', 'hair_l', 1)
        if k == 3:   # 뒤옆: 오른쪽 귀 · 볼이 살짝
            cv.rect(hx + 5, 10, hx + 6, 13, 'skin')
        cv.rect(14, 16, 17, 16, 'skin_d')    # 목덜미

    # --- 얼굴 ---
    if not back:
        fx = hx + fdx
        if k == 0:
            # 안경: 양쪽 렌즈
            for lx in (fx - 5, fx + 1):
                cv.rect(lx, 9, lx + 4, 12, 'glass'); cv.rect(lx + 1, 10, lx + 3, 11, 'lens')
                cv.rect(lx + 1, 11, lx + 3, 11, 'eye')          # 가늘게 뜬 눈
            cv.rect(fx - 1, 10, fx, 10, 'glass')                   # 코받침
            cv.put(fx - 6, 10, 'glass'); cv.put(fx + 5, 10, 'glass')
            cv.rect(fx - 1, 13, fx, 13, 'skin_d')                  # 코
            cv.put(fx - 6, 13, 'blush'); cv.put(fx + 5, 13, 'blush')
            cv.rect(fx - 2, 14, fx + 1, 14, 'stache')             # 콧수염
            cv.put(fx - 3, 15, 'stache'); cv.put(fx + 2, 15, 'stache')
            cv.rect(fx - 1, 15, fx, 15, 'skin_d')                  # 입
        elif k == 1:
            cv.rect(fx - 4, 9, fx - 1, 12, 'glass'); cv.rect(fx - 3, 10, fx - 2, 11, 'lens'); cv.rect(fx - 3, 11, fx - 2, 11, 'eye')
            cv.rect(fx + 1, 9, fx + 4, 12, 'glass'); cv.rect(fx + 2, 10, fx + 3, 11, 'lens'); cv.rect(fx + 2, 11, fx + 3, 11, 'eye')
            cv.put(fx, 10, 'glass')
            cv.rect(hx - 6, 10, fx - 5, 10, 'glass')              # 안경다리
            cv.put(hx - 5, 11, 'skin_d'); cv.put(hx - 5, 12, 'skin_d')  # 귀
            cv.rect(fx + 1, 13, fx + 1, 13, 'skin_d')
            cv.put(fx - 4, 13, 'blush'); cv.put(fx + 5, 13, 'blush')
            cv.rect(fx - 1, 14, fx + 2, 14, 'stache'); cv.put(fx + 3, 15, 'stache')
            cv.rect(fx, 15, fx + 1, 15, 'skin_d')
        else:  # 옆
            cv.rect(fx - 1, 9, fx + 2, 12, 'glass'); cv.rect(fx, 10, fx + 1, 11, 'lens'); cv.rect(fx, 11, fx + 1, 11, 'eye')
            cv.rect(hx - 4, 10, fx - 2, 10, 'glass')              # 안경다리
            cv.rect(hx - 4, 11, hx - 3, 13, 'skin_d')            # 귀
            cv.put(fx + 3, 12, 'skin'); cv.put(fx + 3, 13, 'skin_d')   # 코끝
            cv.put(fx - 1, 13, 'blush')
            cv.rect(fx + 1, 14, fx + 2, 14, 'stache'); cv.put(fx + 2, 15, 'skin_d')

    # --- 머리띠 · 여우 귀 ---
    if k == 0 or k == 4:
        ear(cv, hx - 5, -1.5, k == 0, k); ear(cv, hx + 5, 1.5, k == 0, k)
        for x in range(int(hx - 6), int(hx + 7)):
            cv.put(x, 5 if abs(x + 0.5 - hx) < 4 else 6, 'ear_d')
    elif k in (1, 3):
        ear(cv, hx - 4 + (1 if k == 1 else -1), -1.5, k == 1, k); ear(cv, hx + 4 + (1 if k == 1 else -1), 1.2, k == 1, k)
        for x in range(int(hx - 6), int(hx + 6)):
            cv.put(x, 5 if abs(x + 0.5 - hx) < 4 else 6, 'ear_d')
    else:
        ear(cv, hx + 1, 1.5, True, k)
        for y in range(4, 8):
            cv.put(hx + 1 - (y - 4) * 0.3, y + 1, 'ear_d')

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
