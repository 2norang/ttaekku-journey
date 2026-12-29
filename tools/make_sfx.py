"""효과음 녹음을 게임용으로 다듬어 assets/sfx/*.mp3 로 만들고, data/sfx.js 하나로 묶는다. ffmpeg가 필요하다.

python tools/make_sfx.py            assets/sfx/*.mp3 를 data/sfx.js 로 묶기만 한다(mp3를 바꾼 뒤)
python tools/make_sfx.py - 이름 …    적은 소리만 다시 만든다(원본이 필요 없는, 계산해 만드는 소리)
python tools/make_sfx.py <원본폴더>  RECIPES대로 원본에서 다시 다듬는다(원본폴더/<자료 이름>/... )

data/sfx.js에 글자로 담는 까닭: 바탕화면 바로가기(file://)에서는 fetch로 소리 파일을 못 읽는다.
우쉬(swing) · 슬라이딩(slide) · 고무(rubber) · 동전(jingle) · 보스 목소리(low · girl) · 보스 공격(spanner부터 dash까지)만 여기서 계산해 만들고, 나머지 출처는 모두 OpenGameArt의 CC0 자료다(README의 '효과음 출처').
"""
import base64
import glob
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'sfx')
WET = '40-cc0-water-splash-slime-sfx/x/'
SQ = 'squish-sounds-effects/'
EL = 'electricity-sound-effects-0/'
HIT = '75-cc0-breaking-falling-hit-sfx/x/bfh1_'
THIN = 'highpass=f=90,'  # 작은 스피커에서 안 들리는 아주 낮은 울림을 뺀다

