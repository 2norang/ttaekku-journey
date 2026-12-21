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

# ---------- 맵에 들어온 몸 → assets/sprites/nightbot_body.png ----------
# 프로필의 로봇(남색 바탕을 뺀 부분)을 3배로 키우고 남색 테(원래 1칸 = 3px)를 둘러 64×64 가운데에 둔다(크기 32로 그려 화면과 1:1)
from PIL import ImageFilter
S, SZ = 3, 64
bot = Image.new('RGBA', (22 * S, 22 * S), (0, 0, 0, 0))
for y, row in enumerate(ART):
    for x, c in enumerate(row):
        if c not in '.b':
            bot.paste(INK[c] + (255,), (x * S, y * S, x * S + S, y * S + S))
edge = bot.getchannel('A').filter(ImageFilter.MaxFilter(2 * S + 1))
full = Image.new('RGBA', bot.size, (0, 0, 0, 0)); full.paste(INK['b'] + (255,), (0, 0), edge); full.alpha_composite(bot)
box = full.getbbox(); full = full.crop(box)
assert full.width <= SZ and full.height <= SZ, full.size
out = Image.new('RGBA', (SZ, SZ), (0, 0, 0, 0))
out.paste(full, ((SZ - full.width) // 2, SZ - full.height - 2))
out.save(os.path.join(ROOT, 'assets', 'sprites', 'nightbot_body.png'))
