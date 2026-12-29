"""아이템 32×32 도트 아이콘 시트를 만든다.

그림은 아래 ART에 글자로 직접 찍는다(한 글자 = 한 칸, '.' = 빈칸). 최대 14×14.
스크립트가 그림을 EPX로 2배(28칸) 키워 대각선을 다듬고, 면 가장자리에 밝음 · 어둠 한 단계를 넣은 뒤
32×32 칸 가운데에 놓고 바깥 1px 외곽선(K)을 두른다. 게임은 이 칸을 16 크기로 그려 화면 2배에서 1:1로 보인다.
색은 PAL 안에서만 쓰고 반투명 · 섞인 색은 없다.
시트: 가로 8칸, ORDER 순서. 게임은 data/items.js의 GAME_DATA.item_icons로 칸을 찾는다.
실행: python tools/make_item_icons.py → assets/sprites/items.png, assets/sprites/items_preview.png
"""
from PIL import Image, ImageDraw
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CELL, COLS = 32, 8

PAL = {
    'K': (27, 22, 34),     # 외곽선
    'k': (43, 39, 53),     # 안쪽 짙은 선
    'd': (79, 76, 92),     # 짙은 회색
    'g': (141, 138, 153),  # 회색
    'l': (207, 203, 214),  # 옅은 회색
    'w': (248, 245, 238),  # 흰색
    'r': (216, 67, 47),    # 빨강
    'm': (242, 155, 181),  # 분홍
    'o': (232, 128, 58),   # 주황
    'y': (246, 207, 69),   # 노랑
    'Y': (255, 241, 168),  # 옅은 노랑
    'b': (138, 75, 38),    # 갈색
    'B': (90, 46, 23),     # 짙은 갈색
    't': (214, 164, 107),  # 황토
    'c': (73, 182, 230),   # 하늘
    'C': (191, 233, 247),  # 옅은 하늘
    'n': (42, 74, 138),    # 남색
    'G': (63, 191, 90),    # 초록
    'L': (166, 234, 143),  # 옅은 초록
    'p': (142, 106, 216),  # 보라
    'q': (92, 62, 160),    # 짙은 보라
    'R': (150, 40, 35),    # 짙은 빨강
    'N': (24, 42, 88),     # 짙은 남색
    'F': (34, 120, 62),    # 짙은 초록
    'P': (201, 181, 244),  # 옅은 보라
}

