"""땍꾸 도트 시트를 샘플 그림(assets/ref/ttaekku_ref.webp)에서 그대로 만든다.

1) 샘플 4칸(앞 · 앞오른쪽 · 오른쪽 · 뒤오른쪽)을 잘라 배경을 지운다. 뒤는 뒤오른쪽의 왼쪽 반을 접어 만든다.
2) 색을 섞지 않고 줄인다: 먼저 큰 그림을 PAL_N색으로 묶고, 작은 칸마다 그 안에서 가장 많은 색 하나를 고른다.
   (예전 시트가 흐렸던 까닭은 줄이면서 이웃 색을 평균 냈기 때문)
3) 바깥 테두리에 1px 짙은 외곽선을 둘러 밝은 바닥 위에서도 또렷하게 한다.
4) 부위(머리 · 몸통 · 다리)를 옮겨 걷기 · 뛰기 · 앉기를, 얼굴에 덧그려 웃음 · 화남을 만든다.

시트: 한 칸 80×80(게임은 40 크기로 그리고 화면이 2배라 1:1로 보인다).
가로 5칸 = 방향(앞 · 앞옆 · 옆 · 뒤옆 · 뒤), 왼쪽 3방향은 게임이 좌우 반전한다.
세로 69줄 = 표정 3(보통 · 웃음 · 화남) × 자세 23(서기 1 · 걷기 4 · 뛰기 4 · 앉기 1 · 숨쉬기 6 · 눈 감은 숨쉬기 6 · 태클 1), 줄 = 표정 × 23 + 자세.
태클 줄은 tools/make_ttaekku_slide.py가 마지막에 넣는다.
실행: python tools/make_ttaekku.py → assets/sprites/ttaekku.png, assets/sprites/ttaekku_preview.png
"""
from PIL import Image, ImageEnhance, ImageDraw
from collections import deque
import numpy as np
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, 'assets', 'ref', 'ttaekku_ref.webp')
S = 80
PANELS = [(0, 282), (283, 587), (588, 891), (892, 1163)]
BOTTOM = 515  # 아래 글자(FRONT 등) 위까지
PAL_N = 40
DARK_BOOST = 2.4  # 안경테 · 외곽선 같은 짙은 선이 줄일 때 사라지지 않게


def is_bg(c):
    r, g, b = c
    lum = (r * 3 + g * 6 + b) / 10
    return lum > 175 or (b - r > 30 and lum > 95)


def cut(ref, x0, x1):
    """패널을 잘라 바깥 배경(밝은 색 · 파란 선 · 바닥 그림자)을 지우고 가장 큰 덩어리만 남긴다."""
    im = ref.crop((x0 + 3, 0, x1 - 3, BOTTOM)).convert('RGBA')
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        i = y * w + x
        if seen[i] or not is_bg(px[x, y][:3]):
            continue
        seen[i] = 1
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                q.append((nx, ny))
    a = np.array(im)[:, :, 3] > 0
    lab = np.zeros(a.shape, int); n = 0; best = (0, 0)
    for sy, sx in zip(*np.nonzero(a)):
        if lab[sy, sx]:
            continue
        n += 1; cnt = 0; st = [(sy, sx)]; lab[sy, sx] = n
        while st:
            y, x = st.pop(); cnt += 1
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and a[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = n; st.append((ny, nx))
        if cnt > best[1]:
            best = (n, cnt)
    arr = np.array(im)
    arr[lab != best[0]] = 0
    im = Image.fromarray(arr)
    return im.crop(im.getbbox())


BOOST = None


def majority_down(idx, alpha, k):
    """idx: 색 번호(큰 그림), alpha: 불투명 여부. 작은 칸마다 가장 많은 색. 반 넘게 비면 투명(-1)."""
    h, w = idx.shape
    sh, sw = max(1, round(h * k)), max(1, round(w * k))
    out = np.full((sh, sw), -1, int)
    ys = np.linspace(0, h, sh + 1).astype(int); xs = np.linspace(0, w, sw + 1).astype(int)
    for j in range(sh):
        for i in range(sw):
            blk = idx[ys[j]:ys[j + 1], xs[i]:xs[i + 1]]
            al = alpha[ys[j]:ys[j + 1], xs[i]:xs[i + 1]]
            if al.mean() < 0.5:
                continue
            # 가운데 쪽 칸에 무게를 더 둔다(경계 번짐 줄이기)
            bh, bw = blk.shape
            wy = 1 + np.minimum(np.arange(bh), np.arange(bh)[::-1])[:, None]
            wx = 1 + np.minimum(np.arange(bw), np.arange(bw)[::-1])[None, :]
            wgt = (wy * wx) * al
            counts = np.bincount(blk.ravel(), weights=wgt.ravel(), minlength=PAL_N) * BOOST
            out[j, i] = int(counts.argmax())
    return out


def base_frames():
    ref = Image.open(REF).convert('RGB')
    ref = ImageEnhance.Color(ref).enhance(1.25)
    ref = ImageEnhance.Contrast(ref).enhance(1.12)
    figs = [cut(ref, a, b) for a, b in PANELS]
    br = figs[3]
    half = br.crop((0, 0, br.width // 2, br.height))
    back = Image.new('RGBA', (half.width * 2, br.height))
    back.paste(half, (0, 0)); back.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (half.width, 0))
    figs.append(back)
    # 다섯 칸이 같은 색 묶음을 쓰도록 한꺼번에 색을 고른다
    strip = Image.new('RGB', (sum(f.width for f in figs), max(f.height for f in figs)), (0, 0, 0))
    x = 0
    for f in figs:
        strip.paste(f.convert('RGB'), (x, 0), f); x += f.width
    mask = Image.new('L', strip.size, 0); x = 0
    for f in figs:
        mask.paste(f.getchannel('A'), (x, 0)); x += f.width
    sample = np.array(strip)[np.array(mask) > 0]
    pal_img = Image.fromarray(sample.reshape(1, -1, 3).astype(np.uint8)).quantize(PAL_N, method=Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE)
    pal = np.array(pal_img.getpalette()[:PAL_N * 3]).reshape(-1, 3)
    # 짙은 갈색(안경테 가장자리가 피부와 섞인 색)은 검정 선으로
    lum = pal @ np.array([0.3, 0.6, 0.1])
    darkest = pal[np.argmin(lum)].copy()
    for i in range(PAL_N):
        if lum[i] < 60 and pal[i][0] - pal[i][2] > 14:
            pal[i] = darkest
    pal_img.putpalette([int(v) for v in pal.ravel()] + [0] * (768 - PAL_N * 3))
    global BOOST
    lum = pal @ np.array([0.3, 0.6, 0.1])
    BOOST = np.where(lum < 45, DARK_BOOST, 1.0)
    hmax = max(f.height for f in figs)
    k = (S - 4) / hmax  # 키를 모두 같게, 외곽선 · 몸이 뜨는 1줄 자리 남김
    frames = []
    for f in figs:
        q = f.convert('RGB').quantize(palette=pal_img, dither=Image.Dither.NONE)
        idx = np.array(q).astype(int)
        idx[idx >= PAL_N] = int(np.argmin(lum))  # 채운 빈 색 자리(검정)는 가장 짙은 색으로
        al = np.array(f.getchannel('A')) > 0
        frames.append(majority_down(idx, al, k))
    return frames, pal


def tidy(idx):
    """혼자 튀어나온 점(이웃 0~1개)을 지우고, 네 이웃이 모두 같은 색인 외딴 점은 그 색으로 맞춘다."""
    h, w = idx.shape
    out = idx.copy()
    for y in range(h):
        for x in range(w):
            nb = [idx[y + dy, x + dx] if 0 <= y + dy < h and 0 <= x + dx < w else -1 for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))]
            if idx[y, x] >= 0 and sum(n >= 0 for n in nb) <= 1:
                out[y, x] = -1
            elif idx[y, x] >= 0 and nb[0] == nb[1] == nb[2] == nb[3] and nb[0] >= 0 and nb[0] != idx[y, x]:
                out[y, x] = nb[0]
            elif idx[y, x] >= 0 and idx[y, x] not in nb:  # 이웃 넷과 모두 다른 외딴 점: 셋 이상 같은 이웃 색으로
                best = max(set(nb), key=nb.count)
                if best >= 0 and nb.count(best) >= 3:
                    out[y, x] = best
    return out


