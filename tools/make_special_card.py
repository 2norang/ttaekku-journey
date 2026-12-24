"""작업실에서 고르는 스페셜 스테이지 카드(assets/stage/8_card.webp): 캄캄한 붉은 모눈 위의 매니저 7명. 실행: python tools/make_special_card.py"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
im = Image.new('RGBA', (256, 256), '#15111c')
d = ImageDraw.Draw(im)
for i in range(0, 256, 32):
    d.line([(i, 0), (i, 256)], fill='#3a1a24'); d.line([(0, i), (256, i)], fill='#3a1a24')
BACK, FRONT = ['bdpia', 'jumun', 'chasein', 'garyang'], ['inorang', 'neogul', 'mokbird']
for names, y, x0, step in ((BACK, 30, 2, 52), (FRONT, 116, 4, 76)):
    for i, n in enumerate(names):
        s = Image.open(os.path.join(ROOT, 'assets', 'sprites', f'boss_{n}.png')).convert('RGBA')
        s = s.crop((0, 0, s.height, s.height)).resize((96, 96), Image.NEAREST)
        im.alpha_composite(s, (x0 + i * step, y))
d.rectangle([0, 0, 255, 255], outline='#7f1d1d', width=6)
im.convert('RGB').save(os.path.join(ROOT, 'assets', 'stage', '8_card.webp'), quality=90)