# 함수면 그 함수가 만든 소리를 쓴다.  이름: [(원본, 거르기, 늦게 시작 초, 크기), ...]  여러 개면 겹친다
RECIPES = {
    'squish_1': lambda src: short(src, WET + 'slime_04.ogg', 0.12, 1.25),
    'squish_2': lambda src: short(src, WET + 'slime_16.ogg', 0.12, 1.35),
    'squish_3': lambda src: short(src, WET + 'slime_15.ogg', 0.13, 1.3),
    'peel_1': lambda src: short(src, SQ + 'squish_01_0.mp3', 0.09, 1.4),
    'peel_2': lambda src: short(src, SQ + 'squish_05.mp3', 0.09, 1.4),
    'splat_1': [(SQ + 'squishsplat_impact.mp3', 'anull', 0, 1)],
    'splat_2': [(SQ + 'squish_02.mp3', 'anull', 0, 1)],
    'splat_3': [(SQ + 'squish_03.mp3', 'anull', 0, 1)],
    'melt_1': [(WET + 'slime_10.ogg', 'asetrate=26000,aresample=44100,lowpass=f=2600,bass=g=5:f=180', 0, 1), (SQ + 'squish_06.mp3', 'asetrate=24000,aresample=44100,lowpass=f=2600,bass=g=5:f=180', 0.03, 0.8)],  # 슬라임이 죽을 때: 0.6배쯤 낮춘 철퍼덕
    'melt_2': [(WET + 'slime_15.ogg', 'asetrate=25000,aresample=44100,lowpass=f=2600,bass=g=5:f=180', 0, 1), (SQ + 'squish_04.mp3', 'asetrate=23000,aresample=44100,lowpass=f=2600,bass=g=5:f=180', 0.04, 0.8)],
    'rubber_1': lambda src: rubber(200, 21),
    'rubber_2': lambda src: rubber(225, 22),
    'rubber_3': lambda src: rubber(180, 23),
    'door_1': [(HIT + 'metal_hit_01.ogg', 'anull', 0, 0.55), (HIT + 'metal_hit_06.ogg', 'anull', 0.07, 0.6), (HIT + 'wood_hit_03.ogg', 'anull', 0.085, 1)],  # 걸쇠가 철컥 풀리고 문이 턱
    'door_2': [(HIT + 'metal_hit_06.ogg', 'anull', 0, 0.5), (HIT + 'metal_hit_01.ogg', 'anull', 0.06, 0.6), (HIT + 'wood_hit_02.ogg', 'anull', 0.075, 1)],
    'jingle_1': lambda src: coins(31),
    'jingle_2': lambda src: coins(32),
    'ink_1': [(WET + 'splash_06.ogg', 'anull', 0, 1)],
    'ink_2': [(WET + 'splash_14.ogg', 'anull', 0, 1)],
    'ink_3': [(WET + 'splash_15.ogg', 'anull', 0, 1)],
    'wade_1': [(WET + 'splash_09.ogg', 'anull', 0, 1)],
    'wade_2': [(WET + 'splash_10.ogg', 'anull', 0, 1)],
    'wade_3': [(WET + 'slime_16.ogg', 'anull', 0, 1)],
    'paint_1': [(SQ + 'squishsplat_impact.mp3', 'anull', 0, 1), (WET + 'splash_13.ogg', 'anull', 0.02, 0.8)],
    'paint_2': [(SQ + 'squish_06.mp3', 'anull', 0, 1), (WET + 'splash_08.ogg', 'anull', 0.02, 0.7)],
    'swing_1': lambda src: wind(0.30, 0.42, 1, 1),
    'swing_2': lambda src: wind(0.36, 0.48, 0.85, 2),
    'swing_3': lambda src: wind(0.27, 0.38, 1.2, 3),
    'slide_1': lambda src: skid(0.42, 1, 11),
    'slide_2': lambda src: skid(0.46, 0.88, 12),
    'zap_1': lambda src: charge(src),
    'flame_1': [('catching-fire/flame_0.ogg', 'highpass=f=150,treble=g=10:f=1200', 0, 1)],
    'meow_1': [('meow/Meow.ogg', 'anull', 0, 1)],
    'snipe_1': [('gunshot-sound-effect/gunshot.mp3', 'asetrate=27300,aresample=44100,highpass=f=50,bass=g=7:f=160,lowpass=f=3200,afade=t=out:st=0.12:d=0.5:curve=qsin,atrim=end=0.62', 0, 1)],  # 0.62배로 낮추고, 뒤에 깔린 잡음은 줄이며 없앤다
    'stamp_1': [(HIT + 'wood_hit_03.ogg', 'anull', 0, 1), (HIT + 'hit_02.ogg', 'highpass=f=50', 0, 0.9)],
    # 보스 공격
    'spanner_1': lambda src: spanner(1, 1), 'spanner_2': lambda src: spanner(1.12, 2), 'spanner_3': lambda src: spanner(0.9, 3),  # 스패너: 빙글빙글 휙휙 + 쨍
    'gearshot_1': lambda src: gearshot(1, 4), 'gearshot_2': lambda src: gearshot(0.9, 5),  # 톱니 탄: 드르륵 풀려나감
    'tooth_1': lambda src: metal(0.1, 900, 0.022, 6), 'tooth_2': lambda src: metal(0.1, 1010, 0.02, 7), 'tooth_3': lambda src: metal(0.1, 820, 0.024, 8),  # 톱니바퀴가 구르며 이가 바닥에 걸리는 소리 한 번
    'gearrush_1': lambda src: gearrush(9),  # 톱니바퀴 돌진: 쇠가 갈리며 튀어 나감
    'logthrow_1': lambda src: logthrow(10),  # 통나무를 던짐
    'logroll_1': lambda src: logroll(1, 11), 'logroll_2': lambda src: logroll(0.92, 12), 'logroll_3': lambda src: logroll(1.08, 13),  # 나무통이 데구루루
    'letter_1': lambda src: letters(1, 14), 'letter_2': lambda src: letters(1.12, 15),  # 비디피아의 글자 탄
    'maple_1': lambda src: rustle(1, 16), 'maple_2': lambda src: rustle(0.88, 17),  # 차세인의 단풍잎
    'twig_1': lambda src: twigs(1, 18), 'twig_2': lambda src: twigs(1.15, 19),  # 목버드의 나뭇가지
    'gold_1': lambda src: gold(1, 20), 'gold_2': lambda src: gold(1.122, 21),  # 이노랑의 노란 탄
    'dash_1': lambda src: dash(1, 22), 'dash_2': lambda src: dash(0.9, 23),  # 보스 돌진: 땅을 박차고 무겁게 바람을 가른다
    'robot_1': lambda src: robot((('i', 1.0), ('eo', 1.5), ('a', 0.84), ('i', 1.26)), 24), 'robot_2': lambda src: robot((('a', 1.26), ('i', 1.0), ('eo', 0.84), ('a', 1.5)), 25),  # 너굴이 나체를 부를 때: 로봇이 말하는 기계음
    'croc_1': lambda src: croc(1, 26), 'croc_2': lambda src: croc(0.92, 27),  # 오가(악어)가 불려 나올 때: 입을 쩍 벌렸다가 텁 다문다
    'blast_1': lambda src: blast(1, 28), 'blast_2': lambda src: blast(0.9, 29),  # 나체가 터짐: 펑
    'doorbell_1': lambda src: doorbell(1, 30), 'doorbell_2': lambda src: doorbell(1.06, 31),  # 너굴의 하트 문: 문에 달린 종이 딸랑딸랑
    # 보스가 맞을 때의 목소리 7가지(윽 · 악 · 으악 · 억 · 아야 · 끄응 · 헉): low 낮은 목소리, girl 여자 목소리. 보스마다 높낮이는 data/bosses.js의 hurt
    **{f'{who}_{n + 1}': (lambda src, who=who, n=n: grunt(n, who)) for who in ('low', 'girl') for n in range(7)},
}
SR = 44100