def despeckle(idx, pal, near=36):
    """튀는 점 정리(pixelcore: 무늬는 2px 이상 덩어리, 외딴 점은 1% 아래). 여덟 이웃에 같은 색이 하나도 없는 안쪽 칸을
    가장 흔한 '비슷한 색'(RGB 거리 near 안) 이웃으로 맞춘다. 비슷한 색 이웃이 없으면 일부러 찍은 점(눈 · 수염 · 끈)이라 둔다.
    얼굴 덧그림 색(PAL_N 이상)과 외곽 칸은 건드리지 않는다. 한 번만 훑는다(번져서 깎이지 않게)."""
    h, w = idx.shape
    out = idx.copy()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            v = idx[y, x]
            if v < 0 or v >= PAL_N or (idx[y - 1, x] < 0 or idx[y + 1, x] < 0 or idx[y, x - 1] < 0 or idx[y, x + 1] < 0):
                continue
            nb = [idx[y + dy, x + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]
            if v in nb:
                continue
            cand = [n for n in nb if 0 <= n < PAL_N and ((pal[n] - pal[v]) ** 2).sum() < near * near]
            if cand:
                out[y, x] = max(set(cand), key=cand.count)
    return out


def plug_holes(idx, line):
    """네 이웃이 모두 그림인 1px 투명 구멍은 외곽선 색으로 메운다(팔과 몸 사이에 바닥이 한 점 비쳐 보이지 않게)."""
    out = idx.copy()
    h, w = idx.shape
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if idx[y, x] < 0 and idx[y - 1, x] >= 0 and idx[y + 1, x] >= 0 and idx[y, x - 1] >= 0 and idx[y, x + 1] >= 0:
                out[y, x] = line
    return out


def outline(idx, line, dk=None):
    """투명 칸 중 그림에 닿는 곳에 외곽선.
    선택 외곽선: 빛(왼쪽 위)을 받는 위 · 왼쪽 가장자리는 검정 대신 닿은 부위의 두 단계 어두운 색으로
    (큰 캐릭터가 오려 붙인 듯 보이지 않게). 그 색이 검정과 거의 같으면 그냥 검정."""
    h, w = idx.shape
    out = idx.copy()
    for y in range(h):
        for x in range(w):
            if idx[y, x] >= 0:
                continue
            for dy, dx in ((1, 0), (0, 1), (-1, 0), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and idx[ny, nx] >= 0 and idx[ny, nx] != line:
                    v = idx[ny, nx]
                    lit = (dy, dx) in ((1, 0), (0, 1))  # 이 칸이 그림의 위 · 왼쪽
                    out[y, x] = int(dk[dk[v]]) if lit and dk is not None and LUM[dk[dk[v]]] > LUM[line] + 18 else line
                    break
    return out


def place(small):
    """80칸 가운데 아래에 놓는다(발이 아래 1줄 위)."""
    cell = np.full((S, S), -1, int)
    h, w = small.shape
    x0 = (S - w) // 2; y0 = S - 1 - h
    cell[y0:y0 + h, x0:x0 + w] = small
    return cell


def to_img(cell, pal):
    rgba = np.zeros((S, S, 4), np.uint8)
    m = cell >= 0
    rgba[m, :3] = pal[cell[m]]
    rgba[m, 3] = 255
    return Image.fromarray(rgba)


# 얼굴: 원래 얼굴 안쪽을 피부로 지우고, 안경 · 눈 · 눈썹 · 수염 · 입을 좌표대로 새로 그린다(삐뚤어짐 없음).
# 방향마다 지울 네모, 렌즈 둘(왼 · 오른 x 범위), 안경다리, 눈 x, 눈썹, 코, 입 가운데.
FACE = {
    0: dict(clear=(31, 11, 48, 23), lens=[(31, 38), (41, 48)], ly=(14, 18), bridge=[(39, 15), (40, 15)],
            temple=[(30, 15), (49, 15)], eyes=[36, 43], brows=[(32, 36, 1), (43, 47, -1)], nose=[(39, 20), (40, 20)], mouth=39.5),
    # 반측면: 가까운 렌즈는 넓게, 먼 렌즈는 좁게 얼굴 안쪽에. 안경다리는 귀(x 33) 쪽으로
    1: dict(clear=(37, 11, 48, 23), lens=[(37, 43), (45, 48)], ly=(14, 18), bridge=[(44, 15)],
            temple=[(34, 15), (35, 15), (36, 15)], eyes=[41, 46], brows=[(38, 41, 1), (45, 47, -1)], nose=[(46, 19), (47, 18)], mouth=45),
    # 옆: 실제로 옆에서 본 안경처럼 안경다리와 얇은 앞테만(렌즈 · 눈은 안 보임)
    2: dict(clear=(37, 11, 50, 24), lens=[], ly=(14, 17), bridge=[],
            temple=[(42, 15), (43, 15), (44, 15), (45, 15), (46, 15), (47, 15), (48, 14), (49, 14), (49, 15), (49, 16), (49, 17), (48, 17)],
            eyes=[], brows=[(46, 49, 1)], nose=[], mouth=48, side=True,
            ear=[(40, 14, 'D'), (41, 14, 'D'), (39, 15, 'D'), (40, 15, 'V'), (41, 15, 'D'), (39, 16, 'D'), (40, 16, 'V'), (41, 16, 'D'), (40, 17, 'D'), (41, 17, 'D')]),
}


FACE_COL = {'K': (18, 16, 20), 'L': (255, 226, 196), 'E': (24, 18, 18), 'W': (176, 132, 108), 'V': (138, 98, 80),
            'D': (226, 160, 118), 'B': (230, 172, 138), 'M': (150, 38, 44), 'T': (255, 252, 246), 'R': (246, 150, 132)}
EXPRS = ['normal', 'smile', 'angry']
POSES = [('idle', 0)] + [('walk', i) for i in range(4)] + [('run', i) for i in range(4)] + [('crouch', 0)]


def add_colors(pal):
    """얼굴 덧그림 색을 팔레트 뒤에 붙이고, 이름 → 번호 표를 돌려준다."""
    names = list(FACE_COL)
    pal = np.vstack([pal, np.array([FACE_COL[n] for n in names])])
    return pal, {n: PAL_N + i for i, n in enumerate(names)}


def paint_face(cell, d, expr, cmap):
    if d not in FACE:
        return cell
    F = FACE[d]
    out = cell.copy()

    def put(x, y, ch):
        if 0 <= x < S and 0 <= y < S and out[y, x] >= 0:
            out[y, x] = cmap[ch] if ch in cmap else ch

    # 1) 얼굴 안쪽(여덟 이웃이 모두 그림인 칸)을 피부로
    x0, y0, x1, y1 = F['clear']
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            nb = cell[y - 1:y + 2, x - 1:x + 2]
            if (nb >= 0).all():
                out[y, x] = SKIN
    side = F.get('side')
    ty, by = F['ly']
    for (x, y, ch) in F.get('ear', []):
        put(x, y, ch)
    # 2) 안경: 네모 테 + 밝은 렌즈 + 다리
    for (a, b) in F['lens']:
        for x in range(a, b + 1):
            put(x, ty, 'K'); put(x, by, 'K')
        for y in range(ty, by + 1):
            put(a, y, 'K'); put(b, y, 'K')
        for y in range(ty + 1, by):
            for x in range(a + 1, b):
                put(x, y, 'L')
    for (x, y) in F['bridge'] + F['temple']:
        put(x, y, 'K')
    # 3) 눈: 렌즈 안쪽, 가운데로 모인 자리. 웃음은 ^ 모양, 화남은 가로로 두 칸
    ey = ty + 2 if by - ty > 3 else ty + 1
    for x in F['eyes']:
        inward = 1 if x == min(F['eyes']) and len(F['eyes']) > 1 else -1
        if expr == 'smile':  # ^ 모양
            put(x, ey - (0 if by - ty > 3 else 0), 'E'); put(x - 1, ey + 1, 'E') if by - ty > 3 else None; put(x + 1, ey + 1, 'E') if by - ty > 3 else put(x + 1, ey, 'E')
            if by - ty <= 3:
                put(x - 1, ey, 'E')
        elif expr == 'angry':  # 가로로 째려보는 눈(바깥쪽으로 한 칸, 안경테에 붙지 않게)
            put(x, ey, 'E'); put(x - inward if len(F['eyes']) > 1 else x - 1, ey, 'E')
        else:  # 점 하나
            put(x, ey, 'E')
    # 4) 눈썹: 옅은 갈색 1줄. 바깥 끝이 살짝 내려간 보통 모양, 웃음은 한 줄 위, 화남은 안쪽이 내려감
    for (a, b, inner) in F['brows']:
        xs = list(range(a, b + 1))
        for x in xs:
            in_side = (x >= b - 1) if inner == 1 else (x <= a + 1)
            out_end = (x == a) if inner == 1 else (x == b)
            y = ty - 2
            if expr == 'smile':
                y = ty - 3 if not out_end else ty - 2
            elif expr == 'angry':
                y = ty - 1 if in_side else ty - 2
            elif out_end:
                y = ty - 1
            put(x, y, 'V' if expr == 'angry' else 'W')
    for (x, y) in F['nose']:
        put(x, y, 'D')
    # 5) 입 · 수염
    m = F['mouth']
    if side:  # 옆얼굴: 입은 얼굴 앞끝(x 48~50)에서 뒤로
        put(43, 22, 'B'); put(45, 24, 'B'); put(47, 24, 'B')
        if expr == 'smile':
            put(45, 21, 'M'); put(46, 22, 'M')
            for x in (47, 48, 49):
                put(x, 22, 'T'); put(x, 23, 'M')
        elif expr == 'angry':
            for x in (46, 47, 48, 49):
                put(x, 21, 'K'); put(x, 24, 'K')
            for y in (22, 23):
                put(46, y, 'K')
                for x in (47, 48, 49):
                    put(x, y, 'T' if y == 22 else 'M')
        else:
            put(46, 21, 'M'); put(47, 22, 'M'); put(48, 22, 'T'); put(49, 22, 'T')
        return out
    L = int(m - 2.5) if d == 0 else int(m - 2)   # 입 왼끝(이)
    R = int(m + 2.5) if d == 0 else int(m + 1)   # 입 오른끝(이)
    for x in range(L - 1, R + 2, 2):             # 옅은 수염 점
        put(x, 24, 'B')
    if expr == 'smile':
        put(L - 2, 20, 'M'); put(R + 2, 20, 'M')
        for x in range(L - 1, R + 2):
            put(x, 21, 'T')
        for x in range(L, R + 1):
            put(x, 22, 'M')
        for x in range(L + 1, R):
            put(x, 23, 'M')
        put(L - 1, 22, 'M'); put(R + 1, 22, 'M')
        br = F['lens'][0][0] + 1, F['lens'][-1][1] - 1
        put(br[0], 19, 'R'); put(br[0] + 1, 19, 'R'); put(br[1], 19, 'R'); put(br[1] - 1, 19, 'R')
    elif expr == 'angry':
        for x in range(L, R + 1):
            put(x, 20, 'K'); put(x, 24, 'K')
        for y in (21, 22, 23):
            put(L - 1, y, 'K'); put(R + 1, y, 'K')
            for x in range(L, R + 1):
                put(x, y, 'T' if y == 21 else 'M')
    else:
        for x in range(L, R + 1):
            put(x, 20, 'B')
        put(L - 1, 21, 'M'); put(R + 1, 21, 'M')
        for x in range(L, R + 1):
            put(x, 22, 'T')
        put(L - 1, 22, 'M'); put(R + 1, 22, 'M')
        for x in range(L, R + 1):
            put(x, 23, 'M')
    return out


def darker(pal):
    """번호마다 더 어두운 팔레트 색(먼 다리용)."""
    lum = pal @ np.array([0.3, 0.6, 0.1])
    out = []
    for i, c in enumerate(pal):
        target = c * 0.68
        dist = ((pal - target) ** 2).sum(1) + (lum > lum[i]) * 1e9
        out.append(int(np.argmin(dist)))
    return np.array(out)


def blue_rows(cell, pal):
    """청바지(파랑) 칸이 많은 줄 = 다리."""
    rows = []
    for y in range(S):
        c = cell[y][cell[y] >= 0]
        if len(c) and (np.sum((pal[c][:, 2] - pal[c][:, 0]) > 25) >= max(2, len(c) * 0.4)):
            rows.append(y)
    return rows


# 팔 자리: 앞 · 뒤 · 앞옆 · 뒤옆은 몸통 양옆의 세로 띠(x 범위), 옆은 몸통 위에 겹친 팔(어깨 → 손 선)
ARM_BANDS = {0: [(0, 29), (50, 79)], 1: [(0, 33), (51, 79)], 3: [(0, 30), (48, 79)], 4: [(0, 30), (50, 79)]}
ARM_Y = (31, 59)           # 어깨 ~ 손 끝
SIDE_ARM = ((39, 33), (41, 56), 3.2)  # 옆모습 팔: 어깨, 손, 굵기


def rotate_piece(pts, pivot, dx_target, length):
    """조각(pts: {(y, x): 색})을 pivot을 축으로 통째로 돌린다(꺾임 없이). 끝(pivot에서 length 아래)이 dx_target만큼 옆으로 가게.
    돌린 뒤 끝이 올라간 만큼(rise)도 돌려준다."""
    if not pts or not dx_target:
        return dict(pts), 0
    px, py = pivot
    sn = max(-0.95, min(0.95, -dx_target / length))
    cs = (1 - sn * sn) ** 0.5
    ys = [y for y, x in pts]; xs = [x for y, x in pts]
    r = int(max(abs(max(ys) - py), abs(min(ys) - py), abs(max(xs) - px), abs(min(xs) - px))) + 2
    out = {}
    for ty in range(int(py - r), int(py + r) + 1):
        for tx in range(int(px - r), int(px + r) + 1):
            u, w = tx - px, ty - py
            sx = round(u * cs + w * sn + px)
            sy = round(-u * sn + w * cs + py)
            v = pts.get((sy, sx))
            if v is not None:
                out[(ty, tx)] = v
    return out, int(round(length * (1 - cs)))


# 팔 자리: 앞 · 뒤 · 앞옆 · 뒤옆은 몸통 양옆의 세로 띠(x 범위), 옆은 몸통 위에 겹친 팔(어깨 → 손 선)
ARM_BANDS = {0: [(0, 29), (50, 79)], 1: [(0, 33), (51, 79)], 3: [(0, 30), (48, 79)], 4: [(0, 30), (50, 79)]}
ARM_Y = (31, 59)           # 어깨 ~ 손 끝
SIDE_ARM = ((39, 33), (41, 56), 3.2)  # 옆모습 팔: 어깨, 손, 굵기


def swing_arms(body, d, sw, sgn, pal, walk=False):
    """팔을 어깨를 축으로 통째로 흔든다(팔꿈치에서 꺾지 않음). sw: +면 화면 왼쪽 팔이 앞으로(-면 반대)."""
    y0, y1 = ARM_Y
    L = y1 - y0
    out = body.copy()
    blue = lambda v: v >= 0 and v < len(pal) and pal[v][2] - pal[v][0] > 25
    if d in ARM_BANDS:
        moves = []
        for k, (a, b) in enumerate(ARM_BANDS[d]):
            s = sw if k == 0 else -sw
            pts = {(y, x): body[y, x] for y in range(y0, min(y1 + 1, S)) for x in range(a, b + 1)
                   if body[y, x] >= 0 and not blue(body[y, x])}
            for (y, x) in pts:
                out[y, x] = -1
            moves.append((pts, s, k))
        for pts, s, k in moves:
            if d in (0, 4):  # 앞 · 뒤: 앞으로 가는 팔은 짧아 보이게(손이 올라옴), 옆으로는 안 움직인다
                fwd = s > 0 if d == 0 else s < 0
                A = (4.5 if fwd else 1.0) * abs(s)
                moved = {}
                for (y, x), v in sorted(pts.items()):
                    ny = y - int(round(A * (y - y0) / L))
                    moved[(ny, x)] = v
            elif walk:  # 걷기 반측면: 돌리면 날개처럼 벌어져서, 팔을 비스듬히 밀고(손 쪽일수록 더) 앞 팔은 살짝 짧게
                moved = {}
                for (y, x), v in sorted(pts.items()):
                    t = (y - y0) / L
                    moved[(y - int(round((2.0 if s * sgn > 0 else 0.5) * abs(s) * t)), x + int(round(3 * s * sgn * t)))] = v
            else:  # 앞옆 · 뒤옆: 어깨를 축으로 앞뒤로 돌린다
                top = [x for (y, x) in pts if y <= y0 + 3] or [x for (y, x) in pts]
                pivot = (sum(top) / len(top), y0 + 1)
                moved, _ = rotate_piece(pts, pivot, 5 * s * sgn, L)  # 화면 평면에서 돌리므로 크게 하면 팔이 날개처럼 벌어진다
            for (y, x), v in moved.items():
                if 0 <= y < S and 0 <= x < S:
                    out[y, x] = v
        return out
    if d == 2:  # 옆: 팔 모양을 떼어 어깨를 축으로 돌리고, 빈자리는 후드티 색으로
        (sx, sy), (hx, hy), w = SIDE_ARM
        hood = [v for v in body[38:48].ravel() if v >= 0 and 30 < (pal[v] @ np.array([0.3, 0.6, 0.1])) < 75]
        fill = max(set(hood), key=hood.count) if hood else -1
        line = int(np.argmin(pal[:PAL_N] @ np.array([0.3, 0.6, 0.1])))
        pts = {}
        for y in range(sy, min(hy + 4, S)):
            u = (y - sy) / (hy - sy)
            cx = sx + (hx - sx) * min(1, u)
            for x in range(int(cx - w), int(cx + w) + 1):
                if body[y, x] >= 0 and not blue(body[y, x]):
                    pts[(y, x)] = body[y, x]
        for (y, x) in pts:
            out[y, x] = fill
        moved, _ = rotate_piece(pts, (sx, sy), -9 * sw, hy - sy)  # 보이는 팔은 같은 쪽(앞) 다리와 반대로
        for (y, x), v in moved.items():
            if 0 <= y < S and 0 <= x < S:
                out[y, x] = v
        for (y, x), v in moved.items():  # 몸통과 같은 검정이라 팔 테두리에 선
            if y < sy + 3 or not (0 <= y < S and 0 <= x < S):
                continue
            for ny, nx in ((y, x - 1), (y, x + 1), (y + 1, x)):
                if (ny, nx) not in moved and 0 <= ny < S and 0 <= nx < S and out[ny, nx] >= 0:
                    out[ny, nx] = line
        return out
    return out


def dim_far_arm(body, d, pal, dk):
    """앞옆 · 뒤옆은 화면 오른쪽 팔이 먼 팔: 한 단계 어둡게(청바지는 빼고)."""
    if d not in (1, 3):
        return body
    a, b = ARM_BANDS[d][1]
    y0, y1 = ARM_Y
    out = body.copy()
    for y in range(y0 - 1, min(y1 + 6, S)):
        for x in range(a, b + 1):
            v = body[y, x]
            if v >= 0 and v < len(pal) and not (pal[v][2] - pal[v][0] > 25):
                out[y, x] = dk[v]
    return out


KNEE_T = 0.55    # 무릎 자리(엉덩이~발목 사이 비율)
HEEL = 6        # 옆모습 든 발 뒤꿈치 들기
KNEE_SIDE = 6   # 옆모습에서 든 다리 무릎이 앞으로 나가는 칸
KNEE_DIAG = 2   # 반측면
CROTCH = 0.5  # 가랑이(바지로 이어진 부분)가 엉덩이~발 길이에서 차지하는 비율


def compose(base, d, pose, ph, pal, dk):
    """서 있는 칸(base)에서 자세를 만든다. 몸(머리 · 몸통 · 팔)과 다리를 나눠 옮긴다."""
    if pose == 'idle':
        return dim_far_arm(base.copy(), d, pal, dk)
    br = blue_rows(base, pal)
    hip = br[0] + 3  # 엉덩이(다리가 시작되는 줄 조금 아래)
    body = base.copy(); body[hip:] = -1
    legs = base.copy(); legs[:hip] = -1
    side = d in (1, 2, 3)
    cols = np.nonzero((legs >= 0).any(0))[0]
    # 다리 둘로 나누기: 앞 · 뒤 · 앞옆 · 뒤옆은 사이 틈, 옆은 같은 덩어리를 겹쳐 쓴다
    if d == 2:  # 옆: 두 다리가 겹쳐 나눌 수 없어 같은 덩어리를 앞다리 · 뒷다리(어둡게)로 쓴다. 통째로 돌려서 뭉개지지 않는다
        near, far = legs.copy(), legs.copy()
        # 신발 줄은 앞 신발만 남긴다(신발이 네 개로 겹치지 않게)
        sr = S - 8
        cnt = (legs[sr:] >= 0).sum(0)
        cs = np.nonzero(cnt)[0]
        if len(cs) > 6:
            lo, hi = cs[0] + 3, cs[-1] - 3
            mid = lo + int(np.argmin(cnt[lo:hi])) if hi > lo else (cs[0] + cs[-1]) // 2
            near[sr:, :mid] = -1
        far = near.copy()  # 뒷다리는 앞다리와 같은 모양을 어둡게
    else:
        mid_rows = legs[hip + 4:S - 6]
        cnt = (mid_rows >= 0).sum(0)
        lo, hi = cols[0] + 3, cols[-1] - 3
        gap = lo + int(np.argmin(cnt[lo:hi])) if hi > lo else (cols[0] + cols[-1]) // 2
        near, far = legs.copy(), legs.copy()
        near[:, gap:] = -1; far[:, :gap] = -1  # near = 화면 왼쪽 다리
    bob, lift, shear, lean = 0, (0, 0), (0, 0), 0
    if pose == 'walk':
        bob = [0, -1, 0, -1][ph]
        lift = [(0, 2), (0, 5), (2, 0), (5, 0)][ph]
        shear = [(12, -12), (3, -3), (-12, 12), (-3, 3)][ph] if side else (0, 0)  # 보폭(반걸음 ≈ 0.17H)
        lean = 1 if side else 0
    elif pose == 'run':
        bob = [0, -1, 0, -1][ph]  # 머리 꼭대기가 칸(위 1줄 여유) 밖으로 나가지 않게
        lift = [(0, 4), (2, 9), (4, 0), (9, 2)][ph]
        shear = [(17, -16), (6, -7), (-16, 17), (-7, 6)][ph] if side else (0, 0)
        lean = 2 if side else 0
    if d in (1, 3):  # 반측면: 화면 왼쪽 다리가 뒤로 갈 때 크게, 앞으로 갈 때는 작게(두 다리가 X자로 꼬이지 않게)
        if pose == 'walk':
            shear = [(-7, 7), (-2, 2), (3, -3), (1, -1)][ph]
            lift = [(2, 0), (5, 0), (0, 2), (0, 5)][ph]
        elif pose == 'run':
            shear = [(-10, 10), (-3, 3), (4, -4), (1, -1)][ph]  # 반측면은 보폭이 비스듬히 줄어 보인다
            lift = [(4, 0), (8, 2), (0, 4), (2, 8)][ph]
    sgn = -1 if d == 3 else 1
    swing = 0.0
    if pose == 'walk':
        swing = [1, 0.4, -1, -0.4][ph]  # 왼발이 앞이면 화면 왼쪽 팔은 뒤로 (팔다리 엇갈림)
    elif pose == 'run':
        swing = [1, 0.4, -1, -0.4][ph] * 1.6
    if swing:
        body = swing_arms(body, d, swing, sgn, pal, walk=pose == 'walk')
    body = dim_far_arm(body, d, pal, dk)
    out = np.full((S, S), -1, int)

    def put_leg(src, L, sh, dim):
        # 다리를 엉덩이를 축으로 통째로 돌려 발을 sh만큼 앞뒤로(무릎 · 발목이 꺾이지 않게), 발 들림 L
        pts = {(y, x): src[y, x] for y in range(hip, S) for x in range(S) if src[y, x] >= 0}
        if not pts:
            return
        top = [x for (y, x) in pts if y <= hip + 3] or [x for (y, x) in pts]
        moved, rise = rotate_piece(pts, (sum(top) / len(top), hip), sh * sgn, S - 1 - hip)
        for (y, x), v in moved.items():
            ny = y + rise - L
            if 0 <= ny < S and 0 <= x < S and ny >= hip - 2:
                out[ny, x] = dk[v] if dim else v

    def step_leg(src, L, sh, dim, inward=0, knee=0, heel=0):
        # 걷기 다리: 돌리지 않고 줄마다 정수 칸만큼 비스듬히 민다(엉덩이 0 → 발목 sh). 신발은 모양 그대로 sh만큼.
        # 발을 들 때는 허벅지~정강이 줄을 L줄만큼 촘촘히 줄여 엉덩이는 붙어 있고 발만 올라간다
        pts = {(y, x): src[y, x] for y in range(hip, S) for x in range(S) if src[y, x] >= 0}
        if not pts:
            return
        ground = max(y for y, x in pts)
        shoe = ground - 5
        Lg = max(1, shoe - hip)
        sx = [x for (y, x) in pts if y >= shoe] or [0]
        s0, s1 = min(sx), max(sx)
        for (y, x), v in sorted(pts.items()):
            if y >= shoe:
                # 든 발(뒤로 차는 발)은 뒤꿈치를 heel칸 들어 발끝이 아래로(발이 평평하게 뜬 채 겹쳐 보이지 않게)
                back = (s1 - x) / max(1, s1 - s0) if sgn > 0 else (x - s0) / max(1, s1 - s0)
                ny, dx = y - L - int(round(heel * back)), sh
            else:
                t = (y - hip) / Lg
                # 무릎: 든 다리는 허벅지가 앞으로 나가고(엉덩이 0 → 무릎 knee) 정강이가 발 쪽으로 돌아온다(무릎 knee → 발목 0).
                # 무릎이 늘 몸이 향한 쪽으로 접혀 뒤로 꺾여 보이지 않는다
                kt = KNEE_T
                bump = knee * (t / kt if t < kt else (1 - t) / (1 - kt))
                ny, dx = hip + int(round((y - hip) * (Lg - L) / Lg)), int(round(sh * t + bump))
            dx = dx * sgn + (inward if y >= hip + Lg // 2 else 0)
            if 0 <= ny < S and 0 <= x + dx < S:
                out[ny, x + dx] = dk[v] if dim else v

    if pose == 'walk':
        # 4칸: 0 닿기(왼발 앞) · 1 지나가기(오른발 듦) · 2 닿기(오른발 앞) · 3 지나가기(왼발 듦)
        nl = [0, 0, 0, 4][ph]; fl = [0, 4, 0, 0][ph]
        if d == 2:  # 옆: 닿기는 앞뒤로 벌리고, 지나가기는 든 발이 몸 밑을 지나 앞으로 온다(뒤 -7 → 디딘 발 바로 뒤 -5, 5칸 들고 뒤꿈치를 세워 발끝이 앞 · 아래로 → 앞 +7).
            # 디딘 발은 앞 +7 → 몸 밑 0 → 뒤 -7로 물러난다. 든 발을 지나가기에서 더 뒤로 빼면 신발이 뒤로 튀어나와 발끝이 반대로 보인다
            nsh = [7, 0, -7, -5][ph]; fsh = [-7, -5, 7, 0][ph]
            nl = [0, 0, 0, 5][ph]; fl = [0, 5, 0, 0][ph]
        elif d in (1, 3):  # 반측면: 앞으로 내딛는 다리가 번갈아 향한 쪽(화면 오른쪽)으로 나가고, 뒤에 남은 발은 뒤꿈치를 조금 든다.
            # (예전처럼 두 다리를 늘 바깥으로 벌리면 걸음마다 같은 모양이라 뒤뚱거리고 발끝이 서로 반대로 보였다)
            ns = [2, 0, -2, 0][ph]; fs = [0, 0, 3, 0][ph]  # 화면 칸(+ = 오른쪽). 앞다리가 뒷다리 앞을 살짝 가리는 건 반측면에서 자연스럽다
            nsh, fsh = ns * sgn, fs * sgn
            nl = [0, 0, 1, 4][ph]; fl = [1, 4, 0, 0][ph]
        else:
            nsh = fsh = 0
        if d in (0, 4):  # 앞 · 뒤: 드는 발이 1칸 안쪽으로(몸 밑으로 지나감)
            step_leg(far, fl, 0, False, -1 if fl else 0)
            step_leg(near, nl, 0, False, 1 if nl else 0)
        else:
            kn = KNEE_SIDE if d == 2 else KNEE_DIAG
            hl = HEEL if d == 2 else 0
            step_leg(far, fl, fsh, True, knee=kn if fl else 0, heel=hl if fl else 0)
            step_leg(near, nl, nsh, False, knee=kn if nl else 0, heel=hl if nl else 0)
        if bob < 0:
            for k in range(1, -bob + 1):
                row = out[hip].copy()
                m = (row >= 0) & (out[hip - k] < 0)
                out[hip - k][m] = row[m]
    elif pose == 'crouch':
        # 앉기: 다리를 짧게 접고(무릎이 옆으로) 몸을 내린다
        keep = 8  # 발 쪽 줄은 그대로
        top = list(range(hip, S - keep))
        pick = top[::2]
        drop = len(top) - len(pick)
        rows = pick + list(range(S - keep, S))
        for i2, y in enumerate(rows):
            ny = S - len(rows) + i2
            for src, w in ((far, 1), (near, -1)):
                dx = 0
                if d in (0, 4, 1, 3) and i2 < len(pick):  # 무릎을 바깥으로
                    dx = int(round(w * -2 * (1 - abs(i2 / max(1, len(pick)) - 0.6) / 0.6))) if d in (0, 4) else 0
                for x in range(S):
                    v = src[y, x]
                    if v >= 0 and 0 <= x + dx < S:
                        out[ny, x + dx] = v
            if d == 2:
                break
        if d == 2:  # 옆모습: 무릎을 앞으로
            for i2, y in enumerate(rows):
                ny = S - len(rows) + i2
                dx = int(round(4 * (1 - abs(i2 / max(1, len(pick)) - 0.5) * 2))) if i2 < len(pick) else 0
                for x in range(S):
                    v = legs[y, x]
                    if v >= 0 and 0 <= x + dx < S:
                        out[ny, x + dx] = v
        bob = drop
    else:
        put_leg(far, lift[1], shear[1], d in (1, 2, 3))
        put_leg(near, lift[0], shear[0], False)
        if pose == 'walk':
            # 걷기는 늘 한 발이 바닥에 닿는다: 돌린 다리가 짧아져 두 발이 다 뜨면 다리를 바닥까지 내리고 엉덩이 쪽 줄로 메운다
            # (뛰기는 두 발이 다 뜨는 순간이 있어 그대로)
            ground = max(y for y in range(S) if (legs[y] >= 0).any())
            low = max(y for y in range(S) if (out[y] >= 0).any())
            g = ground - low
            if g > 0:
                out[g:] = out[:-g].copy(); out[:g] = -1
                for x in range(S):  # 다리마다(세로 줄마다) 맨 윗칸을 g줄 위로 늘려 몸과 다리 사이를 메운다
                    ys = np.nonzero(out[:, x] >= 0)[0]
                    if len(ys):
                        t = ys[0]
                        out[max(0, t - g):t, x] = out[t, x]
        # 몸이 뜨면 다리 윗줄을 늘려 틈을 메운다
        if bob < 0:
            for k in range(1, -bob + 1):
                row = out[hip].copy()
                m = (row >= 0) & (out[hip - k] < 0)
                out[hip - k][m] = row[m]
    # 가랑이: 걷기 · 뛰기에서 두 다리가 벌어져도 엉덩이부터 다리 길이의 CROTCH만큼은 바지로 이어 붙인다
    # (틈이 후드 밑단에서 바로 시작하면 다리가 몸에서 떨어져 매달린 것처럼 보이고 뒤 배경이 비친다). 이은 칸은 바지의 한 단계 어두운 색
    if pose in ('walk', 'run') and d != 2:
        ys = np.nonzero((out >= 0).any(1))[0]
        depth = int(round((ys[-1] - hip) * CROTCH)) if len(ys) else 0
        for y in range(max(0, hip + bob - 1), min(S, hip + depth)):
            xs = np.nonzero(out[y] >= 0)[0]
            if len(xs) < 2:
                continue
            vals, cnts = np.unique(out[y][xs], return_counts=True)
            fill = int(dk[int(vals[np.argmax(cnts)])])
            seg = out[y, xs[0]:xs[-1] + 1]
            seg[seg < 0] = fill
    # 몸: 위로/아래로 옮기고, 뛸 때는 앞으로 기울인다(위로 갈수록 더)
    for y in range(hip):
        dx = int(round(lean * sgn * (hip - y) / hip)) if lean else 0
        ny = y + bob
        if not (0 <= ny < S):
            continue
        for x in range(S):
            v = body[y, x]
            if v >= 0 and 0 <= x + dx < S:
                out[ny, x + dx] = v
    return out


# 숨쉬기: 서기 칸마다 sprite-gen breathe(pixel, 둥근 가슴)로 6칸을 만든다. 머리 · 목(위 26줄)과 신발(아래 8줄)은 그대로 두고
# 몸통만 오르내린다. 칸을 옮기기만 해서 새 색이 생기지 않는다. sprite-gen이 없으면 서기 칸을 그대로 6번 넣는다(숨 없음).
# sprite-gen: https://github.com/aldegad/sprite-gen, 경로는 SPRITE_GEN 환경 변수나 ~/.claude/skills/sprite-gen
BREATH_N = 6
BREATH_ARGS = ['--chest-round', '0.03']


def sprite_gen_bin():
    import shutil
    cand = [os.environ.get('SPRITE_GEN', ''),
            os.path.expanduser('~/.claude/skills/sprite-gen/.venv/Scripts/sprite-gen.exe'),
            os.path.expanduser('~/.claude/skills/sprite-gen/.venv/bin/sprite-gen'), shutil.which('sprite-gen') or '']
    return next((c for c in cand if c and os.path.exists(c)), None)


def edge_dark(img):
    """숨쉬기로 가장자리에 밀려 나온 밝은 칸(투명 칸에 닿은 밝은 점)은 외곽선 색으로: 외곽선이 끊기지 않게."""
    im = img.copy(); px = im.load(); K = FACE_COL['K'] + (255,)
    a = np.array(img)[..., 3] > 0
    for y in range(S):
        for x in range(S):
            if a[y, x]:
                r, g, b, _ = px[x, y]
                edge = any(not (0 <= y + dy < S and 0 <= x + dx < S) or not a[y + dy, x + dx] for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                if edge and (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.16:
                    px[x, y] = K
    return im


def close_eyes(img, d):
    """깜빡임: 렌즈 안의 눈을 지우고 아래쪽에 가로 한 줄(감은 눈)을 긋는다. 눈이 보이는 앞 · 반측면만."""
    F = FACE.get(d)
    if not F or not F['eyes']:
        return img
    im = img.copy(); px = im.load()
    E, L, K = (FACE_COL[c] + (255,) for c in 'ELK')
    ty, by = F['ly']
    for (a, b), x in zip(F['lens'], F['eyes']):
        for y in range(ty, by + 1):
            for xx in range(a, b + 1):
                if px[xx, y] == E:  # 눈 칸: 렌즈 안이면 렌즈색, 테 위면 테로
                    px[xx, y] = L if (a < xx < b and ty < y < by) else K
        for xx in range(max(a + 1, x - 1), min(b - 1, x + 1) + 1):
            px[xx, ty + 2] = E  # 렌즈 가운데 줄(테에 붙으면 테가 두꺼워 보임)
    return im


def add_breath(sheet, poses):
    import subprocess, tempfile
    n_expr = sheet.height // (S * poses)
    P = poses + 2 * BREATH_N  # 숨쉬기 6 + 같은 6칸의 눈 감은 칸 6
    out = Image.new('RGBA', (sheet.width, S * P * n_expr), (0, 0, 0, 0))
    sg = sprite_gen_bin()
    if not sg:
        print('경고: sprite-gen이 없어 숨쉬기 칸을 서기 칸으로 채웁니다')
    with tempfile.TemporaryDirectory() as tmp:
        hold = os.path.join(tmp, 'hold.png')
        m = np.zeros((S, S, 4), np.uint8); m[:26] = 255; m[S - 8:] = 255
        Image.fromarray(m).save(hold)
        for e in range(n_expr):
            out.paste(sheet.crop((0, e * poses * S, sheet.width, (e + 1) * poses * S)), (0, e * P * S))
            for d in range(sheet.width // S):
                still = sheet.crop((d * S, e * poses * S, d * S + S, e * poses * S + S))
                frames = [still] * BREATH_N
                if sg:
                    src, dst = os.path.join(tmp, f'in{e}{d}'), os.path.join(tmp, f'out{e}{d}')
                    os.makedirs(src)
                    for k in range(BREATH_N):
                        still.save(os.path.join(src, f'f{k}.png'))
                    subprocess.run([sg, 'breathe', src, dst, '--hold-mask', hold] + BREATH_ARGS, check=True, capture_output=True)
                    frames = [edge_dark(Image.open(os.path.join(dst, f'f{k}.png')).convert('RGBA')) for k in range(BREATH_N)]
                    cols = {c for _, c in still.getcolors(1 << 16)}
                    for f in frames:  # 칸만 옮겼는지(새 색 · 반투명 없음) 확인
                        assert {c for _, c in f.getcolors(1 << 16)} <= cols, '숨쉬기에서 새 색이 생김'
                for k, f in enumerate(frames):
                    out.paste(f, (d * S, (e * P + poses + k) * S))
                    out.paste(close_eyes(f, d), (d * S, (e * P + poses + BREATH_N + k) * S))
    return out


def build():
    frames, pal = base_frames()
    pal, cmap = add_colors(pal)
    global PAL_REF, SKIN
    PAL_REF = pal
    SKIN = int(np.argmin(((pal[:PAL_N] - np.array([244, 196, 156])) ** 2).sum(1)))
    line = cmap['K']
    dk = darker(pal)
    global LUM
    LUM = pal @ np.array([0.3, 0.6, 0.1])
    bases = [place(tidy(f)) for f in frames]
    rows = [(e, pose, ph) for e in EXPRS for (pose, ph) in POSES]
    sheet = Image.new('RGBA', (S * 5, S * len(rows)), (0, 0, 0, 0))
    for r, (e, pose, ph) in enumerate(rows):
        for d in range(5):
            c = compose(paint_face(bases[d], d, e, cmap), d, pose, ph, pal, dk)
            if pose != 'idle':
                c = tidy(c)  # 돌리며 생긴 외딴 점 정리
            c = despeckle(c, pal)
            c = plug_holes(outline(c, line), line)  # 선택 외곽선(dk를 넘기면)은 머리 가장자리가 점선처럼 끊겨 꺼 둔다
            sheet.paste(to_img(c, pal), (d * S, r * S))
    sheet = add_breath(sheet, len(POSES))
    out = os.path.join(ROOT, 'assets', 'sprites')
    sheet.save(os.path.join(ROOT, 'assets', 'ref', 'ttaekku_80.png'))  # 게임 시트는 tools/shade_ttaekku.py가 명암을 입혀 만든다
    # 미리보기: 표정 3(서기) · 걷기 4 · 뛰기 4 · 앉기 · 숨쉬기 6, 2배
    P = len(POSES) + 2 * BREATH_N
    pick = [0, P, 2 * P] + list(range(1, P))
    Z = 2
    pv = Image.new('RGBA', (S * 5 * Z, S * len(pick) * Z), (222, 222, 218, 255))
    for i, r in enumerate(pick):
        row = sheet.crop((0, r * S, S * 5, (r + 1) * S)).resize((S * 5 * Z, S * Z), Image.NEAREST)
        pv.alpha_composite(row, (0, i * S * Z))
    pv.save(os.path.join(out, 'ttaekku_preview.png'))
    print('sheet', sheet.size)
    import make_ttaekku_slide
    make_ttaekku_slide.main()  # 태클 줄을 넣고 명암 · 크기 · 머리띠 자리까지 마친다


if __name__ == '__main__':
    build()
