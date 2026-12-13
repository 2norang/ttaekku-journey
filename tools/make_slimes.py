"""엑스트라 택청자 슬라임 9종(24×24): 말랑한 물방울 몸 + 외곽선 + 위 왼쪽 빛 + 눈 · 입, 종마다 장식 하나.
참고(assets/ref/slime_ref.png)는 느낌만 보고 새로 그린다. python tools/make_slimes.py"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SP = os.path.join(ROOT, 'assets', 'sprites')
K = (28, 25, 23)
# 몸 반폭(줄마다): 꼭대기가 살짝 뾰족한 물방울, 바닥은 납작
HALF = [1, 3, 5, 6, 7, 8, 8, 9, 9, 9, 9, 9, 9, 8, 7]
TOP = 23 - len(HALF)  # 몸 첫 줄
CX = 12
VARIANTS = {
    'slime_blue':   ((96, 165, 250), (37, 99, 235), (191, 219, 254), None),
    'slime_red':    ((248, 113, 113), (220, 38, 38), (254, 202, 202), None),
    'slime_sprout': ((180, 132, 86), (120, 83, 50), (222, 184, 135), 'sprout'),
    'slime_bolt':   ((125, 211, 252), (14, 165, 233), (224, 242, 254), 'bolt'),
    'slime_mask':   ((74, 222, 128), (22, 163, 74), (187, 247, 208), 'mask'),
    'slime_horn':   ((239, 68, 68), (153, 27, 27), (252, 165, 165), 'horn'),
    'slime_halo':   ((226, 232, 240), (148, 163, 184), (255, 255, 255), 'halo'),
    'slime_crown':  ((251, 146, 60), (194, 65, 12), (254, 215, 170), 'crown'),
    'slime_star':   ((253, 186, 116), (234, 88, 12), (255, 237, 213), 'star'),
}


def draw(base, dark, light, deco):
    im = Image.new('RGBA', (24, 24), (0, 0, 0, 0))
    put = lambda x, y, c: 0 <= x < 24 and 0 <= y < 24 and im.putpixel((x, y), c + (255,))
    body = set()
    for i, h in enumerate(HALF):
        for x in range(CX - h, CX + h):
            body.add((x, TOP + i))
    for (x, y) in body:  # 그늘: 아래 3줄 · 오른쪽 가장자리
        i = y - TOP
        edge = x >= CX + HALF[i] - 2 or i >= len(HALF) - 2
        put(x, y, dark if edge else base)
    for (x, y) in [(CX - 4, TOP + 5), (CX - 5, TOP + 6), (CX - 5, TOP + 7), (CX - 3, TOP + 4)]:
        put(x, y, light)  # 빛
    for (x, y) in body:  # 외곽선
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + dx, y + dy) not in body:
                put(x + dx, y + dy, K)
    ey = TOP + 8
    if deco == 'mask':
        for x in range(CX - 6, CX + 6):
            put(x, ey + 3, K); put(x, ey + 4, K)
        put(CX - 1, ey + 3, (245, 245, 244)); put(CX, ey + 4, (245, 245, 244))
    for ex in (CX - 4, CX + 2):  # 눈 2×2 + 흰 점
        put(ex, ey, K); put(ex, ey + 1, K); put(ex + 1, ey, (245, 245, 244)); put(ex + 1, ey + 1, K)
    if deco != 'mask':
        put(CX - 1, ey + 3, K); put(CX, ey + 3, K)  # 입
        put(CX - 6, ey + 2, (249, 168, 212)); put(CX + 5, ey + 2, (249, 168, 212))  # 볼
    t = TOP - 1
    if deco == 'sprout':
        G, g = (74, 222, 128), (22, 101, 52)
        for (x, y, c) in [(CX - 1, t, g), (CX - 1, t - 1, g), (CX - 3, t - 2, G), (CX - 2, t - 2, G), (CX, t - 2, G), (CX + 1, t - 2, G),
                          (CX - 4, t - 3, G), (CX - 3, t - 3, g), (CX + 1, t - 3, g), (CX + 2, t - 3, G)]:
            put(x, y, c)
    elif deco == 'bolt':
        Y = (250, 204, 21)
        for (x, y) in [(CX + 3, t - 1), (CX + 2, t), (CX + 3, t), (CX + 4, t), (CX + 3, t + 1)]:
            put(x, y, Y)
        for (x, y) in [(CX - 9, TOP + 6), (CX - 10, TOP + 7), (CX - 9, TOP + 8), (CX + 9, TOP + 9), (CX + 10, TOP + 10), (CX + 9, TOP + 11)]:
            put(x, y, (56, 189, 248))
    elif deco == 'horn':
        for (x, y) in [(CX - 5, TOP + 2), (CX - 6, TOP + 1), (CX - 6, TOP), (CX + 4, TOP + 2), (CX + 5, TOP + 1), (CX + 5, TOP)]:
            put(x, y, (127, 29, 29))
    elif deco == 'halo':
        Yh = (250, 204, 21)
        for x in range(CX - 4, CX + 4):
            put(x, t - 2, Yh); put(x, t - 4, Yh)
        put(CX - 5, t - 3, Yh); put(CX + 4, t - 3, Yh)
    elif deco == 'crown':
        Y, y2 = (250, 204, 21), (202, 138, 4)
        for x in range(CX - 4, CX + 4):
            put(x, t, y2); put(x, t - 1, Y)
        for x in (CX - 4, CX - 1, CX + 2):
            put(x, t - 2, Y); put(x + 1, t - 2, Y)
        put(CX - 1, t - 3, Y)
    elif deco == 'star':
        Y = (250, 204, 21)
        for (x, y) in [(CX + 3, t - 3), (CX + 2, t - 2), (CX + 3, t - 2), (CX + 4, t - 2), (CX + 1, t - 1), (CX + 2, t - 1), (CX + 3, t - 1), (CX + 4, t - 1), (CX + 5, t - 1), (CX + 2, t), (CX + 4, t)]:
            put(x, y, Y)
    return im


def main():
    for name, (b, d, l, deco) in VARIANTS.items():
        draw(b, d, l, deco).save(os.path.join(SP, name + '.png'))
    print('slimes', len(VARIANTS))


if __name__ == '__main__':
    main()
