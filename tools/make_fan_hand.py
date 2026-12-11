"""꼭 넣을 팬 캐릭터 두 명을 직접 그린 32×32 도트. (자동 축소로는 알아보기 어려워서)
- 너굴: 검은 단발 + 동그란 너구리 귀, 회갈색 얼굴에 너구리 눈가 무늬, 졸린 눈, 줄무늬 꼬리
- 나체: 민트색 네모 로봇, 검은 눈 슬롯, 가슴 패널, 집게 손, 머리의 하얀 뿔
python tools/make_fan_hand.py → assets/sprites/doodle_bug.png(너굴), notif_popup.png(나체)
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_ttaekku import Canvas, PAL, S
from PIL import Image

PAL.update({
    'r_hair': (20, 18, 22), 'r_hair_l': (58, 52, 62), 'r_face': (140, 122, 118), 'r_mask': (88, 74, 74),
    'r_eye': (250, 250, 250), 'r_nose': (16, 12, 12), 'r_body': (236, 186, 146), 'r_body_d': (204, 150, 116),
    't_dark': (52, 46, 50), 't_light': (150, 142, 150),
    'm_hi': (200, 236, 220), 'm': (150, 208, 186), 'm_d': (80, 138, 128), 'm_dd': (44, 70, 70),
    'm_slot': (120, 176, 164), 'm_leg': (90, 108, 108), 'm_foot': (46, 58, 58), 'horn': (250, 250, 248),
})


def racoon():
    cv = Canvas()
    # 줄무늬 꼬리 (몸 뒤)
    for i, (x, y) in enumerate([(22, 27), (24, 26), (26, 25), (27, 23), (28, 21), (28, 19), (28, 17)]):
        cv.ellipse(x, y, 1.9, 1.9, 't_dark' if i % 2 == 0 else 't_light')
    # 몸 · 팔 · 발
    cv.ellipse(16, 25, 5.5, 4.5, 'r_body', 'r_body_d', 1)
    cv.rect(9, 22, 11, 25, 'r_body'); cv.rect(21, 22, 23, 25, 'r_body_d')
    cv.rect(12, 29, 14, 30, 'r_body_d'); cv.rect(18, 29, 20, 30, 'r_body_d')
    # 귀
    for ex in (8.5, 23.5):
        cv.ellipse(ex, 5, 3.2, 3.2, 'r_hair'); cv.ellipse(ex, 5.3, 1.5, 1.5, 'r_hair_l')
    # 머리카락(단발) + 얼굴
    cv.ellipse(16, 12, 9.5, 8.5, 'r_hair')
    cv.rect(7, 12, 9, 19, 'r_hair'); cv.rect(23, 12, 25, 19, 'r_hair')
    cv.ellipse(16, 15, 6.5, 4.8, 'r_face')
    cv.rect(10, 9, 22, 11, 'r_hair')               # 앞머리
    for x in (12, 15, 18, 21): cv.put(x, 12, 'r_hair')
    cv.put(11, 6, 'r_hair_l'); cv.put(14, 5, 'r_hair_l'); cv.put(19, 5, 'r_hair_l')
    # 너구리 눈가 무늬 + 졸린 눈
    cv.ellipse(16, 14, 6.3, 1.9, 'r_mask')
    cv.rect(11, 14, 13, 14, 'r_eye'); cv.rect(18, 14, 20, 14, 'r_eye')
    cv.rect(11, 13, 13, 13, 'r_nose'); cv.rect(18, 13, 20, 13, 'r_nose')   # 반쯤 감은 눈꺼풀
    cv.put(13, 14, 'r_nose'); cv.put(20, 14, 'r_nose')                     # 눈동자
    # 코 · 입(씩 웃음)
    cv.rect(15, 16, 16, 16, 'r_nose')
    cv.put(14, 18, 'r_mask'); cv.rect(15, 18, 17, 18, 'r_nose'); cv.put(18, 17, 'r_nose')
    cv.outline()
    return cv.im


def nache():
    cv = Canvas()
    # 다리 · 발
    cv.rect(11, 25, 13, 27, 'm_leg'); cv.rect(19, 25, 21, 27, 'm_leg')
    cv.rect(10, 28, 14, 30, 'm_foot'); cv.rect(18, 28, 22, 30, 'm_foot')
    # 팔(파이프) + 집게 손
    cv.rect(7, 16, 8, 22, 'm_d'); cv.rect(6, 23, 9, 23, 'm'); cv.put(6, 24, 'm'); cv.put(9, 24, 'm')
    cv.rect(24, 16, 25, 20, 'm_d'); cv.rect(24, 21, 27, 21, 'm'); cv.put(27, 20, 'm'); cv.put(27, 22, 'm')
    # 몸통 상자
    cv.rect(10, 15, 22, 24, 'm'); cv.rect(20, 15, 22, 24, 'm_d'); cv.rect(10, 15, 19, 15, 'm_hi')
    cv.rect(12, 17, 18, 22, 'm_dd')
    for x in (13, 15, 17): cv.rect(x, 18, x, 21, 'm_slot')
    cv.rect(23, 17, 23, 19, 'm_dd')                 # 옆 손잡이
    # 목
    cv.rect(14, 14, 17, 14, 'm_dd')
    # 머리 상자
    cv.rect(8, 4, 23, 13, 'm'); cv.rect(21, 4, 23, 13, 'm_d'); cv.rect(8, 4, 20, 4, 'm_hi')
    cv.rect(10, 8, 19, 9, 'm_dd')                   # 눈 슬롯
    cv.put(11, 8, 'm_slot')
    cv.rect(21, 7, 22, 10, 'm_dd')                  # 옆 노브
    cv.rect(9, 5, 11, 5, 'm_hi')
    # 하얀 뿔
    cv.tri([(8.5, 4.5), (11, 4.5), (9, 0.8)], 'horn')
    cv.outline()
    return cv.im


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, 'assets', 'sprites')
    r, n = racoon(), nache()
    r.save(os.path.join(out, 'doodle_bug.png')); n.save(os.path.join(out, 'notif_popup.png'))
    pv = Image.new('RGBA', (S * 2 * 8, S * 8), (60, 56, 64, 255))
    pv.alpha_composite(r.resize((S * 8, S * 8), Image.NEAREST), (0, 0))
    pv.alpha_composite(n.resize((S * 8, S * 8), Image.NEAREST), (S * 8, 0))
    pv.save(os.path.join(out, 'fans_hand_preview.png'))
    print('ok')


if __name__ == '__main__':
    main()
