"""땍꾸 AI 노래를 게임 배경 음악(assets/bgm/*.mp3)으로 만든다: 앞 무음을 자르고, 곡마다 소리 크기를 맞추고, 용량을 줄인다.

실행: python tools/make_bgm.py <ffmpeg 경로> <노래 폴더> [이름 …]   (이름을 적으면 그 곡만)
python tools/make_bgm.py <ffmpeg 경로> --gain   지금 있는 곡의 음량(LUFS)을 재서, 모두 평균 크기로 들리게 하는 배수를 찍는다(data/config.js의 bgm.gain에 붙인다)
어느 화면에서 트는지는 data/config.js의 bgm. 원본 노래는 읽기만 한다.
"""
import json
import os
import re
import subprocess
import sys
import unicodedata
from concurrent.futures import ThreadPoolExecutor

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'bgm')
# 이름: 원본
SONGS = {
    'logon': '로그온/로그온.flac',
    'goblin': '땍꾸블린/땍꾸블린.wav',
    'sketchup': '스케치업/스케치업.flac',
    'ctrlz': '컨트롤 Z/컨트롤 Z.mp3',
    'battle_slime': '배틀슬라임/배틀슬라임.flac',
    'next_episode': '다음화로 가자!/다음화로 가자!.mp3',
    'two_am': '새벽 두 시의 작업실/새벽 두 시의 작업실.mp3',
    'deadline_time': '마감의 시간/마감의 시간1.mp3',
    'managers': '매니저들(feat. 6천왕)/매니저들(feat. 6천왕).flac',
    'isekai': '이세계 전담반/이세계 전담반.flac',
    'hidden13': '히든특성13개들고 시작한다/히든특성13개들고 시작한다.wav',
    'unssitbap': '운씻밥/운씻밥.wav',
    'yanggu': '양구인의 얼(양구인의 삶 - v2))/양구인의 얼(양구인의 삶 - v2)).flac',
    'ttaekkunasi': '땍꾸나시 이야기/땍꾸나시 이야기.flac',
    'deadline_end': '마감의 시간/마감의 끝.mp3',
    'casino': '무한룰렛 땍구 카지노/무한룰렛 땍구 카지노.flac',
    'logoff': '로그오프/로그오프.wav',
    'manja_cafe': '망자카페/망자카페.flac',
    'mak_hae': 'MC땍꾸 막 해 (Official MV) - 128.MP3',  # 지금은 안 쓴다. '땍꾸 커버곡' 폴더에 있다(실행할 때 그 폴더를 준다)
    'noisy': 'AI 노래/시끄러운 녀석들 - 128.MP3',  # 스페셜 스테이지 보스판. 마찬가지로 '땍꾸 커버곡' 폴더
    'prologue': 'AI 노래/프롤로그/프롤로그.mp3',  # 연습의 골라 싸우기. 마찬가지로 '땍꾸 커버곡' 폴더
    'aspirant': 'AI 노래/지망생에게/지망생에게.mp3',  # 연습의 조작 배우기. 마찬가지로 '땍꾸 커버곡' 폴더
    'memory': '마감기억(땍꾸 헌정곡)/마감기억(땍꾸 헌정곡).mp3',
}


def read(path):  # 파일을 직접 읽어 넘긴다: 자모가 나뉜 한글 이름은 ffmpeg가 못 연다
    folder, want = os.path.split(path)
    name = next(n for n in os.listdir(folder) if unicodedata.normalize('NFC', n) == unicodedata.normalize('NFC', want))
    with open(os.path.join(folder, name), 'rb') as f:
        return f.read()


def make(ffmpeg, src, name):
    out = os.path.join(OUT, name + '.mp3')
    subprocess.run([ffmpeg, '-v', 'error', '-y', '-i', '-', '-vn', '-map_metadata', '-1',
                    '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5',
                    '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '6', out], check=True, input=read(os.path.join(src, SONGS[name])))
    return f'{name}: {os.path.getsize(out) / 1e6:.1f}MB'


def loudness(ffmpeg, name):  # 곡 전체의 평균 음량(LUFS). 조용한 구간은 빼고 귀에 들리는 크기로 잰다
    r = subprocess.run([ffmpeg, '-hide_banner', '-nostats', '-i', os.path.join(OUT, name + '.mp3'), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, check=True)
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr.decode('utf8', 'replace'))[-1])


def gains(ffmpeg):
    names = sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.mp3'))
    with ThreadPoolExecutor(4) as ex:
        lufs = dict(zip(names, ex.map(lambda n: loudness(ffmpeg, n), names)))
    mean = sum(lufs.values()) / len(lufs)
    for n, v in lufs.items():
        print(f'{n}: {v} LUFS ({mean - v:+.1f}dB)')
    print(f'평균 {mean:.2f} LUFS')
    print('"gain": ' + json.dumps({n: round(10 ** ((mean - v) / 20), 3) for n, v in lufs.items()}))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if sys.argv[2:] == ['--gain']:
        gains(sys.argv[1])
        sys.exit()
    with ThreadPoolExecutor(4) as ex:
        for line in ex.map(lambda n: make(sys.argv[1], sys.argv[2], n), sys.argv[3:] or SONGS):
            print(line)
