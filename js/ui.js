// Små hjelpere for DOM, dialoger og meldinger.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) { if (sv) el.style.setProperty(sk, sv); } else el.style[sk] = sv; } }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}

let toastTimer = null;
export function toast(msg, ms = 2600) {
  let t = document.getElementById('toast');
  if (!t) { t = h('div', { id: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// Fullskjerms-panel (meny og innstillinger)
export function openPanel(title, body, { onClose, actions = [] } = {}) {
  closePanel();
  const close = () => { closePanel(); onClose?.(); };
  const panel = h('div', { class: 'panel-backdrop', id: 'panel' },
    h('section', { class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('header', { class: 'panel-head' },
        h('h2', {}, title),
        h('div', { class: 'panel-actions' }, ...actions,
          h('button', { class: 'btn ghost', onclick: close, 'aria-label': 'Lukk' }, 'Lukk')),
      ),
      h('div', { class: 'panel-body' }, body),
    ));
  document.body.append(panel);
  return { close, el: panel };
}
export function closePanel() {
  document.getElementById('panel')?.remove();
}

export function confirmDialog(message, { ok = 'OK', cancel = 'Avbryt', danger = false } = {}) {
  return new Promise((resolve) => {
    const done = (v) => { wrap.remove(); resolve(v); };
    const wrap = h('div', { class: 'dialog-backdrop' },
      h('div', { class: 'dialog', role: 'alertdialog' },
        h('p', {}, message),
        h('div', { class: 'row end' },
          h('button', { class: 'btn ghost', onclick: () => done(false) }, cancel),
          h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onclick: () => done(true) }, ok))));
    document.body.append(wrap);
  });
}


export function download(blob, filename) {
  const a = h('a', { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export const fmtDate = (iso) => {
  try { return new Date(iso).toLocaleString('nb-NO', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return iso; }
};
