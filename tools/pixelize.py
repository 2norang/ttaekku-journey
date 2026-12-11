"""참고 이미지를 게임 해상도(기본 640×360) 도트로 바꾼다: 줄이고(가장자리 보존) 색 수를 줄인다.
python tools/pixelize.py <원본> <저장할 png> [색 수] [너비] [높이]"""
import sys
from PIL import Image, ImageEnhance

def pixelize(src, dst, colors=32, w=640, h=360):
    im = Image.open(src).convert('RGB')
    # 비율을 맞춰 가운데를 자른다
    r = w / h
    W, H = im.size
    if W / H > r: nw = int(H * r); im = im.crop(((W - nw) // 2, 0, (W - nw) // 2 + nw, H))
    else: nh = int(W / r); im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
    im = im.resize((w, h), Image.LANCZOS)
    im = ImageEnhance.Contrast(im).enhance(1.15)
    im = im.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    im.save(dst)

if __name__ == '__main__':
    a = sys.argv
    pixelize(a[1], a[2], int(a[3]) if len(a) > 3 else 32, int(a[4]) if len(a) > 4 else 640, int(a[5]) if len(a) > 5 else 360)
