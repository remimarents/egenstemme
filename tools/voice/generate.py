#!/usr/bin/env python3
"""Lager lydfiler for ordforrådet med Fish Audio S2 Pro (lokalt, mlx-audio) og en referansestemme.

Kjør på MMpro med voice-clone-venvet:
  ~/.local/share/voice-clone/.venv/bin/python tools/voice/generate.py \
      --ref ~/.local/share/voice-clone/reference/reference.wav \
      --ref-text ~/.local/share/voice-clone/reference/reference.txt \
      --voice remi

Leser tools/voice/texts.json (fra collect.py). Skriver voice/<stemme>/<hash>.mp3, voice/<stemme>/index.json
og tools/voice/qc-<stemme>.json. Hopper over filer som finnes (kan gjenopptas).
Kvalitetskontroll: Whisper-transkripsjon og lengde. Opptil 3 forsøk per tekst; beste forsøk beholdes.
"""
import argparse, difflib, fcntl, os, hashlib, json, math, re, subprocess, sys, tempfile, time, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
p = argparse.ArgumentParser()
p.add_argument('--ref', required=True)
p.add_argument('--ref-text', required=True)
p.add_argument('--voice', required=True)
p.add_argument('--limit', type=int, default=0)
p.add_argument('--tries', type=int, default=3)
p.add_argument('--shard', default='', help='k/n: denne prosessen tar hver n-te manglende tekst. Kjør delene sekvensielt eller på separate maskiner; slå sammen med finalize.py.')
p.add_argument('--allow-parallel', action='store_true', help=argparse.SUPPRESS)
p.add_argument('--mem-limit-gb', type=float, default=16, help='MLX-minnebudsjett i GiB, større enn 0 og høyst 16 (ikke en hard prosessgrense).')
a = p.parse_args()

if a.allow_parallel:
    p.error('Parallelle stemmemodeller på samme maskin er deaktivert etter minneutløst kernel panic. Bruk separate maskiner eller kjør delene sekvensielt.')
if not math.isfinite(a.mem_limit_gb) or not 0 < a.mem_limit_gb <= 16:
    p.error('--mem-limit-gb må være større enn 0 og høyst 16.')

# One inode across users, checkouts and TMPDIR values. Never unlink this file:
# the kernel releases the lock on exit, including after a failed generation.
_lock = os.fdopen(os.open('/tmp/egenstemme-generate.lock',
                         os.O_CREAT | os.O_RDONLY | os.O_NOFOLLOW, 0o644), 'r')