def read(path, flt):
    import numpy as np
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', f'aformat=sample_fmts=fltp:sample_rates={SR}:channel_layouts=mono,{flt}',
                        '-f', 'f32le', '-'], capture_output=True, check=True)
    a = np.frombuffer(r.stdout, 'f4').copy()
    on = np.where(abs(a) > abs(a).max() * 0.02)[0]
    a = a[on[0]:on[-1] + 1]
    return a / abs(a).max()


def loud(a):  # 가장 센 50ms의 평균 크기: 귀에 들리는 크기에 가깝다
    import numpy as np
    n = min(len(a), int(SR * 0.05))
    c = np.cumsum(np.concatenate([[0], a.astype('f8') ** 2]))
    return float(np.sqrt((c[n:] - c[:-n]).max() / n))


def wind(dur, peak, k, seed):  # 바람 가르는 소리: 음이 없는 잡음을 높이별로 나눠, 높을수록 지나가는 순간에만 짧게 불게 한다
    import numpy as np
    rng, n = np.random.default_rng(seed), int(SR * dur)
    u, fr, out = np.arange(n) / n, np.fft.rfftfreq(n * 2, 1 / SR), np.zeros(n)
    for i, f in enumerate(np.geomspace(260, 9000, 11) * k):
        band = np.exp(-0.5 * (np.log2(np.maximum(fr, 1) / f) / 0.45) ** 2)  # 이웃과 넓게 겹쳐 한 음으로 들리지 않게
        x = np.fft.irfft(np.fft.rfft(rng.standard_normal(n * 2)) * band)[:n]
        x /= np.sqrt((x ** 2).mean())
        w = 0.23 - 0.012 * i
        out += x * np.exp(-0.5 * ((u - peak) / np.where(u < peak, w, w * 1.25)) ** 2) * (f / 700) ** (-0.55 if f > 700 else 0.6)
    return out * np.sin(np.pi * u) ** 0.5


def skid(dur, k, seed):  # 부드러운 마찰음: 스르륵 올라와 바닥을 쓸고 지나가며 잦아든다. 높은 쪽이 먼저 사라진다
    import numpy as np
    rng, n = np.random.default_rng(seed), int(SR * dur)
    u, fr, out = np.arange(n) / n, np.fft.rfftfreq(n * 2, 1 / SR), np.zeros(n)
    for i, f in enumerate(np.geomspace(500, 7000, 9) * k):
        band = np.exp(-0.5 * (np.log2(np.maximum(fr, 1) / f) / 0.45) ** 2)
        x = np.fft.irfft(np.fft.rfft(rng.standard_normal(n * 2)) * band)[:n]
        out += x / np.sqrt((x ** 2).mean()) * np.exp(-u * (1.2 + 0.35 * i)) * np.exp(-0.5 * (np.log2(f / 2000) / 1.1) ** 2)
    at = np.arange(0, n + 700, 700)  # 바닥 결: 아주 살짝만 고르지 않게
    grain = np.interp(np.arange(n), at, rng.uniform(0.75, 1, len(at)))
    return out * grain * np.sin(np.pi / 2 * np.minimum(u / 0.24, 1)) ** 2 * np.cos(np.pi / 2 * np.clip((u - 0.35) / 0.65, 0, 1)) ** 1.5