ART = {
    'fox_headband': [
        ".B..........B.",
        ".oo........oo.",
        ".omo......omo.",
        ".omoo....oomo.",
        ".ommo....ommo.",
        ".ommoo..oommo.",
        ".oooooBBooooo.",
        "BBBBB....BBBBB",
        "BB..........BB",
        "B............B",
        "B............B",
    ],
    'e_cigarette': [
        ".......ll.",
        "......l..l",
        ".......l..",
        "..kk......",
        "..kk......",
        ".gllg.....",
        ".gwlg.....",
        ".gwlg.....",
        ".gwlg.....",
        ".gccg.....",
        ".gwlg.....",
        ".gwlg.....",
        ".gllg.....",
        ".dddd.....",
    ],
    'pen_tablet': [
        "...........ww.",
        "..........wlw.",
        ".........wlw..",
        "........wlw...",
        "dddddddwlwdddd",
        "ddggggwlwggggd",
        "ddgggwlwgggggd",
        "ddggkwwggggggd",
        "ddggkkgggggggd",
        "ddgggggggggggd",
        "ddgggggggggggd",
        "dddddddddddddd",
    ],
    'pen_display': [
        "............w.",
        "...........wl.",
        "kkkkkkkkkkwlk.",
        "kCCCCCCCCwlCk.",
        "kCCCCCCCwlCCk.",
        "kCCCnnCkwCCCk.",
        "kCCnCCnkkCCCk.",
        "kCnCCCCnCCCCk.",
        "kCCCCCCCCCCCk.",
        "kkkkkkkkkkkkk.",
        "........ddd...",
        ".........ddd..",
        "........ddddd.",
    ],
    'herman_miller': [
        "dd..........",
        "dgd.........",
        "dgd.........",
        "dgd.........",
        "dgd.........",
        "dgd...ddddd.",
        ".dd...d.....",
        ".dgggggggggd",
        ".ddddddddddd",
        "......kk....",
        "......gg....",
        "......gg....",
        "...dddddddd.",
        "..kk..kk..kk",
    ],
    'stream_mic': [
        "..gggg..",
        ".glglgl.",
        ".lglglg.",
        ".glglgl.",
        ".lglglg.",
        ".glglgl.",
        ".rrrrrr.",
        ".dddddd.",
        "..dddd..",
        "...dd...",
        "...dd...",
        "...dd...",
        ".dddddd.",
    ],
    'webcam': [
        "..dddddddddd..",
        ".dddddddddddd.",
        "ddddkkkkddddGd",
        "dddknnnnkddddd",
        "dddknwnnkddddd",
        "dddknnnnkddddd",
        "ddddkkkkdddddd",
        ".dddddddddddd.",
        "..dddddddddd..",
        "......gg......",
        "....gggggg....",
    ],
    'ring_light': [
        "....YYYYYY....",
        "..YYyyyyyyYY..",
        ".Yyy......yyY.",
        ".Yy........yY.",
        "Yy..........yY",
        "Yy....dd....yY",
        "Yy....dd....yY",
        "Yy..........yY",
        ".Yy........yY.",
        ".Yyy......yyY.",
        "..YYyyyyyyYY..",
        "....YYddYY....",
        "......dd......",
        "....dddddd....",
    ],
    'dual_monitor': [
        "dddddddddddddd",
        "dCCyCCddwwwwwd",
        "dCCCCCddwnwwwd",
        "dCGCCCddwwnwwd",
        "dGGGCCddwwwnwd",
        "dGGGGCddwwwwwd",
        "dddddddddddddd",
        "..gg......gg..",
        ".gggg....gggg.",
    ],
    'mech_keyboard': [
        "dddddddddddddd",
        "dwwdwwdwwdoodd",
        "dlldlldlldbbdd",
        "dddddddddddddd",
        "dwwdwwdwwdwwdd",
        "dlldlldlldlldd",
        "dddddddddddddd",
        "dwwwwwwwwdwwdd",
        "dlllllllldlldd",
        "dddddddddddddd",
    ],
    'left_hand_device': [
        "pppppppppp..",
        "pPPpPPpPPp..",
        "pppppppppp..",
        "pPPpPPpPPpkk",
        "ppppppppppdk",
        "pPPpPPpPPpkk",
        "pppppppppp..",
        "pPPPPPPPPp..",
        "pppppppppp..",
    ],
    'wrist_guard': [
        ".wlllllllg.",
        "wllllllllg.",
        "nnnnnnnnnnn",
        "nnnnnnnnnng",
        "wllllllllg.",
        "wlllglllgg.",
        "wllllllllg.",
        "nnnnnnnnnnn",
        "nnnnnnnnnng",
        "wllllllllg.",
        ".wlllllllg.",
    ],
    'nc_headphones': [
        "....dddddd....",
        "..ddggggggdd..",
        ".dgg......ggd.",
        ".dg........gd.",
        "dg..........gd",
        "dg..........gd",
        "dddd......dddd",
        "dccd......dccd",
        "dccd......dccd",
        "dccd......dccd",
        "dddd......dddd",
    ],
    'iced_americano': [
        ".........k..",
        "........k...",
        ".......k....",
        ".wwwwwwkwww.",
        "wwwwwwwwwwww",
        "llllllllllll",
        ".CbbbbbbbbC.",
        ".CbwCbbbbbC.",
        ".CbCCbbwbbC.",
        "..CbbbbCCC..",
        "..CbbbbbbC..",
        "..CBBBBBBC..",
        "...CCCCCC...",
    ],
    'energy_drink': [
        "..llllll..",
        ".gwlllllg.",
        ".LGGGGGGG.",
        ".LGGGGyGG.",
        ".LGGGyyGG.",
        ".LGGyyGGG.",
        ".LGyyyyyG.",
        ".LGGGyyGG.",
        ".LGGyyGGG.",
        ".LGGyGGGG.",
        ".LGGGGGGG.",
        ".gllllllg.",
        "..gggggg..",
    ],
    'donation_alert': [
        "y.....oo.....y",
        ".y...oyyo...y.",
        "....oyYyyo....",
        "...oyYyyyyo...",
        "...oyYyyyyo...",
        "...oyyyyyyo...",
        "..oyyyyyyyyo..",
        ".oyyyyyyyyyyo.",
        ".oooooooooooo.",
        "......bb......",
    ],
    'stream_deck': [
        "ddddddddddddd",
        "dmrrdYyydCccd",
        "drrrdyyydcccd",
        "ddddddddddddd",
        "dLGGdPppdYood",
        "dGGGdpppdoood",
        "ddddddddddddd",
        "...ggggggg...",
        "..ggggggggg..",
    ],
    'reference_book': [
        "Bbbbbbbbbbb.",
        "Bbbbbbbbbbbw",
        "Bbwwwwwwbbbw",
        "Bbwkkkkwbbbw",
        "Bbwwwwwwbbbw",
        "Bbwkkkwwbbbw",
        "Bbwwwwwwbbbw",
        "Bbbbbbbbbbbw",
        "Bbbbbbbbbbbw",
        "Bbbbbbbbbbbw",
        "Bbbbbbbbbbbw",
        ".wwwrwwwwwww",
        "....r.......",
    ],
    'cat_headband': [
        ".d..........d.",
        ".dd........dd.",
        ".dmd......dmd.",
        ".dmmd....dmmd.",
        ".dmmmd..dmmmd.",
        ".dddddppddddd.",
        "ppppp....ppppp",
        "pp..........pp",
        "p............p",
        "p............p",
    ],
    'rabbit_headband': [
        "..ww......ww..",
        ".wmmw....wmmw.",
        ".wmmw....wmmw.",
        ".wmmw....wmmw.",
        ".wmmw....wmmw.",
        ".wmmw....wmmw.",
        "..wmw....wmw..",
        "..ww......ww..",
        ".mmwmmmmmmwmm.",
        "mm..........mm",
        "m............m",
        "m............m",
    ],
    'bolt_ear_headband': [
        "..........kk..",
        ".........kkk..",
        ".........kkk..",
        "........yyky..",
        "........yyyy..",
        "........yyyy..",
        "........yyyy..",
        "........yyyy..",
        ".yyyyyyyyyyyy.",
        "yy..........yy",
        "y............y",
        "y............y",
    ],
}
ORDER = list(ART) + ['coin', 'clippy', 'mouse']
ART['mouse'] = [  # 아이템이 아니라 2스테이지 장애물에만 쓴다
    ".......k......",
    "......k.......",
    ".......k......",
    "....wwwkwww...",
    "...wwwwkwwwl..",
    "...wwwwcwwwl..",
    "...wwwwcwwwl..",
    "...wwwwkwwwl..",
    "...ggggggggg..",
    "...wwwwwwwwl..",
    "...wwwwwwwwl..",
    "...wwwwwwwwl..",
    "...wwwwwwwll..",
    "....wwwwlll...",
]

