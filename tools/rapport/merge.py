import json, sys, pymupdf
secs = json.load(open('blocks.json'))['sections'] + ['Prøv EgenStemme']
d = pymupdf.open('body.pdf'); found = {}
for i, pg in enumerate(d):
    for b in pg.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            t = ''.join(s['text'] for s in l['spans']).strip(); s0 = l['spans'][0]
            if 'Plex' in s0['font'] and s0['size'] > 15 and t in secs and t not in found:
                found[t] = i + 1
missing = [s for s in secs if s not in found]
if sys.argv[1:] == ['find']:
    print(json.dumps(found, ensure_ascii=False)); sys.stderr.write(f'mangler: {missing}\n'); sys.exit()
out = pymupdf.open('cover.pdf'); out.insert_pdf(d, from_page=1)
out.set_metadata({'title': 'Sammenligning av de etablerte talemaskinproduktene i Norge – og hvordan det nye produktet EgenStemme.no løser det – gratis', 'author': 'EgenStemme', 'subject': 'Gratis rapport, november 2026'})
out.set_toc([[1, s, found[s]] for s in secs if s in found])
out.save('egenstemme-rapport.pdf', garbage=4, deflate=True); print('sider', out.page_count, 'mangler', missing)
