"""매니저 보스 도트: 24px 팬 도트를 2배(48px, 가장 가까운 픽셀)로 키워 보스 그림을 만든다.
가량은 팬 도트가 없어 여기서 24px로 직접 그린다(팬 단체 그림의 가량: 긴 회색 머리 · 빨간 리본 · 검은 옷).
python tools/make_managers.py"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SP = os.path.join(ROOT, 'assets', 'sprites')
PAL = {'K': (28, 25, 23), 'H': (75, 85, 99), 'h': (107, 114, 128), 'S': (253, 226, 207), 's': (245, 196, 168),
       'E': (31, 41, 55), 'W': (245, 245, 244), 'P': (249, 168, 212), 'R': (220, 38, 38), 'r': (153, 27, 27),
       'B': (39, 39, 42), 'b': (63, 63, 70)}
GAYANG = [
    "..............KKKK......",
    ".............KRRRRK.KK..",
    "......KKKKKK.KRRrRKKRRK.",
    ".....KHHHHHHKKRRRRKRRRK.",
    "....KHHhhHHHHKKrrKRRRK..",
    "...KHHhHHHHHHHKRRKrRK...",
    "...KHHHHHHHHHHHKKKKK....",
    "..KHHHSSSSSSSSHHHK......",
    "..KHHSSSSSSSSSSHHK......",
    "..KHHSEESSSSEESHHK......",
    "..KHHSEWSSSSEWSHHK......",
    "..KHHSPSSSSSSPSHHK......",
    "..KHHHSSSKKSSSSHHK......",
    "..KHHHHSSSSSSSHHHK......",
    "..KHHHKKsSSsKKHHHK......",
    "..KHHKBBKSSKBBKHHK......",
    "..KHHKBBBBBBBBBKHHK.....",
    "..KHKBBbBBBBBbBBKHK.....",
    "...KKBBbBBWWBBbBBKK.....",
    "....KBBbBBWWBBbBBK......",
    "....KSSKBBBBBBKSSK......",
    "....KKKKBBBBBBKKKK......",
    ".......KBBKKBBK.........",
    ".......KKK..KKK.........",
]


def gayang24():
    im = Image.new('RGBA', (24, 24), (0, 0, 0, 0))
    for y, row in enumerate(GAYANG):
        for x, ch in enumerate(row.ljust(24, '.')[:24]):
            if ch != '.':
                im.putpixel((x, y), PAL[ch] + (255,))
    return im


def main():
    g = gayang24()
    g.save(os.path.join(SP, 'fan_gayang.png'))
    src = {'boss_gayang': g}
    for out, name in (('boss_chasein', 'messy_line'), ('boss_neogul', 'doodle_bug'), ('boss_jumun', 'layer_ghost'), ('boss_norang', 'bucket_turret')):
        src[out] = Image.open(os.path.join(SP, name + '.png')).convert('RGBA')
    for out, im in src.items():
        im.resize((48, 48), Image.NEAREST).save(os.path.join(SP, out + '.png'))
    print('ok', list(src))


if __name__ == '__main__':
    main()
