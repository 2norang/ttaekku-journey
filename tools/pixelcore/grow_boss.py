"""보스 4칸 시트(192×48)의 키를 늘리고 발을 칸 맨 아래 줄에 붙인다.
늘리는 자리는 칸마다 발끝(그림의 맨 아래 줄)에서 위로 센 줄 번호로 준다. 그 줄을 한 번 더 그려 넣으므로
무늬 없이 같은 줄이 이어지는 자리(몸통 · 치마 · 다리)를 고른다. 몸이 위아래로 움직이는 칸도 발끝에서 세므로
같은 부위가 늘어난다. 몸만 내려앉는 칸처럼 부위의 줄 번호가 칸마다 다르면 "7,6,6,7"처럼 칸마다 따로 준다.
python tools/pixelcore/grow_boss.py <assets/sprites/boss_x.png> <발끝에서 위로 센 줄 번호...>
  예) python tools/pixelcore/grow_boss.py assets/sprites/boss_bdpia.png 7,6,6,7 7,6,6,7 3
"""
import sys
from PIL import Image

N = 48


def grow(cell, ups):
    bottom = cell.getbbox()[3] - 1            # the feet's row
    rows = [cell.crop((0, y, N, y + 1)) for y in range(bottom + 1)]
    for up in sorted(ups):                    # from the feet up, so later indices stay put
        y = bottom - up
        rows.insert(y, rows[y].copy())
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    for k, r in enumerate(rows[-N:]):         # the feet on the cell's last row
        out.paste(r, (0, N - min(len(rows), N) + k))
    return out


if __name__ == '__main__':
    path = sys.argv[1]
    specs = [[int(v) for v in a.split(',')] for a in sys.argv[2:]]
    sheet = Image.open(path).convert('RGBA')
    new = Image.new('RGBA', sheet.size, (0, 0, 0, 0))
    for k in range(sheet.width // N):
        ups = [sp[k] if len(sp) > 1 else sp[0] for sp in specs]
        new.paste(grow(sheet.crop((k * N, 0, k * N + N, N)), ups), (k * N, 0))
    new.save(path)
    print('wrote', path, [new.crop((k * N, 0, k * N + N, N)).getbbox() for k in range(sheet.width // N)])