def short(src, name, dur, k):  # 슬라임이 뛰는 작은 소리: k배 높이고 앞부분만 짧게 쓴다
    import numpy as np
    a = read(os.path.join(src, name), f'asetrate={int(SR * k)},aresample={SR}')
    on = np.where(abs(a) > 0.2)[0][0]  # 소리가 붙는 자리부터
    a = a[max(0, on - 150):][:int(SR * dur)]
    return a * np.linspace(1, 0, len(a)) ** 1.3


def rubber(f, seed):  # 고무가 부딪히는 소리: 말랑하고 둔한 통 + 작게 한 번 더 튄다
    import numpy as np
    rng, out = np.random.default_rng(seed), np.zeros(int(SR * 0.2))
    for at, k, v in ((0, 1, 1), (0.075, 1.25, 0.32)):
        t = np.arange(len(out) - int(at * SR)) / SR
        ph = 2 * np.pi * np.cumsum(f * k * (1 + 0.9 * np.exp(-t / 0.014))) / SR
        skin = np.convolve(rng.standard_normal(len(t)), np.hanning(28) / 14, 'same')
        out[int(at * SR):] += v * ((np.sin(ph) + 0.3 * np.sin(ph * 2.02) + 0.12 * np.sin(ph * 3.9)) * np.exp(-t / 0.032) + skin * 0.8 * np.exp(-t / 0.007))
    return out


def coins(seed):  # 짤랑: 동전 몇 닢이 서로 부딪히며 울리다 잦아든다
    import numpy as np
    rng, out = np.random.default_rng(seed), np.zeros(int(SR * 1.0))
    for at, v in ((0, 1), (0.055, 0.6), (0.13, 0.95), (0.2, 0.45), (0.27, 0.6), (0.38, 0.3)):
        i, f0 = int((at + rng.uniform(0, 0.012)) * SR), rng.uniform(2900, 3900)
        t = np.arange(len(out) - i) / SR
        for m, w, d in ((1, 1, 0.2), (1.52, 0.7, 0.15), (2.09, 0.55, 0.11), (2.71, 0.4, 0.08), (3.6, 0.25, 0.04)):  # 쇠는 배음이 딱 떨어지지 않는다
            out[i:] += v * w * np.sin(2 * np.pi * f0 * m * rng.uniform(0.985, 1.015) * t + rng.uniform(0, 6)) * np.exp(-t / d)
    return out


def layers(dur, *parts):  # (늦게 시작 초, 크기, 소리)를 겹친다
    import numpy as np
    out = np.zeros(int(SR * dur))
    for at, v, a in parts:
        i = int(at * SR)
        a = a[:len(out) - i]
        out[i:i + len(a)] += v * a
    return out


def puff(dur, lo, hi, decay, seed):  # lo~hi 높이의 잡음이 확 났다가 잦아든다. 크기는 1쯤
    import numpy as np
    n = int(SR * dur)
    f = np.fft.rfft(np.random.default_rng(seed).standard_normal(n))
    fr = np.fft.rfftfreq(n, 1 / SR)
    x = np.fft.irfft(f * np.exp(-0.5 * (np.log2(np.maximum(fr, 1) / (lo * hi) ** 0.5) / (np.log2(hi / lo) / 2)) ** 2), n)
    return x / abs(x).max() * np.exp(-np.arange(n) / SR / decay)


def ring(dur, f, modes, seed):  # 두드린 물체의 울림. modes: (높이 배수, 크기, 잦아드는 초)
    import numpy as np
    rng, t = np.random.default_rng(seed), np.arange(int(SR * dur)) / SR
    return sum(v * np.sin(2 * np.pi * f * m * rng.uniform(0.99, 1.01) * t) * np.exp(-t / d) for m, v, d in modes)


def metal(dur, f, d, seed):  # 쇠붙이: 배음이 딱 떨어지지 않는다
    return ring(dur, f, ((1, 0.7, d), (2.32, 1, d * 0.8), (3.85, 0.6, d * 0.6), (5.7, 0.35, d * 0.4)), seed) + puff(dur, 2500, 7000, 0.004, seed) * 1.2


