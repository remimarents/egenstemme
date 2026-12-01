#!/usr/bin/env python3
"""Lager Remi-stemmen på forespørsel. Kjøres på MMpro (Fish S2 Pro krever Apple Silicon).

Henter køen fra kontoserveren (mindagsplan.no/api/voice/worker/*), lager lydfilen med samme oppsett som ordpakken,
og laster den opp. Kjøres som LaunchAgent no.marents.mindagsplan-voice (KeepAlive).

  ~/.local/share/voice-clone/.venv/bin/python tools/voice/worker.py

Token: ~/.config/mindagsplan-voice/token (chmod 600). Ingen hemmeligheter i koden.
"""
import base64, json, math, os, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path

API = 'https://mindagsplan.no/api/voice/worker/'
TOKEN = (Path.home() / '.config/mindagsplan-voice/token').read_text().strip()
REF = Path.home() / '.local/share/voice-clone/reference/reference.wav'
REF_TEXT = (Path.home() / '.local/share/voice-clone/reference/reference.txt').read_text(encoding='utf-8').strip()
POLL_S = 5
TRIES = 3

import mlx.core as mx
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load_model
from mlx_audio.utils import load_audio

mx.set_memory_limit(16 * 2**30)
mx.set_cache_limit(2 * 2**30)
tts = load_model('mlx-community/fish-audio-s2-pro')
ref = load_audio(str(REF), sample_rate=tts.sample_rate)
log = lambda msg: print(time.strftime('%Y-%m-%d %H:%M:%S ') + msg, flush=True)

def api(path, data=None):
    req = urllib.request.Request(API + path, method='GET' if data is None else 'POST')
    req.add_header('X-Voice-Token', TOKEN)
    if data is not None:
        req.add_header('X-Dagsplan', '1'); req.add_header('Content-Type', 'application/json')
        req.data = json.dumps(data).encode()
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read() or b'{}')

def synth(text, seed):
    mx.random.seed(seed)
    say = text if text[-1:] in '.!?' else text + '.'
    r = next(tts.generate(text=say, ref_audio=ref, ref_text=REF_TEXT, temperature=0.7, top_p=0.7,
                          top_k=30, repetition_penalty=1.2, max_tokens=1024))
    return np.asarray(r.audio, dtype=np.float32).squeeze(), int(r.sample_rate)

def ok(samples, rate):
    dur = len(samples) / rate
    rms = math.sqrt(float(np.mean(samples ** 2))) if len(samples) else 0.0
    return 0.15 <= dur <= 15 and rms > 0.005

def make_mp3(text):
    for attempt in range(TRIES):
        samples, rate = synth(text, seed=1000 * attempt + 7)
        if ok(samples, rate):
            break
    else:
        raise RuntimeError('lyden ble tom eller for lang etter tre forsøk')
    with tempfile.TemporaryDirectory(prefix='voice-') as tmp:
        wav = Path(tmp) / 'clip.wav'; mp3 = Path(tmp) / 'clip.mp3'
        sf.write(wav, samples, rate, subtype='PCM_16')
        af = ('silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02,areverse,'
              'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06,areverse,'
              'afade=t=in:d=0.01,loudnorm=I=-18:TP=-1.5:LRA=11')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(wav), '-af', af, '-ar', '44100', '-ac', '1',
                        '-c:a', 'libmp3lame', '-b:a', '64k', str(mp3)], check=True)
        return mp3.read_bytes()

def main():
    log('Remi-worker startet')
    failed = set()  # ord som ikke ble bra i denne kjøringen: hoppes over, så de ikke blokkerer køen
    while True:
        try:
            jobs = [k for k in api('jobs').get('jobs', []) if k not in failed]
        except Exception as e:
            log(f'kunne ikke hente køen: {type(e).__name__}'); time.sleep(30); continue
        if not jobs:
            time.sleep(POLL_S); continue
        for key in jobs:
            try:
                data = make_mp3(key)
                api('clip', {'key': key, 'mp3': base64.b64encode(data).decode()})
                log(f'laget «{key}» ({len(data)} bytes)')
            except Exception as e:
                failed.add(key)
                log(f'feilet «{key}»: {type(e).__name__}: {str(e)[:160]}')

if __name__ == '__main__':
    main()
