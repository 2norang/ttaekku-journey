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

# ---------- 맵에 들어온 몸(64×64, 크기 32로 그려 화면과 1:1) → assets/sprites/nightbot_body.png ----------
from PIL import ImageDraw, ImageFilter
L, WH, SH, NV, SKY, SKY2 = (27, 48, 82), (255, 255, 255), (196, 210, 228), (44, 74, 110), (62, 166, 255), (165, 220, 255)
b = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
d = ImageDraw.Draw(b)
d.fontmode = '1'
for x in (17, 45):  # 더듬이 · 끝의 불빛
    d.rectangle((x, 8, x + 2, 18), fill=WH)
    d.rectangle((x - 1, 3, x + 3, 7), fill=SKY); d.rectangle((x, 4, x + 1, 5), fill=SKY2)
for x0, x1 in ((6, 15), (48, 57)):  # 팔
    d.ellipse((x0, 41, x1, 51), fill=WH); d.arc((x0, 41, x1, 51), 20, 160, fill=SH, width=2)
d.ellipse((16, 34, 47, 58), fill=WH); d.chord((16, 34, 47, 58), 25, 155, fill=SH)  # 몸통
d.rectangle((27, 46, 36, 50), fill=SKY); d.rectangle((28, 47, 31, 48), fill=SKY2)  # 가슴 표시등
d.rounded_rectangle((7, 14, 56, 41), 13, fill=WH); d.ellipse((15, 10, 48, 30), fill=WH)  # 머리
d.rounded_rectangle((12, 37, 51, 40), 2, fill=SH)
for x in (27, 41):  # 눈(오른쪽을 본다)
    d.ellipse((x, 20, x + 6, 32), fill=L); d.rectangle((x + 1, 22, x + 2, 24), fill=WH)
d.rectangle((20, 31, 24, 32), fill=SKY2); d.rectangle((49, 31, 52, 32), fill=SKY2)  # 볼
al = b.getchannel('A'); out = Image.new('RGBA', (64, 64), (0, 0, 0, 0))  # 2px 남색 테
out.paste(L + (255,), (0, 0), al.filter(ImageFilter.MaxFilter(5))); out.alpha_composite(b)
out.save(os.path.join(ROOT, 'assets', 'sprites', 'nightbot_body.png'))
