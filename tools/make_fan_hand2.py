"""택청자 5명을 더 직접 그린 24×24 도트: 목버드 · 고그 · 가량 · 우앙국 · 째렁.
참고는 assets/ref/fans_clean.webp(닉네임은 fans_labeled.webp). 엑스트라 적(slime_*) 자리에 들어간다.
make_fan_hand.py의 캔버스를 같이 쓰지만, 그 파일의 main은 돌리지 않는다(다른 적 그림을 덮어쓰므로).
python tools/make_fan_hand2.py → assets/sprites/fan_<이름>.png, assets/sprites/fans_hand2_preview.png
"""
import os
import sys
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_fan_hand as H  # noqa: E402

H.P.update({
    'bird': (182, 160, 150), 'bird_d': (140, 118, 110), 'wing': (226, 196, 214), 'wing_d': (186, 150, 176),
    'band': (236, 140, 210), 'band_d': (196, 96, 170), 'violet': (150, 80, 190), 'violet_d': (104, 52, 146),
    'beak': (250, 200, 80), 'navy': (70, 92, 120), 'navy_d': (46, 62, 86), 'pants': (40, 44, 60),
    'ash': (130, 146, 156), 'ash_d': (86, 100, 112), 'ash_l': (176, 200, 206), 'dress': (54, 52, 62), 'dress_d': (34, 32, 40),
    'shirt_w': (244, 240, 236), 'shirt_wd': (200, 196, 200), 'phone': (60, 60, 70),
    'zskin': (110, 180, 220), 'zskin_d': (76, 140, 186), 'jacket': (60, 110, 170), 'jacket_d': (40, 78, 128),
    'tongue': (236, 110, 110), 'brown': (120, 86, 60), 'brown_d': (84, 58, 40), 'hammer': (90, 90, 100),
})
Cv = H.Cv


def mokbird():  # 목버드: 둥근 갈색 새, 분홍 두건, 옆으로 늘어진 보라 머리, 노란 부리, 벌린 날개
    c = Cv()
    c.ell(3.5, 13, 3, 2.4, 'wing'); c.ell(20.5, 13, 3, 2.4, 'wing_d')
    c.ell(12, 14, 8, 7.5, 'bird')
    c.ell(15, 18.5, 5, 3.5, 'bird_d')
    c.ell(12, 7.5, 7.5, 3.6, 'band'); c.rect(5, 8, 19, 9, 'band'); c.rect(14, 8, 19, 9, 'band_d')
    c.put(19, 4, 'band'); c.put(20, 4, 'band_d')                         # 두건 끝
    c.rect(15, 10, 18, 16, 'violet'); c.rect(17, 12, 18, 18, 'violet_d')  # 보라 머리
    c.rect(4, 10, 6, 13, 'violet')
    c.put(9, 12, 'line'); c.put(9, 13, 'line'); c.put(13, 12, 'line'); c.put(13, 13, 'line')
    c.put(10, 15, 'beak'); c.put(11, 15, 'beak'); c.put(11, 16, 'gold_d'); c.put(10, 16, 'beak')
    c.put(7, 14, 'blush'); c.put(14, 14, 'blush')
    c.rect(9, 21, 9, 22, 'gold_d'); c.rect(14, 21, 14, 22, 'gold_d')    # 발
    return c.outline()


def gog():  # 고그: 대머리 할아버지, 동그란 안경, 남색 스웨터
    c = Cv()
    c.rect(9, 19, 11, 22, 'pants'); c.rect(13, 19, 15, 22, 'pants')
    c.ell(12, 16.5, 6.5, 4.5, 'navy'); c.ell(14.5, 17.5, 4, 3.2, 'navy_d')
    c.ell(12, 9, 7, 6.5, 'skin'); c.ell(15, 11, 3.5, 4, 'skin_d')
    c.ell(12, 9.5, 6, 5.5, 'skin')
    c.put(12, 2, 'dark'); c.put(13, 1, 'dark'); c.put(10, 3, 'dark')     # 머리카락 몇 가닥
    for ex in (9, 15):                                                    # 둥근 안경
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)): c.put(ex + dx, 10 + dy, 'dark')
        c.put(ex, 10, 'white')
    c.put(12, 10, 'dark')
    c.put(11, 13, 'skin_d'); c.put(12, 13, 'skin_d')
    c.put(7, 12, 'blush'); c.put(17, 12, 'blush')
    return c.outline()


