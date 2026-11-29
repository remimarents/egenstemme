#!/usr/bin/env python3
"""Samler alle tekster EgenStemme kan si fra ordforrådet (ord, fraser, situasjonsfraser, setningsstartere, alarm, ordformer).

Ordformene kommer sist, slik at generate.py lager ord og fraser først.

Skriver tools/voice/texts.json: [{key, text}]. key er normalisert tekst (samme regel som voiceKey i js/voice.js).
"""
import json, re, unicodedata
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
d = json.loads((ROOT / 'data/vocab-nb.json').read_text(encoding='utf-8'))

def key(t):
    t = unicodedata.normalize('NFC', str(t)).strip().lower()
    t = re.sub(r'\s*…$', '', t)
    t = re.sub(r'[.!?,;:]+$', '', t).strip()
    return re.sub(r'\s+', ' ', t)

texts = [w['label'] for w in d['words'].values()]
texts += [p['label'] for p in d['phrases']]
texts += [c['starter'] for c in d['categories'] if c.get('starter')]
texts += [s['starter'] for c in d['categories'] for s in c['subs'] if s.get('starter')]
texts += ['Hjelp! Kan noen komme?']
texts += [p['label'] for g in d.get('phraseGroups', []) for p in g['phrases']]
texts += [f for w in d['words'].values() for f in w.get('forms', [])]
seen, out = set(), []
for t in texts:
    k = key(t)
    if k and k not in seen:
        seen.add(k); out.append({'key': k, 'text': t.strip()})
(ROOT / 'tools/voice/texts.json').write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding='utf-8')
print(len(out), 'tekster;', sum(1 for o in out if ' ' in o['key']), 'med flere ord')
