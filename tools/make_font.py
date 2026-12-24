"""작업실 화면 같은 캔버스 UI용 도트 글자판(굴림 12px, 화면용 비트맵 글꼴)을 만든다.
게임이 쓰는 모든 글자(data/*.js, src/*.js 안의 글자)를 모아 한 장에 그리고, 글자마다 너비를 적는다.
→ assets/ui/font12.png(흰 글자, 투명 바탕) · data/font.js(GAME_DATA.font)
python tools/make_font.py"""
import glob, json, os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = 'C:/Windows/Fonts/gulim.ttc'
SIZE, CW, CH, COLS = 12, 13, 14, 40
EXTRA = '？…·◀▶↑↓←→ⓘ★☆●○■□▲▼♥'


def chars():
    s = set(chr(c) for c in range(32, 127)) | set(EXTRA)
    for f in glob.glob(os.path.join(ROOT, 'data', '*.js')) + glob.glob(os.path.join(ROOT, 'src', '*.js')):
        if f.endswith('font.js'):
            continue
        s |= set(open(f, encoding='utf-8').read())
    return ''.join(sorted(c for c in s if c >= ' ' and c not in '\u3000\ufeff'))


def sheet(cs, size, cw, ch):
    font = ImageFont.truetype(FONT, size)
    rows = (len(cs) + COLS - 1) // COLS
    im = Image.new('1', (COLS * cw, rows * ch), 0)
    d = ImageDraw.Draw(im)
    d.fontmode = '1'
    adv = []
    for i, c in enumerate(cs):
        d.text(((i % COLS) * cw, (i // COLS) * ch + 1), c, font=font, fill=1)
        adv.append(min(cw, max(1, round(font.getlength(c)))))
    rgba = Image.new('RGBA', im.size, (0, 0, 0, 0))
    rgba.paste((255, 255, 255, 255), mask=im)
    rgba.save(os.path.join(ROOT, 'assets', 'ui', f'font{size}.png'))
    print(len(cs), 'chars', im.size)
    return {'src': f'assets/ui/font{size}.png?v={len(cs)}',  # 글자 수가 바뀌면 브라우저 캐시를 새로
            'cw': cw, 'ch': ch, 'cols': COLS, 'line': ch, 'adv': adv}


def build():
    cs = chars()
    meta = sheet(cs, SIZE, CW, CH)
    meta['chars'] = cs
    meta['small'] = sheet(cs, 11, 12, 13)  # 마지막 캠 화면의 말풍선. 굴림은 11px보다 작으면 획이 뭉개진다
    with open(os.path.join(ROOT, 'data', 'font.js'), 'w', encoding='utf-8') as f:
        f.write('// tools/make_font.py가 만든 도트 글자판(굴림 12px). 손으로 고치지 않는다.\n')
        f.write('GAME_DATA.font = ' + json.dumps(meta, ensure_ascii=False) + ';\n')


if __name__ == '__main__':
    build()