# 골드 · 클리피: 비스듬히 누운 둥근 칩이라 글자로 찍지 않고 32칸에 바로 계산해 찍는다
ORDER.append('dinner')
ART['dinner'] = [  # 택모님의 저녁밥상: 밥 · 국 · 반찬이 놓인 작은 상
    "...ww....l....",
    "..wwww..l.....",
    ".wwwwww..l....",
    ".cccccc.gggggg",
    ".CCCCCC.groory",
    "..cccc..gggggg",
    "....GG...gggg.",
    "...LGGL.yooy..",
    "tttttttttttttt",
    "bbbbbbbbbbbbbb",
    ".BB........BB.",
    ".BB........BB.",
    ".b..........b.",
]
CHIP_COL = {'coin': dict(side='#a8740f', rim='#f6cf45', dot='#c98a14', ring='#c98a14', face='#f9dc6b', ink='#a8740f', hi='#fff1a8'),
            'clippy': dict(side='#0c4a6e', rim='#1597a8', dot='#fde047', ring='#0e5f7a', face='#38c6d8', ink='#f8fafc', hi='#a5f3fc')}
CHIP_LETTER = {'coin': ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.####'], 'clippy': ['.####', '#....', '#....', '#....', '#....', '#....', '.####']}


def chip(name):
    C, L = CHIP_COL[name], CHIP_LETTER[name]
    rgb = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    A, B, ang, thick = 14.0, 10.0, math.radians(-24), 4
    ca, sa = math.cos(ang), math.sin(ang)

    def uv(x, y):  # 앞면 타원 안의 자리(-1~1)
        dx, dy = x - 15.5, y - 14
        return (dx * ca + dy * sa) / A, (-dx * sa + dy * ca) / B
    im = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    for y in range(CELL):
        for x in range(CELL):
            u, v = uv(x, y)
            r = math.hypot(u, v)
            if r > 1:
                if any(math.hypot(*uv(x, y - k)) <= 1 for k in range(1, thick)):
                    im.putpixel((x, y), rgb(C['side']))
                continue
            col = C['rim']
            if r > 0.78:
                if int((math.atan2(v, u) + math.pi) / math.pi * 10) % 2:
                    col = C['dot']
            elif r > 0.68:
                col = C['ring']
            else:
                col = C['hi'] if r > 0.56 and u + v < -0.45 else C['face']
                i, j = math.floor(u * 5.6 + 2.5), math.floor(v * 7.2 + 3.5)
                if 0 <= j < 7 and 0 <= i < 5 and L[j][i] == '#':
                    col = C['ink']
            im.putpixel((x, y), rgb(col))
    solid = im.copy()
    for y in range(CELL):  # 바깥 외곽선
        for x in range(CELL):
            if not solid.getpixel((x, y))[3] and any(0 <= x + dx < CELL and 0 <= y + dy < CELL and solid.getpixel((x + dx, y + dy))[3]
                                                     for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                im.putpixel((x, y), PAL['K'] + (255,))
    return im


# 2배로 키울 때 계단을 매끄럽게(EPX/Scale2x: 새 색 없이 대각선을 다듬는다)
def epx(g):
    h, w = len(g), len(g[0])
    at = lambda y, x: g[y][x] if 0 <= y < h and 0 <= x < w else None
    out = [[None] * (w * 2) for _ in range(h * 2)]
    for y in range(h):
        for x in range(w):
            P, A, B, C, D = g[y][x], at(y - 1, x), at(y, x + 1), at(y, x - 1), at(y + 1, x)
            q = [P, P, P, P]
            if C == A and C != D and A != B: q[0] = A
            if A == B and A != C and B != D: q[1] = B
            if D == C and D != B and C != A: q[2] = C
            if B == D and B != A and D != C: q[3] = D
            out[y * 2][x * 2], out[y * 2][x * 2 + 1], out[y * 2 + 1][x * 2], out[y * 2 + 1][x * 2 + 1] = q
    return out


# 면에 빛: 위 · 왼쪽 가장자리는 한 단계 밝게, 아래 · 오른쪽 가장자리는 한 단계 어둡게(두께 3칸 넘는 곳만)
LIGHTER = {'d': 'g', 'g': 'l', 'l': 'w', 'B': 'b', 'b': 't', 't': 'Y', 'o': 'y', 'y': 'Y', 'r': 'o', 'R': 'r',
           'n': 'c', 'N': 'n', 'c': 'C', 'G': 'L', 'F': 'G', 'p': 'P', 'q': 'p', 'k': 'd'}
DARKER = {'w': 'l', 'l': 'g', 'g': 'd', 'd': 'k', 'Y': 'y', 'y': 'o', 'o': 'b', 't': 'b', 'b': 'B', 'r': 'R',
          'C': 'c', 'c': 'n', 'n': 'N', 'L': 'G', 'G': 'F', 'P': 'p', 'p': 'q'}


def shade(g):
    h, w = len(g), len(g[0])
    at = lambda y, x: g[y][x] if 0 <= y < h and 0 <= x < w else None
    out = [r[:] for r in g]
    for y in range(h):
        for x in range(w):
            c = g[y][x]
            if not c:
                continue
            if (at(y + 1, x) != c and at(y - 1, x) == c and at(y - 2, x) == c) or \
               (at(y, x + 1) != c and at(y, x - 1) == c and at(y, x - 2) == c):
                out[y][x] = DARKER.get(c, c)
            elif (at(y - 1, x) != c and at(y + 1, x) == c and at(y + 2, x) == c) or \
                 (at(y, x - 1) != c and at(y, x + 1) == c and at(y, x + 2) == c):
                out[y][x] = LIGHTER.get(c, c)
    return out


def icon(rows):
    h, w = len(rows), max(len(r) for r in rows)
    assert h <= 14 and w <= 14, (h, w)
    for r in rows:
        assert len(r) == w, ('줄 길이가 다름', r)
    g = shade(epx([[ch if ch != '.' else None for ch in r] for r in rows]))
    H, Wd = len(g), len(g[0])
    ox, oy = (CELL - Wd) // 2, (CELL - H) // 2
    grid = [[None] * CELL for _ in range(CELL)]
    for y in range(H):
        for x in range(Wd):
            grid[oy + y][ox + x] = g[y][x]
    out = [r[:] for r in grid]
    for y in range(CELL):  # 바깥 외곽선: 빈칸 중 위아래양옆에 그림이 닿는 칸
        for x in range(CELL):
            if grid[y][x] is None and any(0 <= y + dy < CELL and 0 <= x + dx < CELL and grid[y + dy][x + dx]
                                          for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out[y][x] = 'K'
    im = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    for y in range(CELL):
        for x in range(CELL):
            if out[y][x]:
                im.putpixel((x, y), PAL[out[y][x]] + (255,))
    return im


def main():
    n = len(ORDER)
    rows = (n + COLS - 1) // COLS
    sheet = Image.new('RGBA', (COLS * CELL, rows * CELL), (0, 0, 0, 0))
    for i, iid in enumerate(ORDER):
        sheet.paste(chip(iid) if iid in CHIP_COL else icon(ART[iid]), ((i % COLS) * CELL, (i // COLS) * CELL))
    sheet.save(os.path.join(ROOT, 'assets', 'sprites', 'items.png'))
    # 미리보기: 밝은 바닥 · 어두운 바닥에 2배(게임 크기), 그리고 칸 좌표 격자 붙은 8배 확대본
    pv = Image.new('RGBA', (COLS * 40, rows * 40 * 2), (0, 0, 0, 255))
    d = ImageDraw.Draw(pv)
    d.rectangle((0, 0, COLS * 40, rows * 40), fill=(226, 222, 210))
    d.rectangle((0, rows * 40, COLS * 40, rows * 80), fill=(40, 36, 44))
    for i in range(n):
        ic = sheet.crop(((i % COLS) * CELL, (i // COLS) * CELL, (i % COLS + 1) * CELL, (i // COLS + 1) * CELL))
        for base in (0, rows * 40):
            pv.alpha_composite(ic, ((i % COLS) * 40 + 4, base + (i // COLS) * 40 + 4))
    pv.save(os.path.join(ROOT, 'assets', 'sprites', 'items_preview.png'))
    Z = 8
    big = Image.new('RGBA', (COLS * CELL * Z, rows * CELL * Z), (236, 232, 222, 255))
    for y in range(sheet.height):
        for x in range(sheet.width):
            if ((x + y) % 2) and sheet.getpixel((x, y))[3] == 0:
                ImageDraw.Draw(big).rectangle((x * Z, y * Z, x * Z + Z - 1, y * Z + Z - 1), fill=(222, 216, 204, 255))
    big.alpha_composite(sheet.resize(big.size, Image.NEAREST))
    bd = ImageDraw.Draw(big)
    for x in range(0, big.width, Z):
        bd.line((x, 0, x, big.height), fill=(150, 150, 150, 255) if (x // Z) % CELL else (220, 40, 40, 255))
    for y in range(0, big.height, Z):
        bd.line((0, y, big.width, y), fill=(150, 150, 150, 255) if (y // Z) % CELL else (220, 40, 40, 255))
    for i, iid in enumerate(ORDER):
        bd.text(((i % COLS) * CELL * Z + 3, (i // COLS) * CELL * Z + 2), f'{i} {iid}', fill=(200, 0, 0, 255))
    os.makedirs(os.path.join(ROOT, 'tmp'), exist_ok=True)
    big.save(os.environ.get('ICON_BIG', os.path.join(ROOT, 'tmp', 'items_big.png')))
    print('icons', n, 'order', ORDER)


if __name__ == '__main__':
    main()
