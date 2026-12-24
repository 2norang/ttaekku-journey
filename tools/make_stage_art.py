"""스테이지 바닥에 깔 원고 그림(assets/stage/<스테이지 번호>_<그림>.webp)을 만든다.
같은 그림이 2 스케치 → 3 펜선 → 4 밑색 → 5 채색 → 6 후보정 → 7 식자로 갈수록 뚜렷해진다. 1 콘티 바닥은 assets/stage/1_p*.webp, 컷 자리는 data/config.js의 conti_wall.cuts.

실행: python tools/make_stage_art.py <노래 폴더>   (원본은 앨범 커버, 읽기만 한다)
적과 탄이 잘 보이게 종이색 쪽으로 옅게 만든다(FADE).
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'stage')
W, H = 480, 800  # 방 바닥(240×400, 3:5)의 2배
FONT = os.path.expanduser('~/AppData/Local/Microsoft/Windows/Fonts/NotoSansKR-Black.ttf')
# 이름: (원본, 가로 중심 0~1, 말풍선 [(글, x, y)])
ART = {
    'a': ('식사 메뉴/식사 메뉴_커버.png', 0.5, [('마감 먼저?\n밥 먼저?', 130, 400), ('으아아!', 440, 300)]),
    'b': ('로그온/로그온_커버.png', 0.55, [('오늘은 꼭\n마감한다!', 150, 110), ('방송 켰어요', 170, 520)]),
    'c': ('힙한 양구 사람만 적적할 때 듣는 노래/힙한 양구 사람만 적적할 때 듣는 노래_커버.png', 0.5, [('업로드 끝…', 140, 200), ('다음 화에서\n만나요', 420, 530)]),
}
PAPER = np.array([246, 248, 249], np.float32)  # BGR
FADE = {4: 0.26, 5: 0.36, 6: 0.4, 7: 0.4}     # 그림이 남는 비율


def load(path, cx):
    im = cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_COLOR)
    h, w = im.shape[:2]
    cw = int(h * W / H)
    x = int(np.clip(w * cx - cw / 2, 0, w - cw))
    im = cv2.resize(im[:, x:x + cw], (W, H), interpolation=cv2.INTER_AREA)
    if '힙한' in path:
        im[:230, :330] = cv2.medianBlur(im, 13)[:230, :330]  # 밤하늘 별은 선으로 따면 동그라미가 돼서 지운다
    return im


def lines(im, sigma, gain):
    """굵은 윤곽(0~1, 1이 먹): 밝기 차이(DoG)와 색 경계를 함께 본다."""
    g = cv2.cvtColor(cv2.bilateralFilter(im, 9, 40, 7), cv2.COLOR_BGR2LAB).astype(np.float32)
    d = sum(np.maximum(0, cv2.GaussianBlur(g[..., i], (0, 0), sigma * 1.8) - cv2.GaussianBlur(g[..., i], (0, 0), sigma)) for i in range(3))
    return np.clip(d * gain - 0.35, 0, 1)


def warp(a, amp, seed):
    """손으로 그은 것처럼 천천히 흔들리게 민다."""
    r = np.random.default_rng(seed)
    dx, dy = (cv2.resize(r.uniform(-amp, amp, (9, 8)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) for _ in range(2))
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    return cv2.remap(a, x + dx, y + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def ink(base, mask, color, k):
    m = (mask * k)[..., None]
    return base * (1 - m) + np.array(color, np.float32) * m


def fade(im, stage):
    return PAPER * (1 - FADE[stage]) + im.astype(np.float32) * FADE[stage]


def letters(im, items):
    p = Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGR2RGB))
    d, f = ImageDraw.Draw(p), ImageFont.truetype(FONT, 24)
    for text, x, y in items:
        l, t, r, b = d.multiline_textbbox((0, 0), text, font=f, align='center')
        w, h = (r - l) / 2 + 26, (b - t) / 2 + 22
        d.polygon([(x - 8, y + h - 6), (x + 14, y + h - 6), (x + 22, y + h + 20)], fill='white', outline=(90, 90, 90))
        d.ellipse([x - w, y - h, x + w, y + h], fill='white', outline=(90, 90, 90), width=3)
        d.polygon([(x - 5, y + h - 8), (x + 11, y + h - 8), (x + 19, y + h + 14)], fill='white')
        d.multiline_text((x - (r + l) / 2, y - (b + t) / 2), text, font=f, fill=(80, 80, 80), align='center')
    return cv2.cvtColor(np.array(p), cv2.COLOR_RGB2BGR)


def stages(im, items):
    paper = np.tile(PAPER, (H, W, 1))
    rough, clean = lines(im, 2.2, 0.22), lines(im, 1.1, 0.3)
    # 2 스케치: 흔들린 하늘색 밑그림 선을 겹쳐 긋고, 구도를 잡은 파란 선이 남아 있다
    s = paper.copy()
    for x0, y0, x1, y1 in ((W // 2, 0, W // 2, H), (0, H // 3, W, H // 3), (0, H * 2 // 3, W, H * 2 // 3), (0, 0, W, H), (W, 0, 0, H)):
        cv2.line(s, (x0, y0), (x1, y1), (245, 215, 180), 2, cv2.LINE_AA)
    for i, (amp, k) in enumerate(((7, 0.3), (5, 0.35), (2, 0.5))):
        s = ink(s, warp(rough, amp, i + 3), (240, 180, 95), k * 1.15)
    yield 2, s
    # 3 펜선: 한 번에 그은 먹선
    yield 3, ink(paper, clean, (95, 88, 85), 0.7)
    # 4 밑색: 몇 가지 색으로 평평하게
    soft = cv2.pyrMeanShiftFiltering(im, 14, 34)
    _, lab, pal = cv2.kmeans(soft.reshape(-1, 3).astype(np.float32), 7, None, (3, 20, 1.0), 2, cv2.KMEANS_PP_CENTERS)
    flat = cv2.medianBlur(pal[lab.ravel()].reshape(H, W, 3).astype(np.uint8), 7)
    yield 4, ink(fade(flat, 4), clean, (95, 88, 85), 0.7)
    # 5 채색: 명암까지
    yield 5, ink(fade(cv2.bilateralFilter(im, 9, 45, 9), 5), clean, (85, 78, 75), 0.6)
    # 6 후보정: 빛 번짐과 또렷한 대비
    f = im.astype(np.float32)
    glow = cv2.GaussianBlur(np.maximum(0, f - 150) * 1.6, (0, 0), 16)
    post = np.clip((f - 128) * 1.18 + 132 + glow * 0.6, 0, 255)
    yield 6, ink(fade(post, 6), clean, (75, 68, 65), 0.5)
    # 7 식자: 말풍선까지 들어간 완성 원고
    yield 7, letters(np.clip(ink(fade(post, 7), clean, (75, 68, 65), 0.5), 0, 255).astype(np.uint8), items)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    cv2.setRNGSeed(1)
    for name, (path, cx, items) in ART.items():
        for n, im in stages(load(os.path.join(sys.argv[1], path), cx), items):
            rgb = cv2.cvtColor(np.clip(im, 0, 255).astype(np.uint8), cv2.COLOR_BGR2RGB)
            Image.fromarray(rgb).save(os.path.join(OUT, f'{n}_{name}.webp'), quality=82, method=6)
    print(len(os.listdir(OUT)), '장')
