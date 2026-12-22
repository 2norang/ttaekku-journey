# 마감 준비의 스테이지 카드(1:1): 표지 한 장(assets/ref/stage_cards/cover.jpg)을 작업 단계처럼 가공한다
#   1 콘티: 얼굴 동그라미 + 정중선 · 눈높이 십자 · 2 스케치: 파란 선 · 3 펜선: 깨끗한 검은 선 · 4 밑색: 그림자 없는 단색 + 선
#   5 채색: 원본 색 · 6 후보정: 대비 · 빛 · 비네트 · 7 식자: 제목까지 들어간 표지 전체
# 금색 제목 글자는 식자(마지막 단계)에 들어가는 것이라, 제목이 없는 위쪽(두 눈 · 앞머리)만 정사각형으로 잘라 쓴다
# → assets/stage/<n>_card.webp (256×256)
import cv2, numpy as np
SRC, OUT, S, WORK = 'assets/ref/stage_cards/cover.jpg', 'assets/stage', 256, 1024
src = cv2.imread(SRC); h, w = src.shape[:2]; side = int(h * 0.53); x0 = int(w * 0.42)
img = cv2.resize(src[0:side, x0:x0 + side], (WORK, WORK), interpolation=cv2.INTER_AREA)
# 제목: 금색(노랑 · 진한 채도 · 밝음)과 그 둘레의 빛 → 넉넉히 넓혀 지운다
gold = np.zeros(img.shape[:2], np.uint8)  # 잘라 낸 곳에는 제목이 없다
clean = img
# 선: 원본의 진한 테두리 + 색이 바뀌는 곳(밝기 · 색 경계)
gray = cv2.cvtColor(clean, cv2.COLOR_BGR2GRAY)
flat = cv2.bilateralFilter(clean, 9, 50, 9)
for _ in range(2): flat = cv2.bilateralFilter(flat, 9, 50, 9)
edges = cv2.Canny(cv2.cvtColor(flat, cv2.COLOR_BGR2GRAY), 22, 70)
edges[gold > 0] = 0
line = cv2.dilate(edges, np.ones((2, 2), np.uint8))  # 0/255, 255가 선
def save(n, im): cv2.imwrite(f'{OUT}/{n}_card.webp', cv2.resize(im, (S, S), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 90])
paper = np.full_like(img, (236, 243, 246))  # 살짝 누런 종이
# 1 콘티: 종이에 연필로 얼굴 동그라미 · 턱 · 정중선과 눈높이 십자(두 눈을 잇는 기울기), 몇 번 덧그린 러프
conti = paper.copy()
rng = np.random.default_rng(3)
P = lambda x, y: (int(x * WORK), int(y * WORK))
e1, e2 = np.array([0.15, 0.85]), np.array([0.57, 0.47])  # 잘라 낸 그림에서 두 눈 자리
u = (e2 - e1) / np.linalg.norm(e2 - e1); nrm = np.array([-u[1], u[0]])  # 눈높이 방향 · 정중선 방향
c = np.array([0.42, 0.38])  # 칸 가운데에 얼굴 하나(기울기만 그림을 따른다)
R = 0.27
for k in range(3):  # 동그라미(머리)
    j1 = rng.normal(0, 0.008, 3)
    cv2.ellipse(conti, P(*(c + j1[:2])), (int(WORK * (R + j1[2])), int(WORK * (R * 0.95 + j1[2]))), np.degrees(np.arctan2(u[1], u[0])), 0, 360, (95, 95, 100), 3, cv2.LINE_AA)
for k in range(2):  # 눈높이 · 정중선 십자, 턱으로 내려가는 선
    j1 = rng.normal(0, 0.006, 4)
    cv2.line(conti, P(*(c - u * R * 1.25 + j1[:2])), P(*(c + u * R * 1.25 + j1[2:])), (120, 120, 125), 2, cv2.LINE_AA)
    cv2.line(conti, P(*(c - nrm * R * 1.15 + j1[:2])), P(*(c + nrm * R * 1.75 + j1[2:])), (120, 120, 125), 2, cv2.LINE_AA)
    chin = c + nrm * R * 1.6
    cv2.line(conti, P(*(c - u * R * 0.95 + nrm * R * 0.35 + j1[:2])), P(*chin), (95, 95, 100), 3, cv2.LINE_AA)
    cv2.line(conti, P(*(c + u * R * 0.95 + nrm * R * 0.35 + j1[2:])), P(*chin), (95, 95, 100), 3, cv2.LINE_AA)
for e in (c - u * R * 0.45 + nrm * 0.06, c + u * R * 0.45 + nrm * 0.06): cv2.ellipse(conti, P(*e), (int(WORK * 0.05), int(WORK * 0.025)), np.degrees(np.arctan2(u[1], u[0])), 0, 360, (95, 95, 100), 3, cv2.LINE_AA)  # 눈 자리
save(1, cv2.GaussianBlur(conti, (3, 3), 0))
# 2 스케치: 파란 선을 두세 번 겹쳐 흔들린 느낌
sk = paper.astype(float)
for dx, dy, a in [(0, 0, 0.6), (3, -2, 0.28), (-2, 3, 0.22)]:
    m = np.roll(np.roll(cv2.GaussianBlur(line, (3, 3), 0), dy, 0), dx, 1) / 255.0 * a
    for ch, v in enumerate((235, 150, 70)): sk[..., ch] = sk[..., ch] * (1 - m) + v * m
save(2, sk.astype(np.uint8))
# 3 펜선: 흰 바탕에 깨끗한 검은 선
pen = np.full_like(img, 255); pen[line > 0] = (25, 22, 20)
save(3, pen)
# 4 밑색: 색을 몇 가지로 줄여 그림자 없이 평평하게(밝은 쪽으로 올림) + 펜선
Z = flat.reshape(-1, 3).astype(np.float32)
_, lab, cen = cv2.kmeans(Z, 10, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0), 3, cv2.KMEANS_PP_CENTERS)
base = cen[lab.flatten()].reshape(flat.shape)
base = cv2.medianBlur(base.astype(np.uint8), 7)
b_hsv = cv2.cvtColor(base, cv2.COLOR_BGR2HSV).astype(float); b_hsv[..., 2] = np.minimum(255, b_hsv[..., 2] * 1.12 + 12)
base = cv2.cvtColor(b_hsv.astype(np.uint8), cv2.COLOR_HSV2BGR); base[line > 0] = (25, 22, 20)
save(4, base)
# 5 채색: 원본 그대로
save(5, clean)
# 6 후보정: 대비 · 채도를 올리고 밝은 곳에 빛 번짐, 가장자리는 살짝 어둡게
hsv6 = cv2.cvtColor(clean, cv2.COLOR_BGR2HSV).astype(float); hsv6[..., 1] = np.minimum(255, hsv6[..., 1] * 1.25)
post = cv2.cvtColor(hsv6.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(float)
post = np.clip((post - 128) * 1.12 + 128, 0, 255)
glow = cv2.GaussianBlur(np.where(post > 235, post, 0).astype(np.float32), (0, 0), 14)
post = np.clip(post + glow * 0.2, 0, 255)
yy, xx = np.mgrid[0:WORK, 0:WORK] / WORK - 0.5; vig = 1 - 0.55 * np.clip(np.hypot(xx, yy) - 0.25, 0, 1)
save(6, (post * vig[..., None]).astype(np.uint8))
# 7 식자: 제목 글자까지 들어간 표지 전체
save(7, cv2.resize(src, (WORK, WORK), interpolation=cv2.INTER_AREA))
print('ok')
