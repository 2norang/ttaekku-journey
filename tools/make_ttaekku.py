"""땍꾸 도트 시트를 샘플 그림(assets/ref/ttaekku_ref.webp)에서 그대로 만든다.

1) 샘플 4칸(앞 · 앞오른쪽 · 오른쪽 · 뒤오른쪽)을 잘라 배경을 지운다. 뒤는 뒤오른쪽의 왼쪽 반을 접어 만든다.
2) 색을 섞지 않고 줄인다: 먼저 큰 그림을 PAL_N색으로 묶고, 작은 칸마다 그 안에서 가장 많은 색 하나를 고른다.
   (예전 시트가 흐렸던 까닭은 줄이면서 이웃 색을 평균 냈기 때문)
3) 바깥 테두리에 1px 짙은 외곽선을 둘러 밝은 바닥 위에서도 또렷하게 한다.
4) 부위(머리 · 몸통 · 다리)를 옮겨 걷기 · 뛰기 · 앉기를, 얼굴에 덧그려 웃음 · 화남을 만든다.

시트: 한 칸 80×80(게임은 40 크기로 그리고 화면이 2배라 1:1로 보인다).
가로 5칸 = 방향(앞 · 앞옆 · 옆 · 뒤옆 · 뒤), 왼쪽 3방향은 게임이 좌우 반전한다.
세로 30줄 = 표정 3(보통 · 웃음 · 화남) × 자세 10(서기 1 · 걷기 4 · 뛰기 4 · 앉기 1), 줄 = 표정 × 10 + 자세.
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
    k = (S - 3) / hmax  # 키를 모두 같게, 외곽선 자리 남김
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
    return out


def outline(idx, line):
    """투명 칸 중 그림에 닿는 곳에 외곽선."""
    h, w = idx.shape
    out = idx.copy()
    for y in range(h):
        for x in range(w):
            if idx[y, x] >= 0:
                continue
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and idx[ny, nx] >= 0 and idx[ny, nx] != line:
                    out[y, x] = line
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


# 얼굴 덧그림 (x0, y0, 줄들). '.'은 그대로, 나머지는 색 이름
FACES = {
 0: (30, 12, {
  'normal': [
   "....................",
   "...WWWW......WWWW...",
   ".KKKKKKKK..KKKKKKKK.",
   "KKLLLLLLKKKKLLLLLLKK",
   ".KLLLELLK..KLLELLLK.",
   ".KLLLLLLK..KLLLLLLK.",
   "..KKKKKK....KKKKKK..",
   "..........D.........",
   "......BBBBBBBB......",
   "......MTTTTTTM......",
   ".......MMMMMM.......",
   "......B.BBBB.B......"],
  'smile': [
   "...WWWW......WWWW...",
   "..W....W....W....W..",
   ".KKKKKKKK..KKKKKKKK.",
   "KKLLLLLLKKKKLLLLLLKK",
   ".KLLLELLK..KLLELLLK.",
   ".KLLELELK..KLELELLK.",
   "..KKKKKK....KKKKKK..",
   "..RR......D.....RR..",
   "....M.BBBBBBBB.M....",
   ".....MTTTTTTTTM.....",
   "......MMMMMMMM......",
   ".......BBBBBB......."],
  'angry': [
   "..KK............KK..",
   "....KKKK....KKKK....",
   ".KKKKKKKK..KKKKKKKK.",
   "KKLLLLLLKKKKLLLLLLKK",
   ".KLLEELLK..KLLEELLK.",
   ".KLLLLLLK..KLLLLLLK.",
   "..KKKKKK....KKKKKK..",
   "..........D.........",
   "......KKKKKKKK......",
   "......KTTTTTTK......",
   "......KMMMMMMK......",
   "......KMMMMMMK......",
   ".......KKKKKK......."]}),
 1: (31, 12, {
  'normal': [
   "....................",
   "...WWWW...WWWW......",
   "..KKKKKKK.KKKKKK....",
   "KKKLLLLLKKKLLLLK....",
   "..KLLELLK.KLELLK....",
   "..KLLLLLK.KLLLLK....",
   "...KKKKK...KKKK.....",
   ".............DD.....",
   ".........BBBBBBB....",
   "..........MTTTTM....",
   "...........MMMM.....",
   "..........B.BB.B...."],
  'smile': [
   "...WWWW...WWWW......",
   "..W....W.W....W.....",
   "..KKKKKKK.KKKKKK....",
   "KKKLLLLLKKKLLLLK....",
   "..KLLELLK.KLELLK....",
   "..KLELELK.KELELK....",
   "...KKKKK...KKKK.....",
   "......RR.....DD..RR.",
   "........M.BBBBB.M...",
   ".........MTTTTTTM...",
   "..........MMMMMM....",
   "...........BBBB....."],
  'angry': [
   "..KK..........KK....",
   "....KKKK..KKKK......",
   "..KKKKKKK.KKKKKK....",
   "KKKLLLLLKKKLLLLK....",
   "..KLEELLK.KLEELK....",
   "..KLLLLLK.KLLLLK....",
   "...KKKKK...KKKK.....",
   ".............DD.....",
   "..........KKKKKKK...",
   "..........KTTTTTK...",
   "..........KMMMMMK...",
   "..........KMMMMMK...",
   "...........KKKKK...."]}),
 2: (36, 12, {
  'normal': [
   ".................",
   "...........WWWW..",
   ".KKKKKKKKKKKKKKK.",
   "..........KLLLLK.",
   "..........KLLELK.",
   "...........KKKK..",
   ".................",
   ".................",
   "...........BBBB..",
   "............MTM..",
   "............BB..."],
  'smile': [
   "...........WWWW..",
   "..........W......",
   ".KKKKKKKKKKKKKKK.",
   "..........KLLLLK.",
   "..........KLELEK.",
   "...........KKKK..",
   "............RR...",
   "..............M..",
   "...........BBM...",
   "...........MTTT..",
   "............MMM.."],
  'angry': [
   "..........KK.....",
   "............KKKK.",
   ".KKKKKKKKKKKKKKK.",
   "..........KLLLLK.",
   "..........KLEELK.",
   "...........KKKK..",
   ".................",
   ".................",
   "...........KKKKK.",
   "...........KTTTK.",
   "...........KMMMK.",
   "............KKK.."]}),
}

FACE_COL = {'K': (18, 16, 20), 'L': (255, 224, 192), 'E': (24, 18, 18), 'W': (56, 46, 44), 'D': (214, 148, 108),
            'B': (214, 150, 118), 'M': (150, 38, 44), 'T': (255, 252, 246), 'R': (246, 142, 126)}
EXPRS = ['normal', 'smile', 'angry']
POSES = [('idle', 0)] + [('walk', i) for i in range(4)] + [('run', i) for i in range(4)] + [('crouch', 0)]


def add_colors(pal):
    """얼굴 덧그림 색을 팔레트 뒤에 붙이고, 이름 → 번호 표를 돌려준다."""
    names = list(FACE_COL)
    pal = np.vstack([pal, np.array([FACE_COL[n] for n in names])])
    return pal, {n: PAL_N + i for i, n in enumerate(names)}


def paint_face(cell, d, expr, cmap):
    if d not in FACES:
        return cell
    x0, y0, table = FACES[d]
    out = cell.copy()
    # 원래 입(빨강 · 갈색)을 피부로 지우고 새로 그린다
    w = max(len(r) for r in table[expr])
    for y in range(y0 + 7, y0 + 13):
        for x in range(x0, min(S, x0 + w + 3)):
            v = out[y, x]
            if v >= 0 and v < PAL_N and PAL_REF[v][0] > 110 and PAL_REF[v][1] < 105 and PAL_REF[v][0] - PAL_REF[v][2] > 40:
                out[y, x] = SKIN
    for j, row in enumerate(table[expr]):
        for i, ch in enumerate(row):
            if ch != '.' and out[y0 + j, x0 + i] >= 0:
                out[y0 + j, x0 + i] = cmap[ch]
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


def compose(base, d, pose, ph, pal, dk):
    """서 있는 칸(base)에서 자세를 만든다. 몸(머리 · 몸통 · 팔)과 다리를 나눠 옮긴다."""
    if pose == 'idle':
        return base.copy()
    br = blue_rows(base, pal)
    hip = br[0] + 3  # 엉덩이(다리가 시작되는 줄 조금 아래)
    body = base.copy(); body[hip:] = -1
    legs = base.copy(); legs[:hip] = -1
    side = d in (1, 2, 3)
    cols = np.nonzero((legs >= 0).any(0))[0]
    # 다리 둘로 나누기: 앞 · 뒤 · 앞옆 · 뒤옆은 사이 틈, 옆은 같은 덩어리를 겹쳐 쓴다
    if d == 2:
        near, far = legs.copy(), legs.copy()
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
        lift = [(0, 1), (0, 3), (1, 0), (3, 0)][ph]
        shear = [(5, -5), (1, -1), (-5, 5), (-1, 1)][ph] if side else (0, 0)
    elif pose == 'run':
        bob = [0, -3, 0, -3][ph]
        lift = [(0, 3), (2, 6), (3, 0), (6, 2)][ph]
        shear = [(9, -8), (3, -4), (-8, 9), (-4, 3)][ph] if side else (0, 0)
        lean = 2 if side else 0
    sgn = -1 if d == 3 else 1
    out = np.full((S, S), -1, int)

    def put_leg(src, L, sh, dim):
        h_len = S - hip
        for y in range(hip, S):
            t = (y - hip) / h_len  # 엉덩이 0 → 발 1
            dx = int(round(sh * sgn * t))
            ny = y - L if y > hip + 4 else y - int(L * (y - hip) / 5)
            for x in range(S):
                v = src[y, x]
                if v < 0 or not (0 <= x + dx < S) or not (0 <= ny < S):
                    continue
                out[ny, x + dx] = dk[v] if dim else v

    if pose == 'crouch':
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
        if d == 2:
            put_leg(far, lift[1], shear[1], True)
            put_leg(near, lift[0], shear[0], False)
        else:
            put_leg(far, lift[1], shear[1], d in (1, 3))
            put_leg(near, lift[0], shear[0], False)
        # 몸이 뜨면 다리 윗줄을 늘려 틈을 메운다
        if bob < 0:
            for k in range(1, -bob + 1):
                row = out[hip].copy()
                m = (row >= 0) & (out[hip - k] < 0)
                out[hip - k][m] = row[m]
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


def build():
    frames, pal = base_frames()
    pal, cmap = add_colors(pal)
    global PAL_REF, SKIN
    PAL_REF = pal
    SKIN = int(np.argmin(((pal[:PAL_N] - np.array([244, 196, 156])) ** 2).sum(1)))
    line = cmap['K']
    dk = darker(pal)
    bases = [place(tidy(f)) for f in frames]
    rows = [(e, pose, ph) for e in EXPRS for (pose, ph) in POSES]
    sheet = Image.new('RGBA', (S * 5, S * len(rows)), (0, 0, 0, 0))
    for r, (e, pose, ph) in enumerate(rows):
        for d in range(5):
            c = compose(paint_face(bases[d], d, e, cmap), d, pose, ph, pal, dk)
            c = outline(c, line)
            sheet.paste(to_img(c, pal), (d * S, r * S))
    out = os.path.join(ROOT, 'assets', 'sprites')
    sheet.save(os.path.join(out, 'ttaekku.png'))
    # 미리보기: 표정 3(서기) · 걷기 4 · 뛰기 4 · 앉기, 2배
    pick = [0, 10, 20] + list(range(1, 10))
    Z = 2
    pv = Image.new('RGBA', (S * 5 * Z, S * len(pick) * Z), (222, 222, 218, 255))
    for i, r in enumerate(pick):
        row = sheet.crop((0, r * S, S * 5, (r + 1) * S)).resize((S * 5 * Z, S * Z), Image.NEAREST)
        pv.alpha_composite(row, (0, i * S * Z))
    pv.save(os.path.join(out, 'ttaekku_preview.png'))
    print('sheet', sheet.size)


if __name__ == '__main__':
    build()
