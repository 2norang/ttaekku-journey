"""오프닝(타이틀) 그림을 도트로 다듬는다(pixelcore 기준: 한 칸 = 한 화면 픽셀, 덩어리, 튀는 점 없음).
- 배경: assets/ui/src/title_bg_raw.png · hub_bg_raw.png(채널아트를 줄인 것)에서 섞인 중간색(안티에일리어싱)을 이웃 덩어리 색으로 붙이고
  외딴 점을 지운다 → assets/ui/title_bg.png
- 글자: 제목 · 부제 · 안내를 번짐 없는 1비트 글자로 그리고 1px 검은 외곽선(제목은 빨간 그림자까지) → assets/ui/title_*.png
python tools/make_title.py"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UI = os.path.join(ROOT, 'assets', 'ui')
FONTS = 'C:/Windows/Fonts'
K = (12, 10, 12)


def clean_bg(src, dst, colors=24, near=48, passes=2, dark=1.0):
    im = Image.open(src).convert('RGB')
    q = im.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE)
    pal = np.array(q.getpalette()[:colors * 3]).reshape(-1, 3)
    a = np.array(q).astype(int)
    h, w = a.shape
    for _ in range(passes):
        b = a.copy()
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                v = a[y, x]
                win = a[y - 1:y + 2, x - 1:x + 2].ravel()
                same = (win == v).sum() - 1
                if same >= 2:
                    continue
                # 같은 색 이웃이 0~1개: 섞인 중간색이거나 튀는 점. 가까운 색 이웃 중 가장 많은 색으로
                cand = [n for n in win if n != v and ((pal[n] - pal[v]) ** 2).sum() < near * near]
                if cand:
                    b[y, x] = max(set(cand), key=cand.count)
        a = b
    out = Image.fromarray((pal[a] * dark).round().clip(0, 255).astype(np.uint8))  # dark: 어둡게 할 몫을 그림에 굽는다(반투명 덧칠 대신)
    out.save(dst)
    return out


def text_img(text, font, size, fill, shadow=None, pad=3):
    f = ImageFont.truetype(font, size)
    l, t, r, b = f.getbbox(text)
    w, h = r - l + pad * 2, b - t + pad * 2 + (2 if shadow else 0)
    m = Image.new('1', (w, h), 0)
    d = ImageDraw.Draw(m)
    d.fontmode = '1'  # 번짐 없는 글자
    d.text((pad - l, pad - t), text, font=f, fill=1)
    g = np.array(m).astype(bool)
    out = np.zeros((h, w, 4), np.uint8)
    if shadow:  # 아래로 2줄 그림자
        sh = np.zeros_like(g); sh[2:] = g[:-2]; sh |= np.roll(sh, 0)
        out[sh & ~g] = shadow + (255,)
    body = g
    ring = np.zeros_like(g)
    solid = body | (out[..., 3] > 0)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
        ring |= np.roll(np.roll(solid, dy, 0), dx, 1)
    ring &= ~solid
    out[ring] = K + (255,)
    out[body] = fill + (255,)
    return Image.fromarray(out)


def clear_photo(n=120):
    # GAME OVER · 마감완료(끝까지 깼을 때): 땍꾸의 동그란 프로필 그림을 도트로 줄인다. 동그라미 바깥은 투명
    ref = Image.open(os.path.join(ROOT, 'assets', 'ref', 'ttaekku_clear.png')).convert('RGB').resize((n, n), Image.LANCZOS)
    im = ref.quantize(colors=40, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGBA')
    y, x = np.mgrid[:n, :n] - (n - 1) / 2
    a = np.array(im); a[..., 3] = np.where(x * x + y * y <= (n / 2) ** 2, 255, 0)
    rim = (x * x + y * y <= (n / 2) ** 2) & (x * x + y * y > (n / 2 - 2) ** 2); a[rim, :3] = (56, 56, 56)
    Image.fromarray(a).save(os.path.join(UI, 'clear_photo.png'))


def build():
    clean_bg(os.path.join(UI, 'src', 'title_bg_raw.png'), os.path.join(UI, 'title_bg.png'))
    clean_bg(os.path.join(UI, 'src', 'hub_bg_raw.png'), os.path.join(UI, 'hub_bg.png'), colors=16, dark=0.62)  # 작업실: 메뉴 창이 앞에 서게 어둡게
    bold = os.path.join(FONTS, 'malgunbd.ttf')
    text_img('땍꾸 마감 탈출 대소동', bold, 23, (255, 255, 255), shadow=(185, 28, 28)).save(os.path.join(UI, 'title_logo.png'))
    text_img('방해하는 택청자들 사이에서 원고 끝내기', bold, 12, (255, 255, 255)).save(os.path.join(UI, 'title_sub.png'))
    text_img('start to game (Enter)', bold, 12, (253, 224, 71)).save(os.path.join(UI, 'title_press.png'))
    black = os.path.expanduser('~/AppData/Local/Microsoft/Windows/Fonts/NotoSansKR-Black.ttf')  # 게임오버(마감 실패): 게임에서 2배로 그린다
    text_img('마감 실패', black, 36, (255, 255, 255), shadow=(69, 10, 10)).save(os.path.join(UI, 'over_title.png'))
    text_img('펑크내서 죄송합니다.', black, 17, (255, 255, 255)).save(os.path.join(UI, 'over_sub.png'))
    clear_photo()
    text_img('GAME OVER', black, 36, (220, 38, 38), shadow=(127, 29, 29)).save(os.path.join(UI, 'clear_title.png'))  # 하얀 바탕에 놓는다
    text_img('마감완료', black, 20, (255, 255, 255)).save(os.path.join(UI, 'clear_sub.png'))
    print('ok')


if __name__ == '__main__':
    build()