try:
    fcntl.flock(_lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    sys.exit('En annen generate.py kjører allerede på denne maskinen. Vent til den er ferdig, eller bruk en annen maskin.')

import mlx.core as mx
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load_model
from mlx_audio.utils import load_audio

mx.set_memory_limit(int(a.mem_limit_gb * 2**30))
mx.set_cache_limit(2 * 2**30)

out_dir = ROOT / 'voice' / a.voice
out_dir.mkdir(parents=True, exist_ok=True)
texts = json.loads((ROOT / 'tools/voice/texts.json').read_text(encoding='utf-8'))
if a.limit:
    texts = texts[:a.limit]
index_path, qc_path = out_dir / 'index.json', ROOT / f'tools/voice/qc-{a.voice}.json'
index = json.loads(index_path.read_text()) if index_path.exists() else {}
qc = json.loads(qc_path.read_text()) if qc_path.exists() else {}
if a.shard:
    # Hver prosess skriver egne delfiler (index.part-k.json, qc-<stemme>.part-k.json); finalize.py slår dem sammen.
    k, n = map(int, a.shard.split('/'))
    for part in out_dir.glob('index.part-*.json'):
        index.update(json.loads(part.read_text()))
    texts = [t for t in texts if not (t['key'] in index and (out_dir / index[t['key']]).exists())][k::n]
    index_path, qc_path = out_dir / f'index.part-{k}.json', ROOT / f'tools/voice/qc-{a.voice}.part-{k}.json'
    index = json.loads(index_path.read_text()) if index_path.exists() else {}
    qc = json.loads(qc_path.read_text()) if qc_path.exists() else {}

def norm(t):
    t = unicodedata.normalize('NFC', t).lower()
    return re.sub(r'[^\wæøå ]', '', t).strip()

def fname(key):
    return hashlib.sha1(key.encode('utf-8')).hexdigest()[:12] + '.mp3'

tts = load_model('mlx-community/fish-audio-s2-pro')
ref = load_audio(str(Path(a.ref).expanduser()), sample_rate=tts.sample_rate)
ref_text = Path(a.ref_text).expanduser().read_text(encoding='utf-8').strip()
from mlx_audio.stt.utils import load_model as load_stt
stt = load_stt('mlx-community/whisper-large-v3-turbo-asr-fp16')
tmp = Path(tempfile.mkdtemp(prefix='es-voice-'))

def synth(text, seed):
    mx.random.seed(seed)
    say = text if re.search(r'[.!?]$', text) else text + '.'
    r = next(tts.generate(text=say, ref_audio=ref, ref_text=ref_text, temperature=0.7, top_p=0.7,
                          top_k=30, repetition_penalty=1.2, max_tokens=1024))
    return np.asarray(r.audio, dtype=np.float32).squeeze(), int(r.sample_rate)

def trimmed_mp3(samples, rate, dest):
    wav = tmp / 'clip.wav'
    sf.write(wav, samples, rate, subtype='PCM_16')
    af = ('silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02,areverse,'
          'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06,areverse,'
          'afade=t=in:d=0.01,loudnorm=I=-18:TP=-1.5:LRA=11')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(wav), '-af', af, '-ar', '44100', '-ac', '1',
                    '-c:a', 'libmp3lame', '-b:a', '64k', str(dest)], check=True)

def score(text, samples, rate):
    dur = len(samples) / rate
    wav = tmp / 'stt.wav'
    sf.write(wav, samples, rate, subtype='PCM_16')
    heard = (getattr(stt.generate(str(wav), language='no'), 'text', '') or '').strip()
    ratio = difflib.SequenceMatcher(None, norm(text), norm(heard)).ratio()
    max_dur = 1.2 + 0.11 * len(text)
    plausible = 0.25 <= dur <= max_dur
    return ratio, dur, heard, plausible

start = time.time()
done = 0
for i, item in enumerate(texts):
    key, text = item['key'], item['text']
    name = fname(key)
    if key in index and (out_dir / index[key]).exists():
        continue
    best = None
    for attempt in range(a.tries):
        samples, rate = synth(text, seed=1000 * attempt + i)
        ratio, dur, heard, plausible = score(text, samples, rate)
        cand = (plausible, ratio, -abs(dur - 0.5 - 0.07 * len(text)), samples, rate, heard, dur, attempt)
        if best is None or cand[:3] > best[:3]:
            best = cand
        if plausible and ratio >= 0.75:
            break
    plausible, ratio, _, samples, rate, heard, dur, attempt = best
    trimmed_mp3(samples, rate, out_dir / name)
    index[key] = name
    qc[key] = {'text': text, 'heard': heard, 'ratio': round(ratio, 2), 'dur': round(dur, 2), 'tries': attempt + 1, 'ok': bool(plausible and ratio >= 0.6)}
    done += 1
    mx.clear_cache()
    if done % 10 == 0 or i == len(texts) - 1:
        index_path.write_text(json.dumps(index, ensure_ascii=False, sort_keys=True), encoding='utf-8')
        qc_path.write_text(json.dumps(qc, ensure_ascii=False, indent=1), encoding='utf-8')
        rate_s = (time.time() - start) / done
        print(f'{i + 1}/{len(texts)}  {rate_s:.1f}s per tekst  ca. {rate_s * (len(texts) - i - 1) / 60:.0f} min igjen', flush=True)
index_path.write_text(json.dumps(index, ensure_ascii=False, sort_keys=True), encoding='utf-8')
qc_path.write_text(json.dumps(qc, ensure_ascii=False, indent=1), encoding='utf-8')
bad = [k for k, v in qc.items() if not v['ok']]
print(f'FERDIG: {len(index)} filer, {len(bad)} markert for lytting', flush=True)
