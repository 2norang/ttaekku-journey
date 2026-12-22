# 내비게이터(왼쪽 지도)의 작은 방 그림: assets/ref/room_icons의 원본 → assets/ui/room_<방 종류>.png (64×64, 오른쪽을 본다)
# 동그란 프로필은 원본이 왼쪽을 보니 좌우를 뒤집고, 카지노(룰렛) 그림은 얼굴만 동그랗게 잘라 주황 테를 두른다.
# 게임은 가운데 줄(큰 방) 쪽을 보게 그린다: 왼쪽 방은 그대로, 오른쪽 방은 뒤집어서
from PIL import Image, ImageDraw, ImageOps
import os
SRC, OUT, S = 'assets/ref/room_icons', 'assets/ui', 64
def circle(im, ring):
    big = S * 4
    im = im.resize((big, big), Image.LANCZOS)
    m = Image.new('L', (big, big), 0); ImageDraw.Draw(m).ellipse((0, 0, big - 1, big - 1), fill=255)
    out = Image.new('RGBA', (big, big), (0, 0, 0, 0)); out.paste(im, (0, 0), m)
    d = ImageDraw.Draw(out); d.ellipse((6, 6, big - 7, big - 7), outline=ring, width=22); d.ellipse((2, 2, big - 3, big - 3), outline=(40, 40, 40, 255), width=8)
    return out.resize((S, S), Image.LANCZOS)
for k in ['secret', 'treasure', 'event', 'curse', 'shop']:
    im = Image.open(f'{SRC}/{k}.png').convert('RGBA'); im = im.crop(im.getbbox())
    ImageOps.mirror(im).resize((S, S), Image.LANCZOS).save(f'{OUT}/room_{k}.png')
im = Image.open(f'{SRC}/roulette.jpg').convert('RGBA').crop((250, 30, 870, 650)) # 얼굴 · 안경 · 나비넥타이 윗부분
circle(im, (251, 146, 60, 255)).save(f'{OUT}/room_roulette.png')
print('ok')
