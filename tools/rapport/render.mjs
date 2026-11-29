// Lager rapport/egenstemme-rapport.pdf fra blocks.json (innholdet i rapporten; rediger der).
// Kjør fra denne mappen:
//   node render.mjs '{}' && P=$(python3 merge.py find) && node render.mjs "$P" && python3 merge.py && cp egenstemme-rapport.pdf ../../rapport/
// Krever Playwright (PLAYWRIGHT_MODULE kan peke på en installert playwright/index.mjs) og PyMuPDF.
// Forside og innhold rendres hver for seg i Chromium og flettes etterpå (merge.py).
// Innholds-PDF-en starter med en tom side, slik at sidetallene i bunnteksten stemmer.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { qrcode } = await import(ROOT + 'vendor/qrcode/qrcode.mjs');

const APP_URL = 'https://egenstemme.no/';
const { blocks, sections } = JSON.parse(readFileSync('blocks.json', 'utf8'));
const pages = JSON.parse(process.argv[2] || '{}'); // seksjon -> side (pass 2)
const icon = 'data:image/png;base64,' + readFileSync(ROOT + 'icons/icon-192.png').toString('base64');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const link = (s) => esc(s).replace(/(https?:\/\/[^\s<>()]+[^\s<>().,;:!?»])/g, (u) => `<a href="${u}">${u}</a>`);

function qrSvg(text, fg, bg) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 2; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${bg}"/><path d="${d}" fill="${fg}"/></svg>`;
}

const ACCENTS = ['#8e5bd6', '#f2c200', '#f08a24', '#2f7fd8', '#2e9d4f'];
const fonts = `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&family=IBM+Plex+Serif:wght@700&family=Fraunces:ital,wght@0,700;1,400&display=block" rel="stylesheet">`;

const base = `
:root{--navy:#16324f;--ink:#14202e;--muted:#5b6878;--soft:#3a4654;--link:#1f6feb;--line:#e3e7ec}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:'Source Sans 3',sans-serif;color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
a{color:var(--link);text-decoration:underline;word-break:break-all}
`;

function stats() {
  const card = (n, c, t, s) => `<div class="stat" style="--c:${c}"><b>${n}</b><span>${t}</span><small>${s}</small></div>`;
  return `<div class="stats">${card(69, '#2e9d4f', 'Løst', 'Var allerede løst i EgenStemme')}${card(10, '#2e9d4f', 'Løst nå', 'Løst i versjon 0.3.3')}${card(20, '#b87a00', 'Delvis', 'Godt på vei, med ærlig merknad')}${card(99, '#16324f', 'Punkter totalt', 'Alle er gjennomgått')}</div>`;
}