def wood(dur, f, seed):  # 속 빈 나무통: 둔하고 빨리 잦아든다
    return ring(dur, f, ((1, 1, 0.05), (2.1, 0.7, 0.03), (3.4, 0.4, 0.018), (5.2, 0.2, 0.01)), seed) + puff(dur, 700, 2500, 0.006, seed) * 0.6


def spanner(k, seed):
    import numpy as np
    w = wind(0.4, 0.4, 1.1 * k, seed)
    t = np.arange(len(w)) / SR
    w *= 0.3 + 0.7 * np.abs(np.sin(2 * np.pi * (7 * t + 6 * t * t)))  # 도는 동안 휙휙 끊긴다
    return layers(0.42, (0, 1.1 / abs(w).max(), w), (0, 0.42, metal(0.4, 1250 * k, 0.09, seed)))


def gearshot(k, seed):
    parts = [(0.034 * i, 0.5 + 0.12 * i, metal(0.09, (760 + 90 * i) * k, 0.016, seed + i)) for i in range(5)]
    return layers(0.42, *parts, (0.17, 0.8, metal(0.25, 620 * k, 0.07, seed)), (0.15, 0.7, puff(0.26, 500, 2600, 0.07, seed)))


def gearrush(seed):
    import numpy as np
    n = int(SR * 0.6)
    u = np.arange(n) / n
    saw = puff(0.6, 900, 4200, 9, seed) * (0.45 + 0.55 * np.abs(np.sin(2 * np.pi * np.cumsum(14 + 34 * u) / SR))) * np.sin(np.pi * u ** 0.6)  # 이가 갈리는 소리가 점점 빨라진다
    w = wind(0.6, 0.45, 0.6, seed)
    return layers(0.6, (0, 0.8, saw), (0, 1 / abs(w).max(), w), (0, 0.6, metal(0.3, 420, 0.08, seed)))


def logthrow(seed):
    w = wind(0.45, 0.35, 0.5, seed)
    return layers(0.48, (0, 1.2 / abs(w).max(), w), (0, 0.6, wood(0.2, 150, seed)), (0.3, 0.9, wood(0.17, 130, seed + 1)))


def logroll(k, seed):  # 바닥에 한 번 튀고(통) 이어서 구른다(우르르 + 잔 두드림). 게임이 튈 때마다 이어 틀어 계속 구르는 소리가 된다
    import numpy as np
    n = int(SR * 0.44)
    u, rng = np.arange(n) / n, np.random.default_rng(seed)
    low = puff(0.44, 110, 520, 9, seed) * (0.55 + 0.45 * np.sin(2 * np.pi * 11 * u * 0.44)) * np.sin(np.pi * np.minimum(u * 1.6 + 0.2, 1)) ** 0.7
    knocks = [(0.09 + 0.075 * i + rng.uniform(0, 0.015), rng.uniform(0.25, 0.45), wood(0.12, 190 * k * rng.uniform(0.9, 1.2), seed + i)) for i in range(4)]
    return layers(0.44, (0, 0.9, wood(0.2, 150 * k, seed)), (0, 0.8, low), *knocks)


def letters(k, seed):  # 글자가 타다닥 찍혀 나간다
    return layers(0.34, *[(0.045 * i, 1 - 0.1 * i, puff(0.05, 1800 * k, 5200 * k, 0.007, seed + i) + ring(0.05, (900 + 210 * i) * k, ((1, 0.45, 0.014),), seed)) for i in range(4)],
                  (0.12, 0.45, puff(0.2, 1200 * k, 3800 * k, 0.05, seed)))


def rustle(k, seed):  # 잎이 스치며 흩어진다: 바스락
    import numpy as np
    n, rng = int(SR * 0.4), np.random.default_rng(seed)
    at = np.arange(0, n + 420, 420)
    grain = np.interp(np.arange(n), at, rng.uniform(0, 1, len(at)) ** 2.2)
    u = np.arange(n) / n
    w = wind(0.4, 0.35, 0.9 * k, seed)
    return layers(0.4, (0, 1.3, puff(0.4, 2200 * k, 7000 * k, 9, seed) * grain * np.sin(np.pi * u ** 0.55)), (0, 0.5 / abs(w).max(), w))