def garyang():  # 가량: 회청색 긴 머리 + 앞머리, 검은 원피스
    c = Cv()
    c.ell(12, 10, 8, 8, 'ash'); c.rect(4, 10, 7, 19, 'ash'); c.rect(17, 10, 20, 19, 'ash_d')
    c.tri(((8, 14), (16, 14), (12, 22)), 'dress')
    c.rect(8, 16, 16, 21, 'dress'); c.rect(14, 16, 16, 21, 'dress_d')
    c.rect(10, 22, 10, 23, 'pants'); c.rect(14, 22, 14, 23, 'pants')
    c.ell(12, 11.5, 5, 4.5, 'skin')
    c.rect(7, 5, 17, 8, 'ash'); c.put(9, 9, 'ash'); c.put(13, 9, 'ash'); c.put(16, 9, 'ash')   # 앞머리
    c.put(9, 4, 'ash_l'); c.put(10, 4, 'ash_l'); c.put(8, 5, 'ash_l')
    c.put(10, 11, 'dark'); c.put(10, 12, 'dark'); c.put(14, 11, 'dark'); c.put(14, 12, 'dark')
    c.put(12, 14, 'skin_d')
    c.put(8, 13, 'blush'); c.put(16, 13, 'blush')
    return c.outline()


def wangguk():  # 우앙국: 뾰족한 검은 머리, 귀에 댄 휴대폰, 흰 셔츠 + 검은 넥타이
    c = Cv()
    c.rect(9, 20, 11, 22, 'black'); c.rect(13, 20, 15, 22, 'black')
    c.rect(8, 15, 16, 19, 'shirt_w'); c.rect(15, 15, 16, 19, 'shirt_wd')
    c.rect(8, 19, 16, 19, 'black')                                       # 허리띠
    c.rect(12, 15, 12, 18, 'black'); c.put(11, 15, 'black')               # 넥타이
    c.ell(11.5, 9.5, 6.5, 6, 'skin'); c.ell(15, 11, 2.5, 3.5, 'skin_d')
    c.ell(12, 6, 7, 3.5, 'black'); c.rect(5, 6, 18, 8, 'black'); c.put(5, 9, 'black')
    c.tri(((5, 5), (10, 4), (4, 1)), 'black'); c.tri(((9, 4), (14, 3), (11, 0)), 'black'); c.tri(((13, 4), (18, 5), (19, 1)), 'black')
    c.put(9, 4, 'black_l'); c.put(13, 3, 'black_l')
    c.rect(17, 9, 19, 13, 'phone'); c.rect(18, 14, 19, 16, 'skin')       # 휴대폰 든 손
    c.put(8, 11, 'dark'); c.put(8, 12, 'dark'); c.put(12, 11, 'dark'); c.put(12, 12, 'dark')
    c.put(10, 14, 'skin_d')
    c.put(6, 13, 'blush')
    return c.outline()


def jjaereong():  # 째렁: 파란 얼굴, 큰 흰 눈, 혀 내민 입, 갈색 덥수룩 머리, 파란 재킷, 망치
    c = Cv()
    c.rect(9, 20, 11, 22, 'pants'); c.rect(13, 20, 15, 22, 'pants')
    c.rect(7, 15, 17, 19, 'jacket'); c.rect(15, 15, 17, 19, 'jacket_d'); c.rect(11, 15, 13, 19, 'navy')
    c.ell(12, 10, 7, 6, 'zskin'); c.ell(15.5, 12, 3, 3.5, 'zskin_d')
    c.ell(12, 5, 7.5, 3, 'brown'); c.rect(5, 5, 7, 8, 'brown'); c.rect(16, 5, 19, 8, 'brown_d')
    c.put(9, 8, 'brown'); c.put(13, 8, 'brown'); c.put(19, 9, 'brown_d')
    for ex in (9, 14):                                                    # 큰 흰 눈
        c.rect(ex - 1, 9, ex + 1, 11, 'white'); c.put(ex, 10, 'dark')
    c.rect(9, 13, 14, 14, 'dark'); c.rect(11, 14, 13, 15, 'tongue')       # 벌린 입 + 혀
    c.rect(1, 6, 4, 8, 'hammer'); c.rect(3, 9, 3, 13, 'brown_d')          # 망치
    return c.outline()


SPRITES = {'fan_mokbird': mokbird, 'fan_gog': gog, 'fan_garyang': garyang, 'fan_wangguk': wangguk, 'fan_jjaereong': jjaereong}


def main():
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'sprites')
    ims = []
    for name, fn in SPRITES.items():
        im = fn()
        im.save(os.path.join(out, name + '.png'))
        ims.append(im)
    pv = Image.new('RGBA', (len(ims) * 26 * 4, 26 * 4), (60, 56, 64, 255))
    for i, im in enumerate(ims):
        big = im.resize((96, 96), Image.NEAREST)
        pv.alpha_composite(big, (i * 104 + 4, 4))
    pv.save(os.path.join(out, 'fans_hand2_preview.png'))


if __name__ == '__main__':
    main()
