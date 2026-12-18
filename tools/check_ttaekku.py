"""땍꾸 시트 틈 검사: python tools/check_ttaekku.py (문제가 있으면 1로 끝난다)
- 모든 칸: 그림이 한 덩어리(위아래 · 좌우로 이어짐)여야 한다. 다리가 몸에서 떨어지면 걸린다.
- 걷기 · 뛰기 칸(옆모습 빼고): 바지가 시작하는 줄부터 엉덩이~발 길이의 40%까지는 다리 사이에 투명 칸이 없어야 한다
  (두 다리가 후드 밑단에서 바로 갈라져 뒤 배경이 비치지 않게)."""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S, POSES, EXPRS = 80, 23, 3
STEP = list(range(1, 9))  # 걷기 1~4 · 뛰기 5~8
CHECK = 0.4


def pieces(alpha):
    seen = np.zeros_like(alpha, bool)
    n = 0
    for y, x in zip(*np.nonzero(alpha)):
        if seen[y, x]:
            continue
        n += 1
        q = deque([(y, x)]); seen[y, x] = True
        while q:
            cy, cx = q.popleft()
            for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= ny < S and 0 <= nx < S and alpha[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True; q.append((ny, nx))
    return n


def biggest(mask):
    """8방향으로 이어진 가장 큰 덩어리만 남긴다."""
    seen = np.zeros_like(mask, bool); best = []
    for y, x in zip(*np.nonzero(mask)):
        if seen[y, x]:
            continue
        cur = []; q = deque([(y, x)]); seen[y, x] = True
        while q:
            cy, cx = q.popleft(); cur.append((cy, cx))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < S and 0 <= nx < S and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True; q.append((ny, nx))
        if len(cur) > len(best):
            best = cur
    out = np.zeros_like(mask, bool)
    for y, x in best:
        out[y, x] = True
    return out


def pants_top(cell):
    r, g, b, a = [cell[..., i].astype(int) for i in range(4)]
    blue = (a > 0) & (b > r + 12) & (b > 40)
    for y in range(S // 2, S):
        if blue[y].sum() >= 6:
            return y
    return None


def main():
    im = np.array(Image.open(os.path.join(ROOT, 'assets', 'sprites', 'ttaekku.png')).convert('RGBA'))
    bad = []
    for e in range(EXPRS):
        for p in range(POSES):
            for d in range(5):
                cell = im[(e * POSES + p) * S:(e * POSES + p + 1) * S, d * S:(d + 1) * S]
                alpha = cell[..., 3] > 0
                if pieces(alpha) > 1:
                    bad.append(f'표정 {e} 자세 {p} 방향 {d}: 그림이 여러 덩어리')
                if p not in STEP or d == 2:
                    continue
                top = pants_top(cell)
                ys = np.nonzero(alpha.any(1))[0]
                if top is None:
                    continue
                r, g, bl = [cell[..., i].astype(int) for i in range(3)]
                blue = biggest(alpha & (bl > r + 12) & (bl > 40))  # 바지 덩어리만(엉덩이 옆 팔 · 손과의 틈은 빼고)
                for y in range(top, top + int((ys[-1] - top) * CHECK)):
                    xs = np.nonzero(blue[y])[0]
                    if len(xs) and (~alpha[y, xs[0]:xs[-1] + 1]).any():
                        bad.append(f'표정 {e} 자세 {p} 방향 {d}: {y}줄 다리 사이가 비침')
                        break
    for b in bad:
        print(b)
    print('ok' if not bad else f'{len(bad)}곳 문제')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
