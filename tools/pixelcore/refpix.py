# Shared steps for taking a boss sheet straight from the user's pixel-art turnaround (pixel art blown up about 10x on
# grid paper, front · side · back): find the pixel grid, read one colour per pixel, flood the paper away from the
# border, cut out the front view and snap it to the reference's own few colours. Used by chasein_ref.py, garyang_ref.py.
from collections import deque
import numpy as np
from PIL import Image

N = 48                       # game cell


def detect_grid(im):
    """(pitch, first edge) across and down, from where the figure's colour edges fall."""
    lum = im.sum(2)
    ex = (np.abs(np.diff(im, axis=1)).sum(2) > 120) & ((lum[:, 1:] < 600) | (lum[:, :-1] < 600))
    ey = (np.abs(np.diff(im, axis=0)).sum(2) > 120) & ((lum[1:] < 600) | (lum[:-1] < 600))
    out = []
    for prof in (ex.sum(0), ey.sum(1)):
        best = None
        for p in np.arange(6, 16, 0.005):
            s = (prof * np.exp(2j * np.pi * np.arange(len(prof)) / p)).sum()
            c = abs(s) / prof.sum()
            if best is None or c > best[0]:
                best = (c, p, (np.angle(s) % (2 * np.pi)) / (2 * np.pi) * p + 0.5)
        out.append(best[1:])
    return out


def sample(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(int)
    (px, ox), (py, oy) = detect_grid(im)
    h, w, _ = im.shape
    nx, ny = int((w - ox) // px), int((h - oy) // py)
    g = np.zeros((ny, nx, 3), int)
    for j in range(ny):
        for i in range(nx):
            x0, y0 = ox + i * px, oy + j * py
            blk = im[int(y0 + py * 0.3):int(y0 + py * 0.7) + 1, int(x0 + px * 0.3):int(x0 + px * 0.7) + 1]
            g[j, i] = np.median(blk.reshape(-1, 3), axis=0)
    return g


def figure_mask(g):
    """everything but the paper: the paper (light, a little blue) flood-filled in from the border."""
    ny, nx, _ = g.shape
    paper = (g.sum(2) > 520) & (g[:, :, 2] - g[:, :, 0] >= 4)
    bg = np.zeros((ny, nx), bool)
    q = deque((j, i) for j in range(ny) for i in range(nx) if (j in (0, ny - 1) or i in (0, nx - 1)) and paper[j, i])
    for j, i in q:
        bg[j, i] = True
    while q:
        j, i = q.popleft()
        for a, b in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
            if 0 <= a < ny and 0 <= b < nx and not bg[a, b] and paper[a, b]:
                bg[a, b] = True
                q.append((a, b))
    fig = ~bg
    # bits of the paper's dashed guide lines: small loose specks of a light bluish grey (a lone dark dot stays)
    seen = np.zeros_like(fig)
    for j in range(ny):
        for i in range(nx):
            if not fig[j, i] or seen[j, i]:
                continue
            comp, q = [], deque([(j, i)])
            seen[j, i] = True
            while q:
                a, b = q.popleft(); comp.append((a, b))
                for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1), (a + 1, b + 1), (a - 1, b - 1),
                             (a + 1, b - 1), (a - 1, b + 1)):
                    if 0 <= c < ny and 0 <= d < nx and fig[c, d] and not seen[c, d]:
                        seen[c, d] = True
                        q.append((c, d))
            if len(comp) <= 6 and all(g[a, b].sum() > 380 and g[a, b, 2] - g[a, b, 0] >= 8 for a, b in comp):
                for a, b in comp:
                    fig[a, b] = False
    return fig


