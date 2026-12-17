"""땍꾸 목소리 녹음(wav)을 게임용으로 다듬는다: 앞뒤 무음을 자르고 최대 크기를 맞춘다.

python tools/make_voice.py <원본.wav> <assets/voice/이름.wav>
- 24kHz 16bit 모노 wav(땍꾸TTS 녹음 그대로)를 받는다
- 최대 크기의 3%보다 작은 앞뒤를 자르고, 앞 20ms · 뒤 60ms 여유를 남긴다
- 최대 크기를 29162(다른 목소리와 같음)로 맞춘다
"""
import array
import sys
import wave

PEAK = 29162


def main(src, dst):
    w = wave.open(src)
    ch, rate, width = w.getnchannels(), w.getframerate(), w.getsampwidth()
    assert ch == 1 and width == 2, '모노 16bit wav만 받는다'
    a = array.array('h', w.readframes(w.getnframes()))
    peak = max(abs(x) for x in a) or 1
    th = peak * 0.03
    i0 = next(i for i, x in enumerate(a) if abs(x) > th)
    i1 = len(a) - next(i for i, x in enumerate(reversed(a)) if abs(x) > th)
    i0 = max(0, i0 - int(rate * 0.02))
    i1 = min(len(a), i1 + int(rate * 0.06))
    k = PEAK / peak
    out = array.array('h', (max(-32768, min(32767, int(round(x * k)))) for x in a[i0:i1]))
    o = wave.open(dst, 'wb')
    o.setnchannels(1); o.setsampwidth(2); o.setframerate(rate)
    o.writeframes(out.tobytes())
    o.close()
    print(f'{dst}: {len(out) / rate:.2f}초 (원본 {len(a) / rate:.2f}초)')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