function body() {
  let h = '', sec = 0, list = false;
  const closeList = () => { if (list) { h += '</ol>'; list = false; } };
  for (const b of blocks) {
    if (b.t !== 'li') closeList();
    switch (b.t) {
      case 'h2': {
        const first = sec === 0;
        h += `<h2 id="s${sec}" class="${first ? 'first' : ''}" style="--a:${ACCENTS[sec % ACCENTS.length]}">${esc(b.text)}</h2>`;
        sec++; break;
      }
      case 'lead': h += `<p class="lead">${link(b.text)}</p>`; break;
      case 'quote': h += `<blockquote>${esc(b.text)}</blockquote>`; break;
      case 'body': h += `<p>${link(b.text)}</p>`; break;
      case 'li': if (!list) { h += '<ol class="top">'; list = true; } h += `<li>${link(b.text)}</li>`; break;
      case 'callout': {
        const m = b.text.match(/^([^.]+\.)\s*(.*)$/s);
        h += `<div class="callout"><strong>${esc(m[1])}</strong> ${link(m[2])}</div>`; break;
      }
      case 'stats': h += stats(); break;
      case 'table': {
        const [head, ...rows] = b.rows;
        h += `<table><thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i === 0 ? ' class="app"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
        break;
      }
      case 'item': {
        const cls = b.badge === 'DELVIS' ? 'part' : 'ok';
        h += `<section class="item"><div class="ihead"><span class="n">${esc(b.n)}</span><h3>${esc(b.title)}</h3><span class="badge ${cls}">${esc(b.badge)}</span></div>
<div class="ibody"><div class="lbl">Problemet</div>${b.problem.map((p) => `<p class="prob">${link(p)}</p>`).join('')}
<div class="lbl">Slik løser EgenStemme det</div>${b.solution.map((p) => `<p class="sol">${link(p)}</p>`).join('')}
${(b.note || []).map((p) => { const m = p.match(/^(Merknad\.)\s*(.*)$/s); return `<div class="note"><strong>${m ? m[1] : ''}</strong> ${link(m ? m[2] : p)}</div>`; }).join('')}</div></section>`;
        break;
      }
      case 'srctitle': h += `<div class="src"><h4>${esc(b.text)}</h4>`; break;
      case 'srcmeta': h += `<div class="meta">${esc(b.text)}</div>`; break;
      case 'srcurl': h += `<div class="url">${link(b.text.replace(/\s+/g, ''))}</div></div>`; break;
    }
  }
  closeList();
  return h;
}

function toc() {
  const all = [...sections, 'Prøv EgenStemme'];
  return `<div class="toc"><h2 class="first" style="--a:#16324f">Innhold</h2><ol>${all.map((s, i) => `<li><span class="i">${i + 1}</span><span class="t">${esc(s)}</span><span class="dots"></span><span class="p">${pages[s] ?? '00'}</span></li>`).join('')}</ol></div>`;
}

const bodyCss = `
@page{size:A4;margin:22mm 18mm 20mm 18mm}
body{font-size:10.5pt;line-height:1.5}
.blank{height:10px;break-after:page}
.toc{break-after:page}
h2{font-family:'IBM Plex Serif',serif;font-weight:700;font-size:16.5pt;color:var(--navy);margin:26pt 0 14pt;padding-bottom:9pt;position:relative;break-after:avoid}
h2::after{content:'';position:absolute;left:0;bottom:0;width:70pt;height:3pt;background:var(--a);border-radius:2pt}
h2.first{margin-top:0}
.toc ol{list-style:none;margin:0;padding:0;font-size:9.6pt}
.toc li{display:flex;align-items:baseline;gap:6pt;padding:2.3pt 0}
.toc .i{width:16pt;color:var(--muted)}
.toc .dots{flex:1;border-bottom:1px dotted #b8c0ca;transform:translateY(-3pt)}
.toc .p{color:var(--muted);min-width:14pt;text-align:right}
p{margin:0 0 9pt}
p.lead{font-size:12.5pt;color:var(--navy);line-height:1.45;margin-bottom:8pt}
blockquote{margin:18pt 0;padding:4pt 0 4pt 16pt;border-left:3pt solid #8e5bd6;font-family:'Fraunces',serif;font-style:italic;font-size:16pt;line-height:1.5;color:var(--navy)}
ol.top{margin:0 0 10pt;padding-left:20pt}
ol.top li{margin-bottom:5pt;padding-left:3pt}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:9pt;margin:14pt 0 18pt;break-inside:avoid}
.stat{background:#f3f5f8;border-top:3pt solid var(--c);border-radius:4pt;padding:9pt 10pt 10pt}
.stat b{display:block;font-family:'IBM Plex Serif',serif;font-size:22pt;line-height:1.1;color:var(--c)}
.stat span{display:block;font-size:9.5pt;margin-top:3pt}
.stat small{display:block;font-size:8.2pt;color:var(--muted);line-height:1.3;margin-top:2pt}
.callout{background:#eef3fb;border-left:3pt solid #2f7fd8;border-radius:3pt;padding:10pt 13pt;font-size:10pt;line-height:1.45;margin:10pt 0 14pt;break-inside:avoid}
.callout strong{color:var(--navy)}
table{width:100%;border-collapse:collapse;font-size:9pt;margin:6pt 0 18pt}
th{text-align:left;font-size:7.5pt;letter-spacing:.08em;color:var(--muted);text-transform:uppercase;padding:6pt 6pt;border-bottom:1.2pt solid var(--ink)}
td{padding:7pt 6pt;border-bottom:1px solid var(--line);vertical-align:top}
td.app{font-weight:600;color:var(--navy);white-space:nowrap}
tr{break-inside:avoid}
.item{border-bottom:1px solid var(--line);padding:12pt 0 12pt;break-inside:avoid}
.ihead{display:flex;align-items:baseline;gap:10pt}
.ihead .n{width:13pt;font-weight:700;font-size:9.5pt;color:var(--muted)}
.ihead h3{flex:1;margin:0;font-size:11pt;font-weight:700}
.badge{font-size:7.5pt;font-weight:700;letter-spacing:.08em;padding:2pt 6pt;border-radius:3pt}
.badge.ok{background:#e4f4e8;color:#1a7a34}
.badge.part{background:#fdf1d6;color:#8a5a00}
.ibody{padding-left:23pt;font-size:9.6pt;line-height:1.45}
.lbl{font-size:7.5pt;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--muted);margin:8pt 0 3pt}
.prob{color:var(--soft);margin:0}
.prob a{font-size:8.4pt}
.sol{margin:0}
.note{margin-top:8pt;background:#fbf4e1;border-left:3pt solid #d9a400;border-radius:3pt;padding:7pt 10pt;color:#5a4a20}
.src{margin:0 0 11pt;break-inside:avoid}
.src h4{margin:0;font-size:10.5pt;color:var(--navy)}
.src .meta{font-size:8.5pt;color:var(--muted);margin:1pt 0}
.src .url{font-size:8.5pt}
.try{background:var(--navy);color:#fff;border-radius:6pt;padding:26pt 28pt;display:flex;gap:22pt;align-items:center;margin:16pt 0 16pt;break-inside:avoid}
.try .qr{width:84pt;height:84pt;flex:none;background:#fff;padding:5pt;border-radius:4pt}
.try h3{font-family:'IBM Plex Serif',serif;font-size:16.5pt;margin:0 0 6pt}
.try p{margin:0 0 6pt;font-size:11pt}
.try a{color:#fff;font-size:11pt}
.fine{font-size:8.5pt;color:var(--muted);line-height:1.45}
`;

function lastPage() {
  return `<h2 id="s${sections.length}" style="--a:#2e9d4f">Prøv EgenStemme</h2>
<p>EgenStemme er gratis, og du kan starte i dag på en iPad du allerede har. Åpne adressen under, eller skann QR-koden.</p>
<div class="try"><div class="qr">${qrSvg(APP_URL, '#16324f', '#ffffff')}</div><div><h3>Dette er brukerens stemme</h3><p>Gratis, uten lisens og uten konto.</p><a href="${APP_URL}">${APP_URL}</a></div></div>
<p class="fine">Rapporten er skrevet 28. november 2026. Den gjennomgår 99 kjente svakheter ved etablerte talemaskiner, og viser hvordan EgenStemme løser hvert punkt. Statusene «Løst», «Løst nå» og «Delvis» gjelder EgenStemme versjon 0.3.3 og senere. Sitater er ikke funnet på. Enkelte prisoversikter kommer fra andre utgivere og bør sjekkes på kjøpsdagen.</p>`;
}

const bodyHtml = `<!doctype html><html lang="nb"><head><meta charset="utf-8"><title>Sammenligning av de etablerte talemaskinproduktene i Norge – og hvordan det nye produktet EgenStemme.no løser det – gratis</title>${fonts}<style>${base}${bodyCss}</style></head><body><div class="blank"></div>${toc()}${body()}${lastPage()}</body></html>`;

const coverHtml = `<!doctype html><html lang="nb"><head><meta charset="utf-8">${fonts}<style>${base}
@page{size:A4;margin:0}
.cover{width:210mm;height:297mm;display:flex;flex-direction:column;overflow:hidden}
.bar{display:flex;height:7mm}.bar i{flex:1}
.top{flex:1;background:var(--navy);color:#fff;padding:20mm 15mm 16mm;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:9pt;font-size:12pt;font-weight:600}
.brand img{width:34pt;height:34pt;border-radius:8pt}
h1{font-family:'Fraunces',serif;font-weight:700;font-size:27pt;line-height:1.2;margin:52mm 0 12pt;max-width:160mm;text-wrap:balance}
.sub{font-size:11pt;opacity:.92}
.tag{margin:auto 0 0}.tag blockquote{margin:0;font-family:'Fraunces',serif;font-style:italic;font-size:20pt;line-height:1.3}.tag figcaption{margin-top:8pt;font-size:11pt;letter-spacing:.02em;opacity:.85}.tag figcaption::before{content:'– '}
.bottom{background:#fbfaf7;padding:11mm 15mm 13mm;display:flex;gap:14pt;align-items:center}
.bottom .qr{width:70pt;height:70pt}
.bottom b{display:block;font-size:10.5pt;margin-bottom:3pt}
.bottom span{font-size:9pt;color:var(--soft)}
.bottom a{color:var(--ink);font-weight:600;text-decoration:none;font-size:9pt}
</style></head><body><div class="cover"><div class="bar">${ACCENTS.slice(0, 2).concat(['#2e9d4f', '#f08a24', '#2f7fd8']).map((c) => `<i style="background:${c}"></i>`).join('')}</div>
<div class="top"><div class="brand"><img src="${icon}" alt="">EgenStemme</div>
<h1>Sammenligning av de etablerte talemaskinproduktene i Norge – og hvordan det nye produktet EgenStemme.no løser det – gratis</h1><div class="sub">Gratis rapport · november 2026</div>
<figure class="tag"><blockquote>«Det burde være gratis å snakke.»</blockquote><figcaption>Remi Marents</figcaption></figure></div>
<div class="bottom"><div class="qr">${qrSvg(APP_URL, '#14202e', '#fbfaf7')}</div><div><b>Prøv EgenStemme når som helst</b><span>Skann koden, eller åpne</span><br><a href="${APP_URL}">${APP_URL}</a></div></div></div></body></html>`;

const hdr = `<div style="width:100%;font-family:'Source Sans 3',Helvetica,sans-serif;font-size:7.6pt;color:#5b6878;padding:0 18mm;display:flex;justify-content:space-between;margin-top:7mm"><span style="font-weight:600;letter-spacing:.12em">EGENSTEMME</span><span>Sammenligning av talemaskiner i Norge</span></div>`;
const ftr = `<div style="width:100%;font-family:'Source Sans 3',Helvetica,sans-serif;font-size:7.6pt;color:#5b6878;padding:0 18mm;display:flex;justify-content:space-between;align-items:baseline;margin-bottom:7mm"><span>Gratis rapport · november 2026</span><span style="font-family:Fraunces,Georgia,serif;font-style:italic;font-size:8.6pt;color:#16324f">Det burde være gratis å snakke.</span><span>Side <span class="pageNumber"></span></span></div>`;

const b = await chromium.launch();
const p = await b.newPage();
await p.setContent(bodyHtml, { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: 'body.pdf', format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: hdr, footerTemplate: ftr, margin: { top: '22mm', bottom: '20mm', left: '18mm', right: '18mm' } });
await p.setContent(coverHtml, { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: 'cover.pdf', format: 'A4', printBackground: true, margin: { top: 0, bottom: 0, left: 0, right: 0 } });
await b.close();
writeFileSync('body.html', bodyHtml);
console.log('ok');
