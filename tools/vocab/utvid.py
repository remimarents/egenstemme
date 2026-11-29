#!/usr/bin/env python3
"""Utvider data/vocab-nb.json fra v3 til v4: flere randord, situasjonsfraser og ordformer.

  ORDBANK=~/Downloads/ordbank python3 tools/vocab/utvid.py

- Nye ord og sider: tools/vocab/utvidelse_ord.py
- Situasjonsfraser (mapper på Hurtigfraser-siden): tools/vocab/utvidelse_fraser.py
- Ordformer (flertall, bestemt form, fortid, perfektum, gradbøying) fra Norsk ordbank (CC BY 4.0), se ordbank.py.
  Retting av enkeltord: FORMER_RETT under.
Skriptet kan kjøres flere ganger: det starter alltid fra v3-grunnlaget i git (data/vocab-nb.v3.json).
"""
import json, re, sys, unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import ordbank
import utvidelse_fraser as F
import utvidelse_ord as U

BASE = ROOT / 'data/vocab-nb.v3.json'
OUT = ROOT / 'data/vocab-nb.json'

# Hjelpeverb og andre ord som står i presens på tavla: oppslagsform i ordbanken
PRESENS = {'vil': 'ville', 'kan': 'kunne', 'liker': 'like', 'har': 'ha', 'er': 'være', 'trenger': 'trenge'}
# Rettinger der ordbanken velger feil oppslagsord eller en sjelden form. Tom liste = ingen ordformer.
FORMER_RETT = {
    'øye': ['øyet', 'øyne', 'øynene'],
    'vondt': [], 'bra': ['bedre', 'best'], 'mer': [], 'ferdig': [], 'liten': ['lita', 'lite', 'små', 'mindre', 'minst'],
    'god': ['godt', 'gode', 'bedre', 'best'], 'dårlig': ['dårlige', 'verre', 'verst'],
    'vann': ['vannet'], 'melk': ['melka'], 'juice': ['juicen'], 'saft': ['safta'], 'brus': ['brusen'], 'kaffe': ['kaffen'],
    'te': ['teen'], 'smør': ['smøret'], 'ost': ['osten', 'oster'], 'ris': ['risen'], 'snø': ['snøen'], 'regn': ['regnet'],
    'sand': ['sanden'], 'jord': ['jorda'], 'gress': ['gresset'], 'musikk': ['musikken'], 'tv': ['tv-en'],
    'lys': ['lyset', 'lysene'], 'sol': ['sola'], 'vind': ['vinden'], 'is': ['isen', 'iser'], 'iskrem': ['iskremen'],
    'mel': ['melet'], 'sukker': ['sukkeret'], 'blod': ['blodet'], 'hår': ['håret'], 'bein': ['beinet', 'beina'],
    'tann': ['tanna', 'tenner', 'tennene'], 'hånd': ['hånda', 'hender', 'hendene'], 'fot': ['foten', 'føtter', 'føttene'],
    'bror': ['broren', 'brødre', 'brødrene'], 'søster': ['søstera', 'søstre', 'søstrene'], 'datter': ['dattera', 'døtre', 'døtrene'],
    'mamma': ['mammaen'], 'pappa': ['pappaen'], 'kne': ['kneet', 'knær', 'knærne'], 'tå': ['tåa', 'tær', 'tærne'],
    'sove': ['sover', 'sov', 'sovet'], 'gråte': ['gråter', 'gråt', 'grått'], 'le': ['ler', 'lo', 'ledd'],
    'si': ['sier', 'sa', 'sagt'], 'gjøre': ['gjør', 'gjorde', 'gjort'], 'vite': ['vet', 'visste', 'visst'],
    'spørre': ['spør', 'spurte', 'spurt'], 'legge': ['legger', 'la', 'lagt'], 'ligge': ['ligger', 'lå', 'ligget'],
    'sitte': ['sitter', 'satt'], 'stå': ['står', 'sto', 'stått'], 'gi': ['gir', 'ga', 'gitt'], 'få': ['får', 'fikk', 'fått'],
    'ta': ['tar', 'tok', 'tatt'], 'se': ['ser', 'så', 'sett'], 'komme': ['kommer', 'kom', 'kommet'], 'gå': ['går', 'gikk', 'gått'],
    'drikke': ['drikker', 'drakk', 'drukket'], 'spise': ['spiser', 'spiste', 'spist'], 'leke': ['leker', 'lekte', 'lekt'],
    'være': ['er', 'var', 'vært'], 'ha': ['har', 'hadde', 'hatt'],
    'vil': ['ville'], 'kan': ['kunne'], 'liker': ['like', 'likte', 'likt'], 'har': ['ha', 'hadde', 'hatt'],
    'er': ['være', 'var', 'vært'], 'trenger': ['trenge', 'trengte', 'trengt'],
    'skje': ['skjer', 'skjedde', 'skjedd'], 'bli': ['blir', 'ble', 'blitt'], 'ville': ['vil', 'ville', 'villet'],
    'måtte': ['må', 'måtte', 'måttet'], 'skulle': ['skal', 'skulle', 'skullet'], 'kunne': ['kan', 'kunne', 'kunnet'],
    'burde': ['bør', 'burde', 'burdet'], 'tørre': ['tør', 'turte', 'turt'], 'orke': ['orker', 'orket'],
    'gidde': ['gidder', 'gadd', 'giddet'], 'tro': ['tror', 'trodde', 'trodd'], 'bo': ['bor', 'bodde', 'bodd'],
    'dra': ['drar', 'dro', 'dratt'], 'synge': ['synger', 'sang', 'sunget'], 'skrive': ['skriver', 'skrev', 'skrevet'],
    'bære': ['bærer', 'bar', 'båret'], 'slå': ['slår', 'slo', 'slått'], 'falle': ['faller', 'falt'], 'flytte': ['flytter', 'flyttet'],
    'hoppe': ['hopper', 'hoppet'], 'løpe': ['løper', 'løp', 'løpt'], 'svømme': ['svømmer', 'svømte', 'svømt'],
    'sykle': ['sykler', 'syklet'], 'kjøre': ['kjører', 'kjørte', 'kjørt'], 'finne': ['finner', 'fant', 'funnet'],
    'velge': ['velger', 'valgte', 'valgt'], 'selge': ['selger', 'solgte', 'solgt'], 'telle': ['teller', 'talte', 'talt'],
    'fortelle': ['forteller', 'fortalte', 'fortalt'], 'vinne': ['vinner', 'vant', 'vunnet'], 'hjelp': [],
    'øre': ['øret', 'ører', 'ørene'], 'egg': ['egget', 'eggene'], 'rekke': ['rekker', 'rakk', 'rukket'],
    'nebb': ['nebbet', 'nebbene'], 'turkis': [], 'beige': [],
}
# Ord som ikke har vanlig flertall: bare bestemt form
UTELLELIG = set('spaghetti lakris kattesand julemat blodsukker riskrem sjampo gym hagebruk førstehjelp grilling mørketid '
                'soloppgang solnedgang trollkrem kremfløte vaniljesaus havregryn cornflakes müsli havregrøt yoghurt kaviar '
                'majones remulade ketchup sennep hummus mel gjær kanel vanilje strøssel glasur pepper eddik olje sjokolade '
                'godteri smågodt popcorn potetgull lakris tyggegummi frost sludd hagl tåke torden lyn musikk trafikk bensin '
                'lading oksygen insulin antibiotika fritid helse luft frisk lyd kjærlighet sorg glede sinne frykt '
                'menstruasjon epilepsi astma diabetes migrene feber hoste kløe allergi diaré utslett snørr oppkast'.split())