def twigs(k, seed):  # 마른 가지가 딱 부러지며 날아간다
    w = wind(0.3, 0.4, 1.2 * k, seed)
    return layers(0.32, *[(at, v, puff(0.06, 1200 * k, 4200 * k, 0.006, seed + i) + wood(0.06, 520 * k * (1 + 0.2 * i), seed + i) * 0.6) for i, (at, v) in enumerate(((0, 1), (0.035, 0.55), (0.06, 0.75)))], (0, 0.7 / abs(w).max(), w))


def gold(k, seed):  # 반짝이는 쇳소리 + 바람
    w = wind(0.32, 0.3, 1.1, seed)
    return layers(0.4, (0, 0.6, ring(0.38, 1568 * k, ((1, 0.8, 0.08), (2.01, 0.6, 0.06), (3.02, 0.3, 0.04)), seed)), (0.04, 0.5, ring(0.34, 2093 * k, ((1, 0.8, 0.09), (2.01, 0.4, 0.05)), seed)), (0, 0.8 / abs(w).max(), w))


def dash(k, seed):
    w = wind(0.48, 0.32, 0.6 * k, seed)
    return layers(0.5, (0, 0.8, ring(0.14, 95 * k, ((1, 1, 0.035), (1.9, 0.5, 0.02)), seed)), (0, 0.7, puff(0.14, 250, 1300, 0.03, seed)), (0.02, 1.4 / abs(w).max(), w))


VOWEL = {'a': (780, 1250, 2550, 3500), 'eu': (360, 1400, 2400, 3450), 'eo': (620, 1020, 2550, 3500), 'i': (320, 2150, 2850, 3600), 'ng': (290, 1050, 2250, 3300)}
# (길이, [(때 0~1, 모음)], [(때, 높이 배수)], 앞의 숨소리 초, 끝을 뚝 끊는지)
GRUNTS = [(0.17, [(0, 'eu')], [(0, 1.25), (1, 0.9)], 0, True), (0.22, [(0, 'a')], [(0, 1.35), (0.25, 1.6), (1, 1.15)], 0, True),
          (0.36, [(0, 'eu'), (0.3, 'eu'), (0.48, 'a')], [(0, 1.0), (0.5, 1.65), (1, 1.2)], 0, True), (0.19, [(0, 'eo')], [(0, 1.3), (1, 0.85)], 0, True),
          (0.44, [(0, 'a'), (0.32, 'a'), (0.5, 'i'), (0.68, 'a')], [(0, 1.45), (0.45, 1.2), (0.65, 1.4), (1, 0.95)], 0, False),
          (0.42, [(0, 'eu'), (0.35, 'eu'), (0.6, 'ng')], [(0, 1.05), (0.5, 1.12), (1, 0.8)], 0, False), (0.24, [(0, 'eo')], [(0, 1.2), (1, 1.0)], 0.08, True)]


def grunt(n, who):  # 성대 떨림 + 숨소리를 입안 울림(모음)에 통과시켜 사람이 맞는 짧은 소리를 만든다
    import numpy as np
    dur, vow, pitch, h, cut = GRUNTS[n]
    f0, size, seed = (125, 0.96, 40) if who == 'low' else (265, 1.17, 60)
    rng, N = np.random.default_rng(seed + n), int(SR * dur)
    u = np.arange(N) / N
    f = f0 * np.interp(u, *zip(*pitch))
    wob = np.interp(np.arange(N), np.arange(0, N + 260, 260), rng.normal(0, 0.012, len(np.arange(0, N + 260, 260))))  # 사람 목소리의 잔떨림
    ph = np.cumsum(f * (1 + wob)) / SR
    x, op = ph % 1, 0.55
    g = np.where(x < op * 0.7, np.sin(np.pi / 2 * np.minimum(x / (op * 0.7), 1)) ** 2, np.where(x < op, np.cos(np.pi / 2 * np.clip((x - op * 0.7) / (op * 0.3), 0, 1)), 0))
    shim = 1 + 0.12 * np.sin(np.pi * np.floor(ph)) + rng.normal(0, 0.07, int(ph[-1]) + 2)[ph.astype(int)]
    voice = np.diff(g, prepend=0) * shim * SR / f0 / 12
    noise = rng.standard_normal(N)
    on = np.clip((u * dur - h) / 0.012, 0, 1)
    src = voice * on + noise * (0.05 + 0.12 * g) * on + noise * 0.4 * np.clip(u * dur / 0.02, 0, 1) * (1 - on)
    Fs = [np.interp(u, [t for t, _ in vow], [VOWEL[v][k] for _, v in vow]) * size for k in range(4)]
    y = src
    for F, bw in zip(Fs, (95, 110, 170, 250)):  # 울림 네 개를 차례로 지난다
        R = np.exp(-np.pi * bw / SR)
        b, c = 2 * R * np.cos(2 * np.pi * F / SR), -R * R
        z, z1, z2, a0 = np.zeros(N), 0.0, 0.0, 1 - b - c
        for i in range(N):
            z[i] = a0[i] * y[i] + b[i] * z1 + c * z2
            z1, z2 = z[i], z1
        y = z
    y = np.diff(y, prepend=0) * 6 + y  # 입 밖으로 퍼지며 높은 쪽이 산다
    env = np.interp(u, [0, 0.06, 0.3, 0.85, 1], [0.3, 1, 0.95, 0.75, 0.6] if cut else [0.4, 1, 0.85, 0.35, 0])
    return np.concatenate([y * env * np.clip((1 - u) * dur / 0.008, 0, 1), np.zeros(int(SR * 0.03))])


