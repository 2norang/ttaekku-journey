"""땍꾸 시트를 참조 그림(assets/ref/ttaekku_ref.webp)에서 그대로 잘라 만든다.

참조 그림: 앞 · 앞오른쪽 · 오른쪽 · 뒤오른쪽 4칸. 뒤는 뒤오른쪽의 왼쪽 반을 좌우로 접어 만든다.
시트: 80×80 × 5칸(앞 · 앞옆 · 옆 · 뒤옆 · 뒤). 왼쪽 3방향은 게임이 좌우 반전한다.
게임은 이 칸을 40×40 크기로 그리고 화면이 2배라 80칸이 그대로 보인다.
실행: python tools/cut_ttaekku.py → assets/sprites/ttaekku.png, assets/sprites/ttaekku_preview.png
"""
from PIL import Image, ImageFilter
from scipy import ndimage
import numpy as np
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, 'assets', 'ref', 'ttaekku_ref.webp')
S = 80
PANELS = [(0, 282), (283, 587), (588, 891), (892, 1163)]
BOTTOM = 515  # 아래 글자(FRONT 등) 위까지
COLORS = 64  # 줄일 때 색이 섞여 흐려지지 않게, 먼저 이 수만큼의 색으로 줄인다


def cut(ref, x0, x1):
    im = ref.crop((x0 + 3, 0, x1 - 3, BOTTOM))
    r, g, b = np.asarray(im, float).transpose(2, 0, 1)
    lum = (r * 3 + g * 6 + b) / 10
    bg, _ = ndimage.label((lum > 175) | ((b - r > 30) & (lum > 95)))
    edge = np.unique(np.r_[bg[0], bg[-1], bg[:, 0], bg[:, -1]])
    fg, _ = ndimage.label(~np.isin(bg, edge[edge > 0]))  # 바깥과 이어진 배경(밝은 색 · 파란 선 · 그림자)만 지운다
    keep = fg == np.bincount(fg.ravel())[1:].argmax() + 1  # 남은 격자선 조각은 버리고 가장 큰 덩어리만
    im = im.convert('RGBA')
    im.putalpha(Image.fromarray(keep.astype(np.uint8) * 255))
    return im.crop(im.getbbox())


def crisp(f, k, pal):
    """줄인 뒤 또렷하게 하고, 색을 색 묶음 중 가장 가까운 색으로 맞춘다(중간색 없음). 테두리는 반투명 없이 자른다."""
    sw, sh = max(1, round(f.width * k)), max(1, round(f.height * k))
    small = f.resize((sw, sh), Image.BOX)
    a = small.getchannel('A').point(lambda v: 255 if v > 140 else 0)
    rgb = small.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1, percent=160, threshold=2))
    out = rgb.quantize(palette=pal, dither=Image.Dither.NONE).convert('RGBA')
    out.putalpha(a)
    return out


def main():
    ref = Image.open(REF).convert('RGB')
    figs = [cut(ref, a, b) for a, b in PANELS]
    br = figs[3]
    half = br.crop((0, 0, br.width // 2, br.height))
    back = Image.new('RGBA', (half.width * 2, br.height))
    back.paste(half, (0, 0)); back.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (half.width, 0))
    figs.append(back)
    hmax = max(f.height for f in figs)
    k = (S - 1) / hmax  # 모든 칸을 같은 비율로 줄여 키가 같게
    # 다섯 칸이 같은 색 묶음을 쓰도록 한꺼번에 색을 줄인다
    strip = Image.new('RGB', (sum(f.width for f in figs), hmax), (0, 0, 0))
    x = 0
    for f in figs:
        bg = Image.new('RGB', f.size, tuple(f.convert('RGB').getpixel((f.width // 2, f.height // 2))))
        bg.paste(f, (0, 0), f); strip.paste(bg, (x, 0)); x += f.width
    pal = strip.quantize(COLORS, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    sheet = Image.new('RGBA', (S * 5, S))
    for i, f in enumerate(figs):
        small = crisp(f, k, pal)
        sheet.paste(small, (i * S + (S - small.width) // 2, S - small.height), small)
    out = os.path.join(ROOT, 'assets', 'sprites')
    sheet.save(os.path.join(out, 'ttaekku.png'))
    prev = Image.new('RGBA', sheet.size, (200, 200, 200, 255))
    prev.alpha_composite(sheet)
    prev.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(os.path.join(out, 'ttaekku_preview.png'))


if __name__ == '__main__':
    main()
