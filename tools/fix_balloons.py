"""7 식자 원고에서 잘린 말풍선 두 곳(4쪽 위 · 9쪽 오른쪽)을 온전한 모양으로 다시 그린다.
실행: python tools/fix_balloons.py  (원본 그림에 한 번만. 다시 만들려면 git에서 원본을 되돌린 뒤 실행)
"""
import math
import os

from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'stage')
S = 4  # 4배로 그려서 줄이면 선이 곱다
FONT = os.path.expanduser('~/AppData/Local/Microsoft/Windows/Fonts/NotoSansKR-Black.ttf')
INK = (14, 12, 12, 255)


def arc(cx, cy, a, b, t0, t1, n=160):
    return [((cx + a * math.cos(math.radians(t))) * S, (cy + b * math.sin(math.radians(t))) * S)
            for t in (t0 + (t1 - t0) * i / n for i in range(n + 1))]


def paint(name, draw):
    path = os.path.join(OUT, name)
    im = Image.open(path).convert('RGBA')
    layer = Image.new('RGBA', (im.width * S, im.height * S), (0, 0, 0, 0))
    draw(ImageDraw.Draw(layer))
    im.alpha_composite(layer.resize(im.size, Image.LANCZOS))
    im.convert('RGB').save(path, quality=90, method=6)


def top_balloon(d):  # 4쪽: 아래 꼬리만 남은 말풍선
    cx, cy, a, b = 388, 164, 82, 67
    body = arc(cx, cy, a, b, 112, 112 + 360 - 34)  # 아래쪽 꼬리 자리를 비운 타원
    shape = body + [(342 * S, 261 * S)]
    d.polygon(shape, fill=(255, 255, 255, 255))
    d.line(shape + shape[:2], fill=INK, width=3 * S, joint='curve')
    f = ImageFont.truetype(FONT, 26 * S)
    d.text((cx * S, cy * S), '후훗….', font=f, fill=(40, 36, 36, 255), anchor='mm')


def right_balloon(d):  # 9쪽: 오른쪽이 일자로 잘린 말풍선
    cx, cy, a, b = 367, 573, 93, 54.5
    edge = arc(cx, cy, a, b, -42, 42)
    d.polygon(arc(cx, cy, a - 1, b - 1, -42, 42), fill=(255, 255, 255, 255))
    d.line(edge, fill=INK, width=int(1.8 * S), joint='curve')


paint('7_p4.webp', top_balloon)
paint('7_p9.webp', right_balloon)
