#!/usr/bin/env python3
"""Lager ord på nytt med Fish, med Remis eget opptak av ordet som uttalereferanse.

For hvert opptak i tools/voice/opptak/<ord>.mp3 settes referansen sammen av den vanlige
referansestemmen + opptaket av ordet, slik at Fish beholder stemmen og følger uttalen.
Kjør på MMpro, deretter finalize.py:
  ~/.local/share/voice-clone/.venv/bin/python tools/voice/regen_opptak.py \
      --ref ~/.local/share/voice-clone/reference/reference.wav \
      --ref-text ~/.local/share/voice-clone/reference/reference.txt --voice remi
  python3 tools/voice/finalize.py remi
"""
import argparse, difflib, hashlib, json, re, subprocess, tempfile, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
p = argparse.ArgumentParser()
p.add_argument('--ref', required=True)
p.add_argument('--ref-text', required=True)
p.add_argument('--voice', required=True)
p.add_argument('--tries', type=int, default=4)
p.add_argument('--only', nargs='*', help='bare disse ordene')
a = p.parse_args()

import mlx.core as mx
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load_model
from mlx_audio.utils import load_audio
from mlx_audio.stt.utils import load_model as load_stt

mx.set_memory_limit(16 * 2**30)
mx.set_cache_limit(2 * 2**30)
out_dir = ROOT / 'voice' / a.voice
index_path, qc_path = out_dir / 'index.json', ROOT / f'tools/voice/qc-{a.voice}.json'
index = json.loads(index_path.read_text(encoding='utf-8'))
qc = json.loads(qc_path.read_text(encoding='utf-8'))
words = sorted((ROOT / 'tools/voice/opptak').glob('*.mp3'))
if a.only:
    words = [w for w in words if w.stem in a.only]

tts = load_model('mlx-community/fish-audio-s2-pro')
sr = tts.sample_rate
base = np.asarray(load_audio(str(Path(a.ref).expanduser()), sample_rate=sr), dtype=np.float32).squeeze()
base_text = Path(a.ref_text).expanduser().read_text(encoding='utf-8').strip()
stt = load_stt('mlx-community/whisper-large-v3-turbo-asr-fp16')
tmp = Path(tempfile.mkdtemp(prefix='es-opptak-'))

def norm(t):
    return re.sub(r'[^\wæøå ]', '', unicodedata.normalize('NFC', t).lower()).strip()

def trimmed_mp3(samples, rate, dest):
    wav = tmp / 'clip.wav'
    sf.write(wav, samples, rate, subtype='PCM_16')
    af = ('silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02,areverse,'
          'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06,areverse,'
          'afade=t=in:d=0.01,loudnorm=I=-18:TP=-1.5:LRA=11')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(wav), '-af', af, '-ar', '44100', '-ac', '1',
                    '-c:a', 'libmp3lame', '-b:a', '64k', str(dest)], check=True)

for n, w in enumerate(words):
    key = w.stem
    word = np.asarray(load_audio(str(w), sample_rate=sr), dtype=np.float32).squeeze()
    gap = np.zeros(int(0.35 * sr), dtype=np.float32)
    ref = mx.array(np.concatenate([base, gap, word, gap, word]))
    ref_text = f'{base_text} {key}. {key}.'
    best = None
    for t in range(a.tries):
        mx.random.seed(7000 + 100 * t + n)
        r = next(tts.generate(text=key + '.', ref_audio=ref, ref_text=ref_text, temperature=0.7, top_p=0.7,
                              top_k=30, repetition_penalty=1.2, max_tokens=512))
        s, rate = np.asarray(r.audio, dtype=np.float32).squeeze(), int(r.sample_rate)
        sf.write(tmp / 'stt.wav', s, rate, subtype='PCM_16')
        heard = (getattr(stt.generate(str(tmp / 'stt.wav'), language='no'), 'text', '') or '').strip()
        ratio = difflib.SequenceMatcher(None, norm(key), norm(heard)).ratio()
        dur = len(s) / rate
        ok = 0.25 <= dur <= 1.2 + 0.11 * len(key)
        cand = (ok, ratio, s, rate, heard, dur, t)
        if best is None or cand[:2] > best[:2]:
            best = cand
        if ok and ratio >= 0.8:
            break
        mx.clear_cache()
    ok, ratio, s, rate, heard, dur, t = best
    name = hashlib.sha1(('opptak:' + key).encode()).hexdigest()[:12] + '.mp3'
    trimmed_mp3(s, rate, out_dir / name)
    index[key] = name
    qc[key] = {'text': key, 'heard': heard, 'ratio': round(ratio, 2), 'dur': round(dur, 2), 'tries': t + 1,
               'ok': bool(ok and ratio >= 0.6), 'ref': 'opptak'}
    print(f'{n + 1}/{len(words)} {key}: hørt «{heard}» ({ratio:.2f})', flush=True)
    mx.clear_cache()

index_path.write_text(json.dumps(index, ensure_ascii=False, sort_keys=True), encoding='utf-8')
qc_path.write_text(json.dumps(qc, ensure_ascii=False, indent=1), encoding='utf-8')
bad = [w.stem for w in words if not qc[w.stem]['ok']]
print(f'FERDIG: {len(words)} ord, {len(bad)} usikre: {" ".join(bad)}', flush=True)