def front(path, pal, letters, view=0):
    """the front view (the leftmost figure; view 1 the next one, the side view) as rows of palette letters, '.' empty,
    cropped to the figure."""
    g = sample(path)
    m = figure_mask(g)
    cols = np.nonzero(m.sum(0))[0]
    end = cols[0]
    for _ in range(view):                     # skip whole figures to the one asked for
        while end + 1 < m.shape[1] and m[:, end + 1].any():
            end += 1
        cols = cols[cols > end + 1]
        end = cols[0]
    m = m.copy(); m[:, :cols[0]] = False      # nothing of an earlier figure left in the rows' crop
    while end + 1 < m.shape[1] and m[:, end + 1].any():
        end += 1
    ny, nx = m.shape
    touch = {'left': cols[0] == 0, 'right': end == nx - 1}
    g, m = g[:, cols[0]:end + 1], m[:, cols[0]:end + 1]
    rows = np.nonzero(m.sum(1))[0]
    touch.update(top=rows[0] == 0, bottom=rows[-1] == ny - 1)
    g, m = g[rows[0]:rows[-1] + 1], m[rows[0]:rows[-1] + 1]
    pal = np.array(pal)
    lab = ((g[:, :, None, :] - pal[None, None]) ** 2).sum(3).argmin(2)
    out = [[letters[lab[j, i]] if m[j, i] else '.' for i in range(g.shape[1])] for j in range(g.shape[0])]
    return close_edges(out, touch, letters[0])


def close_edges(g, touch, ink):
    """a figure cut off by the reference's own edge (a cropped screenshot) gets its outline on that side: one more
    row or column, inked under every pixel that reached the edge."""
    bare = lambda ch: ch not in ('.', ink)            # a pixel on the edge that has no outline of its own
    if touch['top'] and any(map(bare, g[0])):
        g.insert(0, [ink if bare(ch) else '.' for ch in g[0]])
    if touch['bottom'] and any(map(bare, g[-1])):
        g.append([ink if bare(ch) else '.' for ch in g[-1]])
    if touch['left'] and any(bare(row[0]) for row in g):
        for row in g:
            row.insert(0, ink if bare(row[0]) else '.')
    if touch['right'] and any(bare(row[-1]) for row in g):
        for row in g:
            row.append(ink if bare(row[-1]) else '.')
    return g


def lay(g, over):
    """overlays (row, column, text) on the front view's own grid; '.' leaves a pixel alone, ' ' clears it. Columns past
    the right edge widen every row."""
    for j, i, t in over:
        for k, ch in enumerate(t):
            if ch == '.':
                continue
            while i + k >= len(g[j]):
                for row in g:
                    row.append('.')
            g[j][i + k] = '.' if ch == ' ' else ch


def cell(g, colours, width, legs, dy_body, dy_right, split, n=N):
    """one n px cell (48 unless the figure is too tall for it): the figure (its first `width` columns) centred, feet on
    the last row; the body moves dy_body, the legs (rows from `legs` down) right of column `split` move dy_right."""
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    th, w = len(g), len(g[0])
    ox, oy = (n - width) // 2, n - th

    def put(j, i, dy):
        y, x = oy + j + dy, ox + i
        if g[j][i] != '.' and 0 <= y < n and 0 <= x < n:
            im.putpixel((x, y), colours[g[j][i]] + (255,))
    for j in range(legs, th):
        for i in range(w):
            dy = dy_right if i >= split else 0
            put(j, i, dy)
            if j == legs:                              # stretch the top leg row up to a raised body
                for k in range(1, dy - dy_body + 1):
                    put(j, i, dy - k)
    for j in range(legs):
        for i in range(w):
            put(j, i, dy_body)
    return im


def save_sheet(cells, out, preview=None):
    n = cells[0].width
    sheet = Image.new('RGBA', (n * len(cells), n), (0, 0, 0, 0))
    for k, im in enumerate(cells):
        sheet.paste(im, (k * n, 0))
    sheet.save(out)
    if preview:
        c = Image.new('RGBA', sheet.size, (200, 215, 225, 255)); c.alpha_composite(sheet)
        c.resize((sheet.width * 8, sheet.height * 8), Image.NEAREST).save(preview)
