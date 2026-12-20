# 말년병장 도트(32px): 시트에서 줄인 그림(make_fan_dots)의 색을 진하게 하고 바깥 테두리를 또렷하게
# 사용: python tools/fan_sergeant_px.py → assets/sprites/fan_sergeant.png (그다음 python tools/make_masks.py)
from PIL import Image, ImageEnhance
from make_fan_dots import SRC2, BOX2, make
im = make('sergeant', Image.open(SRC2), BOX2['sergeant']).convert('RGBA')
a = im.getchannel('A')
rgb = ImageEnhance.Contrast(ImageEnhance.Color(im.convert('RGB')).enhance(1.35)).enhance(1.12)
out = rgb.convert('RGBA'); out.putalpha(a)
for y in range(32):   # 눈 · 머리 · 옷 주름처럼 어두운 칸은 더 진하게
    for x in range(32):
        r, g, b, al = out.getpixel((x, y))
        if al and .3 * r + .59 * g + .11 * b < 110:
            out.putpixel((x, y), (int(r * .6), int(g * .6), int(b * .65), al))
on = lambda x, y: 0 <= x < 32 and 0 <= y < 32 and a.getpixel((x, y)) > 0
for y in range(32):
    for x in range(32):
        if on(x, y) and not all(on(x + dx, y + dy) or y + dy > 31 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            out.putpixel((x, y), (18, 22, 34, 255))
out.save('assets/sprites/fan_sergeant.png')
