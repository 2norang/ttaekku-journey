# 차세인 2페이즈(변신) 시트: 금발 · 흰 셔츠 · 남색 넥타이. 사용자가 준 아바타 그림을 보고 손으로 찍은 도트(게임은 오른쪽을 보는 그림이 기본이라 좌우를 뒤집었다).
# 줄마다 '글자+개수'로 적는다(가로 28). 칸 여덟 개(정면 넷 + 옆모습 넷, 넷은 대기 · 걸음 · 예고 · 공격)는 refpix.py가 앉힌다.
#   python tools/pixelcore/chasein2_px.py [out.png] [preview.png]   ← 바꾼 뒤 python tools/make_masks.py
import copy
import re
import sys
from refpix import lay, cell, save_sheet

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/sprites/boss_chasein2.png'
PREVIEW = sys.argv[2] if len(sys.argv) > 2 else None
K = {'k': (24, 20, 24), 'y': (250, 225, 138), 'h': (255, 241, 184), 'o': (226, 186, 92), 's': (248, 222, 208), 'S': (228, 186, 172),
     'b': (255, 158, 178), 'M': (176, 96, 126), 'w': (255, 255, 255), 'W': (208, 214, 228), 'n': (38, 48, 104), 'N': (34, 42, 56), 'c': (70, 78, 96)}
WIDTH, LEGS, SPLIT = 28, 39, 14
ROWS = """
.9 k10 .9
.6 k3 y10 k3 .6
.5 k1 y16 k2 .4
.4 k1 y19 k1 .3
.3 k1 y21 k1 .2
.2 k1 y22 k1 .2
.1 k1 y24 k1 .1
.1 k1 y12 k1 y4 k1 y7 k1
k1 y11 k1 s1 k1 y4 k1 s1 k1 y5 k1
k1 y10 k1 s2 k1 y4 k1 s2 k1 y4 k1
k1 y9 k1 s3 k1 y4 k1 s3 k1 y3 k1
k1 y8 k1 s4 k1 y4 k1 s3 k1 y3 k1
k1 y7 k1 s5 k1 o4 k1 s4 k1 y2 k1
k1 y6 k1 s6 k6 s4 k1 y2 k1
k1 y5 k1 s6 k3 s5 k3 s1 k1 y1 k1
k1 y6 k1 s5 k2 s6 k2 s2 k1 y1 k1
k1 y2 k4 y1 k1 s4 k2 s6 k2 s2 k2 .1
k1 y1 k1 s4 k1 s5 k2 s6 k2 s3 k1 .1
k1 y1 k1 s1 S2 s1 k1 s2 b3 s10 b3 s1 k1
k1 y1 k1 s1 S1 s5 b3 s2 k5 s3 b3 s1 k1
k1 y1 k1 s2 S1 s9 k1 M3 k1 s7 k1
k1 y2 k1 s11 k1 M3 k1 s6 k1 .1
k1 y3 k3 s9 k3 s6 k1 .2
k1 y6 k2 S14 k2 .3
k1 y6 k18 .3
k1 y5 k1 w5 k1 w1 n2 w1 k1 w2 k1 o4 k1 .2
k1 y4 k1 w7 k1 n2 k1 w4 k1 o3 k1 .2
k1 y4 k1 w3 k4 w1 n2 w4 k4 y1 k1 .2
k1 y4 k1 w2 k1 s4 k1 n2 w3 k1 s4 k2 .2
k1 y4 k1 w2 k1 s3 S1 k1 n2 w3 k1 s3 S1 k2 .2
k1 y5 k1 W2 k4 w1 n2 w3 k5 y1 k1 .2
k1 y6 k2 w5 n2 w3 k1 y5 k1 .2
k1 y7 k1 W1 w4 n2 w2 W1 k1 y5 k1 .2
k1 y7 k1 W5 k2 W3 k1 y5 k1 .2
k1 y7 k12 y5 k1 .2
k1 y6 k1 N12 k1 y4 k1 .2
k1 y6 k1 N12 k1 y4 k1 .2
k1 o6 k1 N12 k1 o4 k1 .2
.1 k7 N12 k5 .3
.8 k1 N4 k2 N4 k1 .8
.8 k1 N4 k2 N4 k1 .8
.8 k1 N4 k2 N4 k1 .8
.7 k6 .2 k6 .7
.7 k1 c4 k1 .2 k1 c4 k1 .7
.7 k6 .2 k6 .7
""".strip().split('\n')
# 머리카락 결: 정수리의 밝은 띠와 아래로 흐르는 그늘
HAIR = [(2, 9, 'hhhhhh'), (3, 7, 'hhhhh'), (4, 6, 'hhh'), (5, 5, 'hh'), (6, 4, 'hh'), (7, 4, 'h'), (6, 21, 'oo'), (7, 23, 'oo'), (8, 24, 'oo'), (9, 25, 'o'),
        (9, 17, 'o'), (10, 17, 'o'), (11, 17, 'o')] + [(j, 1, 'o') for j in range(12, 37)] + [(j, 4, 'o') for j in range(30, 37)] + [(j, 22, 'o') for j in range(31, 37)]
