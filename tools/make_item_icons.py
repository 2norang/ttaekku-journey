"""아이템 16×16 도트 아이콘 시트를 만든다.

그림은 아래 ART에 글자로 직접 찍는다(한 글자 = 한 칸, '.' = 빈칸). 최대 14×14.
스크립트가 그림을 16×16 칸 가운데에 놓고 바깥 1px 외곽선(K)을 두른다.
색은 PAL 안에서만 쓰고 반투명 · 섞인 색은 없다.
시트: 가로 8칸, ORDER 순서. 게임은 data/items.js의 GAME_DATA.item_icons로 칸을 찾는다.
실행: python tools/make_item_icons.py → assets/sprites/items.png, assets/sprites/items_preview.png
"""
from PIL import Image, ImageDraw
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CELL, COLS = 16, 8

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
        "..........yy..",
        ".........yyy..",
        ".........yoy..",
        "........yyoy..",
        "........yoyy..",
        "........yooy..",
        "........yyoy..",
        "........yoyy..",
        ".nnnnnnnyyyyn.",
        "nn..........nn",
        "n............n",
        "n............n",
    ],
    'coin': [
        "...yyyyy...",
        ".yyYYYYYyy.",
        ".yYYkkkyyo.",
        "yYYkYYYkyyo",
        "yYYkYkYkyyo",
        "yYYkYkYkyyo",
        "yYyykkkyyyo",
        "yYyyykyyyyo",
        ".yyyyyyyyo.",
        ".yyyyyyyoo.",
        "...ooooo...",
    ],
}
ORDER = list(ART)


def icon(rows):
    h, w = len(rows), max(len(r) for r in rows)
    assert h <= 14 and w <= 14, (h, w)
    for r in rows:
        assert len(r) == w, ('줄 길이가 다름', r)
    ox, oy = (CELL - w) // 2, (CELL - h) // 2
    grid = [[None] * CELL for _ in range(CELL)]
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != '.':
                grid[oy + y][ox + x] = ch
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
        sheet.paste(icon(ART[iid]), ((i % COLS) * CELL, (i // COLS) * CELL))
    sheet.save(os.path.join(ROOT, 'assets', 'sprites', 'items.png'))
    # 미리보기: 밝은 바닥 · 어두운 바닥에 2배(게임 크기), 그리고 칸 좌표 격자 붙은 8배 확대본
    pv = Image.new('RGBA', (COLS * 40, rows * 40 * 2), (0, 0, 0, 255))
    d = ImageDraw.Draw(pv)
    d.rectangle((0, 0, COLS * 40, rows * 40), fill=(226, 222, 210))
    d.rectangle((0, rows * 40, COLS * 40, rows * 80), fill=(40, 36, 44))
    for i in range(n):
        ic = sheet.crop(((i % COLS) * CELL, (i // COLS) * CELL, (i % COLS + 1) * CELL, (i // COLS + 1) * CELL)).resize((32, 32), Image.NEAREST)
        for base in (0, rows * 40):
            pv.alpha_composite(ic, ((i % COLS) * 40 + 4, base + (i // COLS) * 40 + 4))
    pv.save(os.path.join(ROOT, 'assets', 'sprites', 'items_preview.png'))
    Z = 12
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
    big.save(os.environ.get('ICON_BIG', os.path.join(ROOT, 'tmp', 'items_big.png')))
    print('icons', n, 'order', ORDER)


if __name__ == '__main__':
    main()
