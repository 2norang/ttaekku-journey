"""인트로 캠 화면의 땍꾸(도트). assets/ui/intro_face.png에서 머리 · 귀 · 후드는 두고, 얼굴은 땍꾸가 그린 자기 얼굴 그림대로 새로 그린다
(굵은 네모 뿔테 · 일자 눈썹 · 실눈 · 주먹코 · 작은 입 · 살짝 투턱). 의자 등받이도 붙인다.
→ assets/ui/intro_cam.png(놀람) · intro_cam_smile.png(방송 인사)
python tools/make_intro_cam.py"""
import os
from PIL import Image, ImageDraw

UI = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'ui')
INK, SKIN, SHADE, DARK = (28, 25, 27), (249, 203, 163), (224, 176, 165), (192, 146, 139)  # 살 명암은 붉은 그레이, 머리 · 옷은 쿨그레이(intro_face.png)
LIGHT, GLOW, RIM = (255, 222, 190), (236, 190, 176), (224, 176, 165)  # GLOW · RIM: 얼굴 가장자리의 옅은 명암(1px)
BROW = (122, 104, 100)  # 눈썹
PAD, CX = 12, 53  # CX: 얼굴 한가운데


def face(src, wild):
    im = src.copy(); d = ImageDraw.Draw(im)
    M = lambda pts: pts + [(2 * CX - x, y) for x, y in reversed(pts)]  # 왼쪽 반을 그리면 오른쪽도
    def both(f):
        for s in (-1, 1): f(lambda x: CX + s * x)
    # 이마 · 얼굴
    d.rectangle((30, 23, 76, 42), fill=SKIN); d.rectangle((28, 34, 78, 42), fill=SKIN)
    # 아래턱(두 번째 턱): 첫 턱보다 넓고 얕게 처진다
    d.polygon(M([(31, 74), (33, 82), (38, 89), (45, 94), (50, 95)]), fill=SHADE)
    d.line(M([(33, 83), (38, 90), (45, 95), (50, 96)]), fill=INK, width=1)
    d.line(M([(37, 87), (45, 93), (50, 94)]), fill=GLOW, width=1)
    # 볼살이 통통한 첫 턱
    jaw = [(27, 42), (27, 66), (29, 73), (33, 79), (39, 84), (46, 87), (50, 88)]
    d.polygon(M(jaw), fill=SKIN)
    d.line(M(jaw[1:]), fill=RIM, width=1)
    d.line(M([(40, 86), (46, 89), (50, 90)]), fill=DARK, width=1)
    both(lambda X: (d.line((X(26), 44, X(26), 66), fill=RIM, width=1)))
    both(lambda X: [d.point((X(x), y), fill=(244, 178, 146)) for x, y in ((18, 66), (20, 66), (17, 68), (19, 68), (21, 68), (18, 70), (20, 70))])  # 볼
    # 눈썹: 굵은 일자, 바깥 끝만 살짝 내려온다. 옅은 색으로, 눈처럼 3만큼 가운데로 모은다
    up = 3 if wild else 0
    both(lambda Y: (lambda X: (d.line((X(7), 37 - up, X(16), 37 - up), fill=BROW), d.line((X(6), 38 - up, X(18), 38 - up), fill=BROW), d.line((X(7), 39 - up, X(19), 39 - up), fill=BROW), d.line((X(17), 40 - up, X(19), 40 - up), fill=BROW)))(lambda x: Y(x - 3)))
    # 뿔테: 모서리만 둥근 굵은 네모
    for x0, x1 in ((29, 50), (56, 77)):
        d.rounded_rectangle((x0, 43, x1, 61), 4, fill=INK); d.rounded_rectangle((x0 + 3, 46, x1 - 3, 58), 2, fill=(252, 216, 184))
        d.line((x0 + 4, 57, x1 - 4, 57), fill=GLOW); d.line((x0 + 5, 58, x1 - 5, 58), fill=RIM)
        d.line((x0 + 3, 44, x1 - 5, 44), fill=(77, 83, 86))
        d.line((x1 - 6, 47, x1 - 4, 49), fill=(255, 255, 255)); d.line((x1 - 4, 47, x1 - 4, 47), fill=(255, 255, 255))
    d.rectangle((50, 47, 56, 49), fill=INK); d.rectangle((26, 47, 29, 50), fill=INK); d.rectangle((77, 47, 80, 50), fill=INK)
    # 눈: 아주 작은 실눈. 놀라도 콩알만 하다
    def eye(X):
        if wild:
            d.ellipse((min(X(12), X(16)), 50, max(X(12), X(16)), 54), fill=(254, 254, 254), outline=INK); d.point((X(14), 52), fill=INK)
        else:
            d.line((X(11), 51, X(17), 51), fill=INK); d.line((X(10), 52, X(18), 52), fill=INK); d.line((X(12), 53, X(16), 53), fill=INK)
            d.line((X(12), 55, X(16), 55), fill=SHADE)
    both(lambda X: eye(lambda x: X(x - 3)))  # 3: 두 눈을 가운데로 모은다(미간). 안경 · 눈썹은 그대로
    # 주먹코: 둥근 코끝에 콧방울이 양옆으로
    both(lambda X: d.line((X(3), 53, X(3), 59), fill=SHADE))
    both(lambda X: d.ellipse((min(X(4), X(9)), 63, max(X(4), X(9)), 69), fill=SKIN, outline=INK))
    d.ellipse((46, 58, 60, 71), fill=SKIN); d.arc((46, 58, 60, 71), 20, 160, fill=INK)
    both(lambda X: (d.line((X(4), 69, X(5), 68), fill=INK), d.point((X(8), 63), fill=SKIN), d.point((X(7), 63), fill=SKIN)))
    d.ellipse((49, 60, 54, 64), fill=LIGHT); d.line((50, 69, 56, 69), fill=SHADE); d.line((51, 70, 55, 70), fill=GLOW)
    # 입: 작은 입술
    if wild:
        d.ellipse((48, 74, 58, 83), fill=INK); d.rectangle((51, 80, 55, 81), fill=(196, 92, 92)); d.line((51, 76, 55, 76), fill=(250, 250, 249))
        d.polygon([(33, 25), (31, 29), (32, 31), (34, 31), (35, 29)], fill=(104, 214, 249)); d.point((33, 29), fill=(255, 255, 255))  # 식은땀
    else:
        d.line(M([(45, 75), (47, 76), (50, 76), (52, 77)]), fill=INK, width=1); both(lambda X: d.point((X(9), 74), fill=INK))
        d.line((50, 75, 56, 75), fill=(214, 130, 118)); d.point((53, 75), fill=SKIN)
        d.line((50, 79, 56, 79), fill=(214, 130, 118)); d.line((51, 80, 55, 80), fill=DARK)
    return im


def seat(face):
    w, h = face.size
    im = Image.new('RGBA', (w + PAD * 2, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for flip in (0, 1):                                    # 연두색 등받이, 한쪽에 회청색 머리 받침
        X = lambda x: im.width - 1 - x if flip else x
        d.polygon([(X(30), 44), (X(20), 62), (X(8), 100), (X(6), 113), (X(50), 113), (X(50), 44)], fill=(207, 214, 178), outline=INK)
        d.polygon([(X(31), 50), (X(24), 64), (X(14), 100), (X(12), 112), (X(18), 112), (X(28), 70)], fill=(176, 186, 148))
    d.ellipse((104, 46, 121, 100), fill=(112, 128, 148), outline=INK); d.ellipse((107, 50, 113, 92), fill=(140, 155, 173))
    im.alpha_composite(face, (PAD, 0))
    return im


if __name__ == '__main__':
    src = Image.open(os.path.join(UI, 'intro_face.png')).convert('RGBA')
    seat(face(src, True)).save(os.path.join(UI, 'intro_cam.png'))
    seat(face(src, False)).save(os.path.join(UI, 'intro_cam_smile.png'))
    print('ok')
