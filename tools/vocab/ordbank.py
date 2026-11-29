#!/usr/bin/env python3
"""Leser Norsk ordbank (bokmål, Språkbanken, CC BY 4.0) og gir bøyningsformer for et oppslagsord.

Ordbanken ligger ikke i repoet. Last ned og pakk ut:
  https://www.nb.no/sbfil/leksikalske_databaser/ordbank/20220201_norsk_ordbank_nob_2005.tar.gz
og pek på mappen med --ordbank eller miljøvariabelen ORDBANK.
"""
import os
from collections import defaultdict
from pathlib import Path

POS = {'subst': 'noun', 'verb': 'verb', 'adj': 'adj'}

def load(path=None):
    d = Path(path or os.environ.get('ORDBANK', '')).expanduser()
    lemmas = {}
    for line in (d / 'lemma.txt').read_text(encoding='latin-1').splitlines()[1:]:
        f = line.split('\t')
        if len(f) >= 3:
            lemmas[f[1]] = f[2]
    db = defaultdict(lambda: defaultdict(dict))  # grunnform -> (pos, lemma_id) -> tag -> form
    for line in (d / 'fullformsliste.txt').read_text(encoding='latin-1').splitlines()[1:]:
        f = line.split('\t')
        if len(f) < 9 or f[8].strip() != 'normert':
            continue
        tag = f[3].replace(' normert', '').split()
        if not tag or tag[0] not in POS:
            continue
        base = lemmas.get(f[1])
        if not base:
            continue
        key = ' '.join(t for t in tag[1:] if not t.startswith('<') or t in ('<perf-part>', '<pres-part>'))
        slot = db[base][(tag[0], f[1])].setdefault(key, [])
        if f[2] not in slot:
            slot.append(f[2])
    return db

def _irregular(p, word):
    """Antall former som ikke begynner med grunnformen (bøker, var, gikk): brukes for å velge mellom like oppslagsord."""
    stem = word[:-1] if word.endswith('e') else word
    return sum(1 for fs in p.values() for f in fs if not f.startswith(stem))

def pick(db, word, pos):
    """Paradigmet for ordet og ordklassen: flest former, deretter det mest uregelrette (bok → bøker, være → er)."""
    want = {'noun': 'subst', 'verb': 'verb', 'adj': 'adj'}[pos]
    cands = [(len(v), _irregular(v, word), -int(i), v) for (p, i), v in db.get(word, {}).items() if p == want]
    return max(cands, key=lambda c: (c[1] > 0, c[0], c[1], c[2]))[3] if cands else None

def _choose(fs, prefer):
    for suf in prefer:
        for f in fs:
            if f.endswith(suf):
                return f
    return fs[0]

def forms(db, word, pos):
    p = pick(db, word, pos)
    if not p:
        return []
    def g(need, prefer=(), avoid=()):
        need = set(need.split())
        fs = [f for tag, l in p.items() if need <= set(tag.split()) and not (set(tag.split()) & set(avoid)) for f in l]
        return _choose(fs, prefer) if fs else None
    if pos == 'noun':
        if any('ubøy' in t for t in p) or not any(' fl ' in f' {t} ' for t in p):
            out = [g('ent be', ('a', 'en', 'et'))]
        else:
            out = [g('ent be', ('a', 'en', 'et')), g('fl ub', ('er', 'e')), g('fl be', ('ene',))]
    elif pos == 'verb':
        out = [g('pres', avoid=('pass',)), g('pret', ('et', 'te', 'de', 'dde')), g('perf-part', ('et', 't', 'd', 'dd'))]
    else:
        out = [g('pos nøyt ub ent'), g('pos fl'), g('komp'), g('sup ub')]
    seen, res = {word}, []
    for o in out:
        if o and o not in seen:
            seen.add(o); res.append(o)
    return res
