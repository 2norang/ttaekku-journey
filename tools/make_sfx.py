"""효과음 녹음을 게임용으로 다듬어 assets/sfx/*.mp3 로 만들고, data/sfx.js 하나로 묶는다. ffmpeg가 필요하다.

python tools/make_sfx.py            assets/sfx/*.mp3 를 data/sfx.js 로 묶기만 한다(mp3를 바꾼 뒤)
python tools/make_sfx.py <원본폴더>  RECIPES대로 원본에서 다시 다듬는다(원본폴더/<자료 이름>/... )

data/sfx.js에 글자로 담는 까닭: 바탕화면 바로가기(file://)에서는 fetch로 소리 파일을 못 읽는다.
출처는 모두 OpenGameArt의 CC0 자료다(README의 '효과음 출처').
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
SW = 'swishes-sound-pack/x/swishes/'
SL = 'sfx-5-menu-screen-slides/x/5 Menu Screen Slide SFX '
EL = 'electricity-sound-effects-0/'
HIT = '75-cc0-breaking-falling-hit-sfx/x/bfh1_'
THIN = 'highpass=f=90,'  # 작은 스피커에서 안 들리는 아주 낮은 울림을 뺀다
AIR = 'atempo=0.5,highpass=f=350,highpass=f=350,treble=g=8:f=1500'  # 휘두르기: 두 배로 늘리고 바람 소리를 살린다
SKID = 'areverse,atempo=0.6,highpass=f=300'  # 점점 커지다 뚝 끊기는 소리를 뒤집어 쓸리다 멎게

# 이름: [(원본, 거르기, 늦게 시작 초, 크기), ...]  여러 개면 겹친다
RECIPES = {
    'squish_1': [(WET + 'slime_04.ogg', THIN + 'anull', 0, 1)],
    'squish_2': [(WET + 'slime_08.ogg', THIN + 'anull', 0, 1)],
    'squish_3': [(WET + 'slime_10.ogg', THIN + 'anull', 0, 1)],
    'squish_4': [(WET + 'slime_15.ogg', THIN + 'anull', 0, 1)],
    'peel_1': [(SQ + 'squish_01_0.mp3', 'anull', 0, 1)],
    'peel_2': [(SQ + 'squish_05.mp3', 'anull', 0, 1)],
    'peel_3': [(WET + 'slime_06.ogg', 'anull', 0, 1)],
    'ink_1': [(WET + 'splash_06.ogg', 'anull', 0, 1)],
    'ink_2': [(WET + 'splash_14.ogg', 'anull', 0, 1)],
    'ink_3': [(WET + 'splash_15.ogg', 'anull', 0, 1)],
    'wade_1': [(WET + 'splash_09.ogg', 'anull', 0, 1)],
    'wade_2': [(WET + 'splash_10.ogg', 'anull', 0, 1)],
    'wade_3': [(WET + 'slime_16.ogg', 'anull', 0, 1)],
    'paint_1': [(SQ + 'squishsplat_impact.mp3', 'anull', 0, 1), (WET + 'splash_13.ogg', 'anull', 0.02, 0.8)],
    'paint_2': [(SQ + 'squish_06.mp3', 'anull', 0, 1), (WET + 'splash_08.ogg', 'anull', 0.02, 0.7)],
    'swing_1': [(SW + 'swish-3.wav', AIR, 0, 1)],
    'swing_2': [(SW + 'swish-8.wav', AIR, 0, 1)],
    'swing_3': [(SW + 'swish-9.wav', AIR, 0, 1)],
    'slide_1': [(SL + '03.wav', SKID, 0, 1)],
    'slide_2': [(SL + '03.wav', SKID + ',asetrate=39000,aresample=44100', 0, 1)],
    'zap_1': [(EL + 'spark.wav', 'anull', 0, 1), (EL + 'continuousspark.wav', 'anull', 0.05, 0.8)],
    'flame_1': [('catching-fire/flame_0.ogg', 'highpass=f=150,treble=g=10:f=1200', 0, 1)],
    'meow_1': [('meow/Meow.ogg', 'anull', 0, 1)],
    'stamp_1': [(HIT + 'wood_hit_03.ogg', 'anull', 0, 1), (HIT + 'hit_02.ogg', 'highpass=f=50', 0, 0.9)],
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


def make(src):
    import numpy as np
    os.makedirs(OUT, exist_ok=True)
    for name, parts in RECIPES.items():
        L = [(read(os.path.join(src, f), flt), int(at * SR), k) for f, flt, at, k in parts]
        a = np.zeros(max(len(x) + at for x, at, _ in L), 'f8')
        for x, at, k in L:
            a[at:at + len(x)] += x * k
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
        make(sys.argv[1])
    pack()