MENGDE = {'mat-smak', 'drikke-1', 'drikke-2', 'natur-vaer'}  # ord uten flertall (bare bestemt form)
INGEN_FORMER = {'tid-maaned', 'tid-dager', 'tall-tall', 'tall-farger'}  # måneder, dager, tall og farger bøyes ikke her

def slug(t):
    t = t.lower().replace('æ', 'ae').replace('ø', 'o').replace('å', 'a')
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')

def vkey(t):
    t = unicodedata.normalize('NFC', str(t)).strip().lower()
    t = re.sub(r'\s*…$', '', t)
    t = re.sub(r'[.!?,;:]+$', '', t).strip()
    return re.sub(r'\s+', ' ', t)

def items(s, default):
    for raw in s.split(','):
        raw = raw.strip()
        if not raw:
            continue
        label, _, cls = raw.partition('|')
        label = re.sub(r'\s*\(.*?\)', '', label).strip()
        yield label, cls or default

def main():
    d = json.loads(BASE.read_text(encoding='utf-8'))
    words = d['words']
    labels = {vkey(w['label']) for w in words.values()}
    subs = {s['id']: (c, s) for c in d['categories'] for s in c['subs'] if s['id']}
    cats = {c['id']: c for c in d['categories']}
    report = {'nye': 0, 'dupl': [], 'fullt': []}

    # symboler: Dagsplan-navn og norske Mulberry-navn
    dags = {x['name'].lower(): x['file'] for x in json.loads((ROOT / 'data/dagsplan-symbols.json').read_text())}
    mul = {}
    for fil, v in json.loads((ROOT / 'data/mulberry-nb.json').read_text())['symboler'].items():
        for nb in v['nb']:
            mul.setdefault(nb.lower(), fil)

    def add_word(label, cls):
        k = vkey(label)
        if k in labels:
            report['dupl'].append(label)
            return None
        labels.add(k)
        wid = base = slug(label)
        n = 2
        while wid in words:
            wid = f'{base}-{n}'; n += 1
        words[wid] = {'id': wid, 'label': label, 'cls': cls, 'dagsplan': dags.get(k), 'mulberry': mul.get(k)}
        report['nye'] += 1
        return wid

    # én side -> kategori med undersider
    for cid, (sid, slabel) in U.GJOR_OM.items():
        c = cats[cid]
        assert len(c['subs']) == 1 and c['subs'][0]['id'] is None, cid
        c['subs'][0].update(id=sid, label=slabel, dagsplan=c.get('dagsplan'), mulberry=c.get('mulberry'))
        subs[sid] = (c, c['subs'][0])

    def cap(c):
        return 30 - (1 if c.get('starter') else 0)

    from collections import Counter
    for sid, s in U.FYLL.items():
        c, sub = subs[sid]
        common = Counter(words[w]['cls'] for w in sub['words']).most_common(1)
        for label, cls in items(s, common[0][0] if common else 'noun'):
            if len(sub['words']) >= cap(c):
                report['fullt'].append(f'{sid}: {label}'); continue
            wid = add_word(label, cls)
            if wid:
                sub['words'].append(wid)

    for cid, pages in U.NYE_SIDER.items():
        c = cats[cid]
        for sid, slabel, default, s in pages:
            sub = {'id': sid, 'label': slabel, 'words': [], 'dagsplan': None, 'mulberry': None}
            for label, cls in items(s, default):
                if len(sub['words']) >= cap(c):
                    report['fullt'].append(f'{sid}: {label}'); continue
                wid = add_word(label, cls)
                if wid:
                    sub['words'].append(wid)
            first = sub['words'][0] if sub['words'] else None
            if first:
                sub['dagsplan'], sub['mulberry'] = words[first]['dagsplan'], words[first]['mulberry']
            c['subs'].append(sub)
            subs[sid] = (c, sub)
        assert len(c['subs']) <= 30, cid

    # Mine kort: symboler på mappene
    for sub in cats['minekort']['subs']:
        sub['mulberry'] = sub.get('mulberry') or {'mk-familie': 'family', 'mk-venner': 'group_work', 'mk-personale': 'care_assistant_1a',
                                                   'mk-aktiviteter': 'play_,_to', 'mk-steder': 'house', 'mk-ting': 'favourite'}.get(sub['id'])
    # Mine fraser: egen side under Mine kort der personalet skriver inn egne fraser
    if not any(x['id'] == 'mk-fraser' for x in cats['minekort']['subs']):
        cats['minekort']['subs'].append({'id': 'mk-fraser', 'label': 'Mine fraser', 'words': [], 'dagsplan': None, 'mulberry': 'talk_1_,_to'})

    # situasjonsfraser
    groups = []
    for gid, glabel, cls, sym, phrases in F.SITUASJONER:
        assert len(phrases) <= 30, gid
        assert (ROOT / f'vendor/mulberry/EN/{sym}.svg').exists(), sym
        groups.append({'id': gid, 'label': glabel, 'mulberry': sym, 'dagsplan': dags.get(glabel.lower()),
                       'phrases': [{'id': f'{gid}-{i + 1}', 'label': p, 'cls': cls} for i, p in enumerate(phrases)]})
    d['phraseGroups'] = groups
    assert len(d['phrases']) + 1 + len(groups) <= 30

    # ordformer
    db = ordbank.load()
    word_sub = {w: sid for sid, (_, s) in subs.items() for w in s['words']}
    nforms = 0
    for w in words.values():
        label, cls = w['label'], w['cls']
        if label in FORMER_RETT:
            fs = FORMER_RETT[label]
        elif cls in ('noun', 'verb', 'adj') and ' ' not in label:
            fs = ordbank.forms(db, PRESENS.get(label, label), cls)
            sid = word_sub.get(w['id'])
            if sid in INGEN_FORMER:
                fs = []
            elif cls == 'noun' and (sid in MENGDE or label in UTELLELIG):
                fs = fs[:1]
            elif cls == 'adj' and re.search(r'(et|ende|ert)$', label):
                fs = [f for f in fs if not re.search(r'(ere|est)$', f)]  # partisipp: bekymret/bekymrede, ikke «bekymretere»
        elif cls == 'verb' and ' ' in label:
            head, rest = label.split(' ', 1)
            fs = [f'{f} {rest}' for f in (FORMER_RETT.get(head) or ordbank.forms(db, head, 'verb'))]
        else:
            fs = []
        fs = [f for f in fs if vkey(f) != vkey(label)]
        if fs:
            w['forms'] = fs
            nforms += len(fs)
        else:
            w.pop('forms', None)

    # Mine kort har egen knapp ved Fraser; plassen på Hjem går til Folk
    d['master'] = [['@folk' if x == '@minekort' else x for x in row] for row in d['master']]
    d['version'] = 4
    OUT.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    n_phr = sum(len(g['phrases']) for g in groups)
    print(f"{len(words)} ord ({report['nye']} nye), {n_phr} situasjonsfraser i {len(groups)} mapper, {nforms} ordformer")
    lost = [x for x in report['fullt'] if vkey(x.split(': ', 1)[1]) not in labels]
    print(f"{len(report['dupl'])} fantes fra før og ble hoppet over; {len(lost)} fikk ikke plass: {lost}")
    nosym = sum(1 for w in words.values() if not w['dagsplan'] and not w['mulberry'])
    print(f'{nosym} ord uten symbol (vises som tekst)')

if __name__ == '__main__':
    main()
