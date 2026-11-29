#!/usr/bin/env python3
"""Gir lydfilene navn etter innholdet (sha1 av mp3) og skriver voice/<stemme>/index.json på nytt.

Kjør etter generate.py (og etter at enkeltord er laget på nytt). Filer som ikke er i indeksen, slettes.
Innholdsnavn gjør at iPaden henter ny fil når et ord er laget på nytt, selv om den gamle ligger i cachen.
  python3 tools/voice/finalize.py remi
"""
import hashlib, json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
voice = sys.argv[1] if len(sys.argv) > 1 else 'remi'
d = ROOT / 'voice' / voice
index = json.loads((d / 'index.json').read_text(encoding='utf-8'))
# Delfiler fra generate.py --shard: slå sammen indeks og kvalitetslogg
qc_path = ROOT / f'tools/voice/qc-{voice}.json'
qc = json.loads(qc_path.read_text(encoding='utf-8')) if qc_path.exists() else {}
for part in sorted(d.glob('index.part-*.json')):
    index.update(json.loads(part.read_text(encoding='utf-8')))
    part.unlink()
for part in sorted(ROOT.glob(f'tools/voice/qc-{voice}.part-*.json')):
    qc.update(json.loads(part.read_text(encoding='utf-8')))
    part.unlink()
if qc:
    qc_path.write_text(json.dumps(qc, ensure_ascii=False, indent=1), encoding='utf-8')
out = {}
for key, name in sorted(index.items()):
    src = d / name
    if not src.exists():
        continue
    digest = hashlib.sha1(src.read_bytes()).hexdigest()[:16] + '.mp3'
    if digest != name:
        target = d / digest
        if not target.exists():
            src.rename(target)
        else:
            src.unlink()
    out[key] = digest
keep = set(out.values()) | {'index.json'}
removed = [f.name for f in d.iterdir() if f.name not in keep]
for name in removed:
    (d / name).unlink()
(d / 'index.json').write_text(json.dumps(out, ensure_ascii=False, sort_keys=True, separators=(',', ':')), encoding='utf-8')
size = sum(f.stat().st_size for f in d.glob('*.mp3'))
print(f'{len(out)} lydfiler, {size / 1e6:.1f} MB, {len(removed)} gamle filer fjernet')