def robot(words, seed):  # 높이가 딱딱 끊기는 톱니파를 입안 울림(모음)에 통과시키고, 떨림을 곱하고 거칠게 깎아 기계 목소리로
    import numpy as np
    n, gap, out = int(SR * 0.15), int(SR * 0.025), []
    for v, k in words:
        t = np.arange(n) / SR
        f0 = 150 * k
        y = np.zeros(n)
        for h in range(1, int(6000 / f0)):  # 배음마다 모음의 울림만큼 키운다
            y += np.sin(2 * np.pi * f0 * h * t) / h ** 0.5 * sum(g / (1 + ((f0 * h - F) / 110) ** 2) for F, g in zip(VOWEL[v], (1, 0.8, 0.5, 0.3)))
        y = y / abs(y).max() * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 55 * t)))
        y = np.round(np.repeat(y[::5], 5)[:n] * 12) / 12  # 낡은 스피커처럼 계단지게
        out += [y * np.clip(np.minimum(t, t[::-1]) / 0.006, 0, 1), np.zeros(gap)]
    return np.concatenate(out)


def croc(k, seed):  # 끼기긱 벌어지다가 텁: 턱이 닫히며 이빨이 부딪히고, 한 번 더 작게
    import numpy as np
    n, rng = int(SR * 0.36), np.random.default_rng(seed)
    creak, at = np.zeros(n), 0.0
    while at < 0.33:  # 점점 촘촘해지는 마디 소리
        u, i = at / 0.36, int(at * SR)
        c = ring(0.03, (260 + 420 * u) * k, ((1, 1, 0.008), (2.3, 0.6, 0.005), (4.1, 0.3, 0.003)), seed)[:n - i]
        creak[i:i + len(c)] += c * (0.35 + 0.65 * u) * rng.uniform(0.7, 1)
        at += (0.034 - 0.02 * u) * rng.uniform(0.85, 1.15)
    snap = lambda s: ring(0.16, 115 * k, ((1, 1, 0.035), (2.2, 0.6, 0.02)), s) + wood(0.16, 480 * k, s) * 0.8 + puff(0.16, 1500, 5500, 0.007, s)
    return layers(0.75, (0, 0.75, creak), (0.42, 1, snap(seed)), (0.58, 0.45, snap(seed + 1)))


def blast(k, seed):  # 폭발: 찢어지는 첫 소리 + 뚝 떨어지는 저음 + 우르릉 잦아드는 잡음 + 떨어지는 파편
    import numpy as np
    n, rng = int(SR * 1.0), np.random.default_rng(seed)
    t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * np.cumsum((45 + 130 * np.exp(-t / 0.05)) * k) / SR) * np.exp(-t / 0.2)
    bits = [(rng.uniform(0.2, 0.7), rng.uniform(0.06, 0.16), puff(0.05, 1200, 4500, 0.008, seed + i)) for i in range(9)]
    return np.tanh(1.8 * layers(1.0, (0, 1, boom), (0, 1.1, puff(0.2, 900, 6000, 0.03, seed)), (0, 1, puff(1.0, 120 * k, 1500 * k, 0.2, seed + 40)), *bits))