# 예고: 눈을 질끈 감는다
SQUINT = [(14, 13, 'sss'), (14, 21, 'sss'), (15, 13, 'ss'), (15, 21, 'ss'), (16, 12, 'kkkk'), (16, 20, 'kkkk'), (17, 13, 'ss'), (17, 21, 'ss')]
# 공격: 입을 크게 벌리고 앞손을 옆으로 뻗는다
SHOUT = [(19, 14, 'kkkkkkk'), (20, 14, 'kMMMMMk'), (21, 14, 'kMMMMMk'), (22, 15, 'kkkkk')]
POINT = [(26, 20, 'kkkkkkkkkkkkk'), (27, 19, 'wwwwwwwwwksssk'), (28, 19, 'wwwwwwwwwksssk'), (29, 19, 'WWWWWWWWWkSSSk'), (30, 19, 'kkkkkkkkkkkkk')]


# 정면: 왼쪽 절반(14칸)만 적고 뒤집어 붙인다
FRONT = """
.9 k5
.6 k3 y5
.5 k1 y8
.4 k1 y9
.3 k1 y10
.2 k1 y11
.1 k1 y12
.1 k1 y8 k1 y3
k1 y8 k2 y3
k1 y7 k1 s1 k1 y3
k1 y6 k1 s2 k1 y3
k1 y5 k1 s3 k1 y3
k1 y4 k1 s4 k1 o3
k1 y4 k1 s4 k4
k1 y3 k1 s3 k3 s3
k1 y3 k1 s4 k2 s3
k1 y3 k1 s4 k2 s3
k1 y3 k1 s4 k2 s3
k1 y3 k1 s1 b3 s5
k1 y3 k1 s1 b3 s2 k3
k1 y3 k1 s6 k1 M2
k1 y4 k1 s5 k1 M2
k1 y4 k2 s5 k2
k1 y5 k2 S6
k1 y6 k7
k1 y5 k1 w4 k1 w1 n1
k1 y4 k1 w6 k1 n1
k1 y4 k1 w2 k4 w1 n1
k1 y4 k1 w1 k1 s4 k1 n1
k1 y4 k1 w1 k1 S4 k1 n1
k1 y5 k1 W1 k4 w1 n1
k1 y6 k1 w5 n1
k1 y7 k1 w4 n1
k1 y7 k1 W4 k1
k1 y7 k6
k1 y7 k1 N5
k1 y7 k1 N5
k1 o7 k1 N5
.1 k8 N5
.8 k1 N4 k1
.8 k1 N4 k1
.8 k1 N4 k1
.7 k6 .1
.7 k1 c4 k1 .1
.7 k6 .1
""".strip().split('\n')
F_HAIR = [(2, 9, 'hhhhhh'), (3, 7, 'hhhhh'), (4, 6, 'hhh'), (5, 5, 'hh'), (6, 4, 'hh'), (9, 13, 'o'), (10, 13, 'o'), (11, 13, 'o')] + [
    (j, i, 'o') for j in range(14, 37) for i in (1, 26)] + [(j, i, 'o') for j in range(30, 37) for i in (4, 23)]
F_SQUINT = [(14, 8, 'sss'), (14, 17, 'sss'), (15, 9, 'ss'), (15, 17, 'ss'), (16, 8, 'kkkk'), (16, 16, 'kkkk'), (17, 9, 'ss'), (17, 17, 'ss')]
F_SHOUT = [(19, 10, 'kkkkkkkk'), (20, 10, 'kMMMMMMk'), (21, 10, 'kMMMMMMk'), (22, 11, 'kkkkkk')]
F_POINT = [(26, 20, 'kkkkkkkkkkkk'), (27, 15, 'wwwwwwwwwwwwwksssk'), (28, 15, 'wwwwwwwwwwwwwksssk'), (29, 15, 'wWWWWWWWWWWWWkSSSk'), (30, 15, 'wwwwwkkkkkkkkkkkkk')]


def front_grid():
    g = [[ch for ch, n in re.findall(r'(\D)(\d+)', r.replace(' ', '')) for _ in range(int(n))] for r in FRONT]
    assert all(len(r) == WIDTH // 2 for r in g), [(j, len(r)) for j, r in enumerate(g) if len(r) != WIDTH // 2]
    g = [r + r[::-1] for r in g]
    lay(g, F_HAIR)
    return g


def grid():
    g = [[ch for ch, n in re.findall(r'(\D)(\d+)', r.replace(' ', '')) for _ in range(int(n))] for r in ROWS]
    assert all(len(r) == WIDTH for r in g), [(j, len(r)) for j, r in enumerate(g) if len(r) != WIDTH]
    lay(g, HAIR)
    return g


def frames(g, squint_=SQUINT, shout=SHOUT, point=POINT):
    squint = copy.deepcopy(g); lay(squint, squint_)
    attack = copy.deepcopy(g); lay(attack, shout); lay(attack, point)
    return [cell(f, K, WIDTH, LEGS, dy, dr, SPLIT) for f, dy, dr in ((g, 0, 0), (g, -1, -1), (squint, 1, 0), (attack, -1, 0))]


if __name__ == '__main__':
    save_sheet(frames(front_grid(), F_SQUINT, F_SHOUT, F_POINT) + frames(grid()), OUT, PREVIEW)
    print('wrote', OUT)
