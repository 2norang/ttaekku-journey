# 메뉴 커서: 클립 스튜디오 선택 도구 같은 검은 화살표(흰 테). 실행: python tools/make_cursor.py → assets/ui/cursor.png (끝점은 1,1)
from PIL import Image, ImageDraw
S = 8
im = Image.new('RGBA', (24 * S, 28 * S), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
P = [(2, 2), (2, 20), (6.6, 16), (9.6, 23), (12.6, 21.7), (9.6, 15), (15.6, 15)]
q = [(x * S, y * S) for x, y in P]
d.line(q + q[:2], fill=(255, 255, 255, 255), width=3 * S, joint='curve')
d.polygon(q, fill=(0, 0, 0, 255))
im.resize((24, 28), Image.LANCZOS).save('assets/ui/cursor.png')