def doorbell(k, seed):  # 문이 열리며 매달린 작은 종이 흔들린다
    import numpy as np
    rng = np.random.default_rng(seed)
    hits = [(at + rng.uniform(0, 0.01), v, ring(0.6, (2350 if i % 2 else 2090) * k, ((1, 1, 0.16), (2.0, 0.35, 0.1), (2.76, 0.5, 0.08), (5.4, 0.2, 0.03)), seed + i)) for i, (at, v) in enumerate(((0, 1), (0.11, 0.7), (0.24, 0.85), (0.37, 0.5), (0.52, 0.35)))]
    return layers(1.0, *hits)


def charge(src):  # 기 모으기: 테슬라 발생기 녹음을 되풀이하며 점점 빠르고 높고 크게, 끝에서 불꽃이 한 번 튄다
    import numpy as np
    rng, n = np.random.default_rng(7), int(SR * 0.6)
    a, spark, u = read(os.path.join(src, EL + 'continuousspark.wav'), 'anull'), read(os.path.join(src, EL + 'spark.wav'), 'anull'), np.arange(n) / n
    pos = np.cumsum(0.55 * (2.1 / 0.55) ** u)  # 읽는 빠르기 0.55배 → 2.1배
    x = np.interp(pos % (len(a) - 1), np.arange(len(a)), a)
    rough = np.interp(np.arange(n), np.arange(0, n + 500, 500), rng.uniform(0.35, 1, len(np.arange(0, n + 500, 500))))  # 지지직 고르지 않게
    ph = 2 * np.pi * np.cumsum(70 * (420 / 70) ** u) / SR
    hum = sum(np.sin(ph * h) / h for h in (1, 2, 3, 5)) * 0.1  # 밑에서 올라오는 웅
    x = (x * rough + hum * (0.7 + 0.3 * rough)) * (0.12 + 0.88 * u ** 1.6)
    out = np.concatenate([x, np.zeros(len(spark))])
    out[n - 400:n] *= np.linspace(1, 0, 400)
    out[n - 400:n - 400 + len(spark)] += spark * 0.9
    return out


def make(src, only=()):
    import numpy as np
    os.makedirs(OUT, exist_ok=True)
    for name, parts in RECIPES.items():
        if only and name not in only:
            continue
        if callable(parts):
            save(name, parts(src))
            continue
        L = [(read(os.path.join(src, f), flt), int(at * SR), k) for f, flt, at, k in parts]
        a = np.zeros(max(len(x) + at for x, at, _ in L), 'f8')
        for x, at, k in L:
            a[at:at + len(x)] += x * k
        save(name, a)


def save(name, a):
    import numpy as np
    n, m = int(SR * 0.002), int(SR * 0.03)  # 틱 소리가 안 나게 양끝을 살짝 눕힌다
    a[:n] *= np.linspace(0, 1, n)
    a[-m:] *= np.linspace(1, 0, m)
    a *= 0.25 / loud(a)  # 소리마다 들리는 크기를 같게
    a = np.where(abs(a) > 0.7, np.sign(a) * (0.7 + 0.25 * np.tanh((abs(a) - 0.7) / 0.25)), a)  # 튀는 꼭대기만 눌러 준다
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1',
                    '-b:a', '80k', os.path.join(OUT, name + '.mp3')], input=a.astype('f4').tobytes(), check=True)
    print(f'{name}: {len(a) / SR:.2f}초 최대 {abs(a).max():.2f}')


def pack():
    d = {os.path.basename(f)[:-4]: base64.b64encode(open(f, 'rb').read()).decode() for f in sorted(glob.glob(os.path.join(OUT, '*.mp3')))}
    with open(os.path.join(ROOT, 'data', 'sfx.js'), 'w', encoding='utf8', newline='\n') as o:
        o.write('// tools/make_sfx.py가 만든다(손으로 고치지 않는다). 소리 이름 → mp3\nvar GAME_DATA = GAME_DATA || {};\nGAME_DATA.sfx = ' + json.dumps(d, indent=0) + ';\n')
    print(f'data/sfx.js: 소리 {len(d)}개, {os.path.getsize(os.path.join(ROOT, "data", "sfx.js")) // 1024}KB')


if __name__ == '__main__':
    if len(sys.argv) > 1:
        make(sys.argv[1], sys.argv[2:])
    pack()
