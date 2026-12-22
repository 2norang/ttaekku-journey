# 작은 방(보물 · 상점 · 이벤트 · 저주 · 비밀 · 룰렛) 그림: assets/ref/room_icons의 원본 →
#   assets/ui/room_<방 종류>.png     내비게이터(왼쪽 지도)의 네모 아이콘(64×64, 방 색 테)
#   assets/ui/room_bg_<방 종류>.png  그 방 안 바닥에 까는 배경 그림(256×256)
# 동그란 프로필은 원 안쪽을 네모로 잘라 쓰고(원본이 왼쪽을 보니 좌우를 뒤집어 오른쪽을 보게), 카지노(룰렛)는 얼굴 둘레를 네모로 자른다.
# 게임은 지도에서 가운데 줄(큰 방) 쪽을 보게 그린다: 왼쪽 방은 그대로, 오른쪽 방은 뒤집어서
from PIL import Image, ImageDraw, ImageOps
SRC, OUT = 'assets/ref/room_icons', 'assets/ui'
RING = {'secret': (156, 163, 175), 'treasure': (250, 204, 21), 'event': (167, 139, 250), 'curse': (153, 27, 27), 'shop': (96, 165, 250), 'roulette': (251, 146, 60)}
def square(k):
    if k == 'roulette':
        return Image.open(f'{SRC}/roulette.jpg').convert('RGB').crop((250, 30, 870, 650))  # 얼굴 · 안경 · 나비넥타이 윗부분
    im = Image.open(f'{SRC}/{k}.png').convert('RGBA'); im = im.crop(im.getbbox())
    w, h = im.size; s = int(min(w, h) * 0.66); x, y = (w - s) // 2, int((h - s) * 0.55)  # 원 안쪽 네모(얼굴이 가운데 오게 살짝 아래)
    bg = Image.new('RGBA', (s, s), (230, 230, 230, 255)); bg.alpha_composite(im.crop((x, y, x + s, y + s)))
    return ImageOps.mirror(bg.convert('RGB'))
for k, ring in RING.items():
    sq = square(k)
    bg = ImageOps.mirror(Image.open(f'{SRC}/roulette.jpg').convert('RGB')) if k == 'roulette' else sq  # 카지노 방 바닥은 금화 더미까지 다 보이게, 좌우를 뒤집어 왼쪽을 본다
    bg.resize((256, 256), Image.LANCZOS).save(f'{OUT}/room_bg_{k}.png')
    ic = sq.resize((64, 64), Image.LANCZOS); d = ImageDraw.Draw(ic)
    d.rectangle((0, 0, 63, 63), outline=(12, 10, 9), width=2); d.rectangle((2, 2, 61, 61), outline=ring, width=4)
    ic.save(f'{OUT}/room_{k}.png')
print('ok')
