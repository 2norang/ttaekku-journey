"""채팅에서 조작을 안내하는 나이트봇의 프로필 도트(22×22) → assets/sprites/nightbot.png
실행: python tools/make_nightbot.py"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = '''
........bbbbbb........
.....bbbbbbbbbbbb.....
....bbbbbbbbbbbbbb....
...bbWbbbbbbbbbbWbb...
..bbbWbbbbbbbbbbWbbb..
.bbbbWbbWWWWWWbbWbbbb.
.bbbbWWWWWWWWWWWWbbbb.
.bbbWWWWWWWWWWWWWWbbb.
bbbWWWWeeWWeeWWWWWWbbb
bbbWWWWeeWWeeWWWWWWbbb
bbWWWWWeeWWeeWWWWWWWbb
bbWWWWWeeWWeeWWWWWWWbb
bbbWWWWWWWWWWWWWWWWbbb
bbbbWWWWWWWWWWWWWWbbbb
.bbbbbssssssssssbbbbb.
.bbWWbWWWWWWWWWWbWWbb.
.bbbWWWWWWWWWWWWWWbbb.
..bbbbWWWWWWWWWWbbbb..
...bbbbWWWWWWWWbbbb...
....bbbbbWWWWbbbbb....
.....bbbbbbbbbbbb.....
........bbbbbb........
'''.split()
INK = {'b': (44, 74, 110), 'W': (255, 255, 255), 'e': (27, 48, 82), 's': (190, 202, 218)}

im = Image.new('RGBA', (22, 22), (0, 0, 0, 0))
assert len(ART) == 22 and all(len(r) == 22 for r in ART)
for y, row in enumerate(ART):
    for x, c in enumerate(row):
        if c != '.':
            im.putpixel((x, y), INK[c] + (255,))
im.save(os.path.join(ROOT, 'assets', 'sprites', 'nightbot.png'))
