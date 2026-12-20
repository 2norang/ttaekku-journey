"""보스의 화난 눈(검은 테두리 + 붉게 빛나는 눈)을 투명한 시트로 만든다: assets/sprites/boss_이름_eyes.png
게임은 2페이즈부터 보스 그림 위에 이 시트를 겹쳐 그린다(src/game.js drawBody의 eyes). 보스 그림은 건드리지 않는다.

실행: python tools/make_boss_eyes.py   ← 보스 그림에서 눈 자리가 바뀌었을 때
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# 왼쪽 눈 모양(오른쪽은 뒤집는다). 윗선이 코 쪽으로 내려와 노려본다. # 테두리 · r 붉은색 · o 밝은 붉은색 · w 빛나는 점
WIDE = ['##....', '#r##..', '#orr##', '#rwor#', '.####.']
SLIM = ['##...', '#r##.', '#orr#', '#rwr#', '.###.']
INK = {'#': (10, 4, 6, 255), 'r': (214, 18, 24, 255), 'o': (255, 74, 50, 255), 'w': (255, 226, 170, 255)}
HALO = (255, 30, 30, 110)
BLACK = (0, 0, 0)
# left · right: 눈의 왼쪽 위(0번 칸) / dy: 칸마다 얼굴이 오르내린 만큼 / wipe: 원래 눈을 지울 자리(눈의 왼쪽 위에서 x0, y0, x1, y1)와 그 색 → 채울 피부색
BOSSES = {
    'bdpia':   dict(eye=WIDE, left=(17, 21), right=(24, 21), dy=[0, -1, 1, -1], wipe=(0, 0, 6, 6), ink=[BLACK], skin=(250, 250, 248)),
    'inorang': dict(eye=WIDE, left=(15, 10), right=(26, 10), dy=[0, -1, 1, -1], wipe=(0, 1, 6, 5), ink=[BLACK], skin=(252, 236, 145)),
    'chasein': dict(eye=WIDE, left=(16, 17), right=(26, 17), dy=[0, -1, 1, -1], wipe=(0, 0, 6, 5), ink=[(84, 18, 22)], skin=(255, 255, 255)),
    'mokbird': dict(eye=WIDE, left=(16, 19), right=(26, 19), dy=[0, -1, 1, -1, -1, 0, 1, 0], wipe=(0, 1, 6, 5), ink=[BLACK], skin=(220, 194, 210)),
    'jumun':   dict(eye=WIDE, left=(15, 25), right=(26, 25), dy=[0, -1, 1, -1], wipe=(0, 0, 6, 4), ink=[(28, 26, 28), (160, 60, 52)], skin=(253, 146, 90)),
    'garyang': dict(eye=SLIM, left=(17, 23), right=(25, 23), dy=[0, -1, 1, -1], wipe=(0, 1, 5, 5), ink=[BLACK], skin=(250, 230, 216)),
    'neogul':  dict(eye=WIDE, left=(14, 16), right=(24, 16), dy=[0, -1, 1, -1], wipe=(0, 0, 6, 4), ink=[BLACK, (242, 242, 242)], skin=(78, 64, 54),
                    side=((28, 15), [0, 1, 0, 1])),  # 4~7칸은 옆모습으로 달리기: 눈 하나
}


def main():
    for name, b in BOSSES.items():
        src = Image.open(os.path.join(ROOT, 'assets', 'sprites', f'boss_{name}.png')).convert('RGBA')
        cell, out = src.height, Image.new('RGBA', src.size, (0, 0, 0, 0))
        eyes = [(f, x, y + dy, flip) for f, dy in enumerate(b['dy']) for (x, y), flip in ((b['left'], False), (b['right'], True))]
        if 'side' in b:
            (x, y), dys = b['side']
            eyes += [(4 + i, x, y + dy, False) for i, dy in enumerate(dys)]
        assert len({e[0] for e in eyes}) == src.width // cell, name
        for f, ex, ey, flip in eyes:
            ox = f * cell + ex
            x0, y0, x1, y1 = b['wipe']
            for y in range(y0, y1):
                for x in range(x0, x1):
                    if src.getpixel((ox + x, ey + y))[:3] in b['ink']:
                        out.putpixel((ox + x, ey + y), b['skin'] + (255,))
            rows = [r[::-1] for r in b['eye']] if flip else b['eye']
            dots = {(x, y): c for y, r in enumerate(rows) for x, c in enumerate(r) if c != '.'}
            for x, y in {(x + i, y + j) for x, y in dots for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))} - set(dots):  # 눈 둘레로 번지는 붉은 빛
                p = (ox + x, ey + y)
                if src.getpixel(p)[3] > 0:
                    under = out.getpixel(p)
                    k = HALO[3] / 255
                    out.putpixel(p, tuple(round(under[i] * (1 - k) + HALO[i] * k) for i in range(3)) + (255,) if under[3] else HALO)
            for (x, y), c in dots.items():
                out.putpixel((ox + x, ey + y), INK[c])
        out.save(os.path.join(ROOT, 'assets', 'sprites', f'boss_{name}_eyes.png'))
        print(name, src.width // cell)


if __name__ == '__main__':
    main()
