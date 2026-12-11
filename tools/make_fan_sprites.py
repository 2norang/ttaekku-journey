"""팬 그림(assets/ref/fans.webp)에서 캐릭터를 잘라 32×32 적 도트로 만든다.

1) 캐릭터 둘레를 자른다(BOXES, 1200×1217 기준 좌표)
2) 가장자리에서부터 배경(흰색 · 분홍 · 빨강 띠)을 채우기로 지운다. 스티커 흰 테두리도 같이 지워진다.
3) 가장 큰 덩어리만 남긴다(옆 캐릭터 조각 제거)
4) 30px 안에 맞게 줄이고, 색 수를 줄이고, 검은 테두리를 1px 두른다.
실행: python tools/make_fan_sprites.py → assets/sprites/<적 id>.png, assets/sprites/fans_preview.png
"""
from PIL import Image
from collections import deque
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'ref', 'fans.webp')
OUT = os.path.join(ROOT, 'assets', 'sprites')

# 적 id: (팬 그림 속 위치). 너굴(doodle_bug) · 나체(notif_popup)는 make_fan_hand.py가 직접 그린다.
BOXES = {
    'eraser_crumb':  (105, 175, 212, 278),   # 바다
    'crumb_small':   (105, 175, 212, 278),
    'blank_ghost':   (392, 395, 502, 512),   # 지니
    'panel_box':     (343, 522, 428, 618),   # 슈가
    'messy_line':    (58, 278, 178, 458),    # 쇠돌이
    'pencil_dart':   (328, 248, 428, 378),   # 아포리아
    'ink_blot':      (880, 495, 1010, 615),  # 윤재박
    'nib_bird':      (203, 578, 337, 722),   # 목버드
    'smudge':        (593, 288, 708, 392),   # 히스
    'smudge_small':  (593, 288, 708, 392),
    'paint_drop':    (793, 152, 958, 232),   # 스크램블
    'paint_small':   (793, 152, 958, 232),
    'layer_ghost':   (1038, 848, 1200, 992), # 정연호
    'bucket_turret': (528, 392, 668, 608),   # 택님
    'typo_bug':      (476, 732, 608, 862),   # 오가
    'bubble_mob':    (893, 878, 1042, 1012), # ajh
}
SIZE = 32

# 보스: (팬 그림 속 위치, 도트 크기). 크기는 bosses.js의 size와 같아야 1:1로 그려진다.
BOSSES = {
    'blank_terror':   ((435, 215, 582, 350), 48),   # 정구리 (콘티)
    'tangle_lump':    ((790, 218, 935, 372), 48),   # 리곰 (스케치)
    'shaky_hand':     ((322, 68, 432, 230), 48),    # 민용기 (펜선)
    'layer_knot':     ((755, 432, 888, 572), 48),   # 롤루랄라 (채색)
    'deadline_demon': ((978, 372, 1118, 568), 64),  # 지추노 (식자 · 마감)
}


def is_bg(c):
    r, g, b = c[:3]
    if min(r, g, b) > 214: return True                       # 흰색 · 스티커 테두리
    if r > 170 and r - g > 45 and r - b > 40: return True     # 빨강 · 분홍 띠
    if r > 215 and g > 160 and b > 160 and r > g: return True # 연분홍 글씨
    return False


def cut(im, box):
    sx = im.width / 1200
    c = im.crop(tuple(int(v * sx) for v in box)).convert('RGBA')
    w, h = c.size
    px = c.load()
    seen = [[False] * h for _ in range(w)]
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if not (0 <= x < w and 0 <= y < h) or seen[x][y]: continue
        seen[x][y] = True
        if not is_bg(px[x, y]): continue
        px[x, y] = (0, 0, 0, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    # 가장 큰 덩어리만
    lab = [[0] * h for _ in range(w)]
    comps = []
    for sx_ in range(w):
        for sy in range(h):
            if px[sx_, sy][3] and not lab[sx_][sy]:
                n = len(comps) + 1
                pts = []
                st = [(sx_, sy)]; lab[sx_][sy] = n
                while st:
                    x, y = st.pop(); pts.append((x, y))
                    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                        if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] and not lab[nx][ny]:
                            lab[nx][ny] = n; st.append((nx, ny))
                comps.append(pts)
    if comps:
        big = max(len(p) for p in comps)
        for pts in comps:
            if len(pts) < big * 0.12:
                for x, y in pts: px[x, y] = (0, 0, 0, 0)
    return c.crop(c.getbbox())


def to_pixel(c, inner, SIZE=SIZE):
    w, h = c.size
    k = inner / max(w, h)
    nw, nh = max(1, round(w * k)), max(1, round(h * k))
    # 알파를 고려해 줄이기: 색은 불투명 픽셀 기준
    small = c.resize((nw, nh), Image.LANCZOS)
    a = small.split()[3].point(lambda v: 255 if v > 110 else 0)
    rgb = small.convert('RGB').quantize(colors=14 if SIZE == 32 else 20, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    out = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    spr = rgb.convert('RGBA'); spr.putalpha(a)
    out.alpha_composite(spr, ((SIZE - nw) // 2, SIZE - 1 - nh))  # 발을 바닥에
    # 1px 검은 테두리
    p = out.load(); src = out.copy().load()
    for y in range(SIZE):
        for x in range(SIZE):
            if src[x, y][3]: continue
            if any(0 <= x + dx < SIZE and 0 <= y + dy < SIZE and src[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                p[x, y] = (16, 12, 14, 255)
    return out


def main():
    im = Image.open(SRC).convert('RGB')
    sprites = {}
    for id_, box in BOXES.items():
        inner = 18 if id_.endswith('_small') else 29
        sprites[id_] = to_pixel(cut(im, box), inner)
        sprites[id_].save(os.path.join(OUT, id_ + '.png'))
    ids = list(BOXES)
    pv = Image.new('RGBA', (len(ids) * SIZE * 4, SIZE * 4), (60, 56, 64, 255))
    for i, id_ in enumerate(ids):
        pv.alpha_composite(sprites[id_].resize((SIZE * 4, SIZE * 4), Image.NEAREST), (i * SIZE * 4, 0))
    pv.save(os.path.join(OUT, 'fans_preview.png'))
    bs = []
    for id_, (box, size) in BOSSES.items():
        b = to_pixel(cut(im, box), size - 3, size)
        b.save(os.path.join(OUT, id_ + '.png')); bs.append(b)
    pv = Image.new('RGBA', (sum(b.width for b in bs) * 4, 64 * 4), (60, 56, 64, 255)); x = 0
    for b in bs:
        pv.alpha_composite(b.resize((b.width * 4, b.height * 4), Image.NEAREST), (x, (64 - b.height) * 4)); x += b.width * 4
    pv.save(os.path.join(OUT, 'bosses_preview.png'))
    print(len(ids), 'sprites')


if __name__ == '__main__':
    main()
