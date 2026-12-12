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


def build():
    cs = chars()
    font = ImageFont.truetype(FONT, SIZE)
    rows = (len(cs) + COLS - 1) // COLS
    im = Image.new('1', (COLS * CW, rows * CH), 0)
    d = ImageDraw.Draw(im)
    d.fontmode = '1'
    adv = []
    for i, c in enumerate(cs):
        x, y = (i % COLS) * CW, (i // COLS) * CH
        d.text((x, y + 1), c, font=font, fill=1)
        adv.append(min(CW, max(1, round(font.getlength(c)))))
    rgba = Image.new('RGBA', im.size, (0, 0, 0, 0))
    rgba.paste((255, 255, 255, 255), mask=im)
    rgba.save(os.path.join(ROOT, 'assets', 'ui', 'font12.png'))
    meta = {'src': f'assets/ui/font12.png?v={len(cs)}',  # 글자 수가 바뀌면 브라우저 캐시를 새로
            'cw': CW, 'ch': CH, 'cols': COLS, 'line': CH, 'chars': cs, 'adv': adv}
    with open(os.path.join(ROOT, 'data', 'font.js'), 'w', encoding='utf-8') as f:
        f.write('// tools/make_font.py가 만든 도트 글자판(굴림 12px). 손으로 고치지 않는다.\n')
        f.write('GAME_DATA.font = ' + json.dumps(meta, ensure_ascii=False) + ';\n')
    print(len(cs), 'chars', im.size)


if __name__ == '__main__':
    build()
