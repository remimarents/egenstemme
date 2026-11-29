// Tegner et rutenett med knapper
import { h } from './ui.js';
import { WORD_CLASSES } from './vocab.js';
import { symbolUrl, resolveSymbol } from './symbols.js';

export function cellColor(cell) {
  return cell?.color || WORD_CLASSES[cell?.cls]?.color || WORD_CLASSES.misc.color;
}

export function renderGrid(container, page, profile, { edit = false, selectedIdx = null, moveFrom = null } = {}) {
  container.style.setProperty('--cols', page.cols);
  container.style.setProperty('--rows', page.rows);
  container.dataset.cols = page.cols;
  container.dataset.color = profile.colorMode;
  container.dataset.highlight = profile.touch.highlight;
  container.classList.toggle('editing', edit);
  container.dataset.kind = page.kind || '';
  if (!edit && (page.kind === 'cards' || page.kind === 'duty' || page.emptyText) && !page.cells.some((c) => c && !c.hidden)) {
    container.style.setProperty('--cols', 1); container.style.setProperty('--rows', 1);
    container.replaceChildren(h('div', { class: 'empty-note big' }, page.emptyText || 'Ingen kort ennå.'));
    return;
  }
  const frag = document.createDocumentFragment();
  page.cells.forEach((cell, idx) => {
    if (!cell || (cell.hidden && !edit)) {
      frag.append(h('div', { class: `cell empty${edit ? ' edit-empty' : ''}${moveFrom === idx ? ' move-from' : ''}`, 'data-cell': idx, 'aria-hidden': edit ? null : 'true' },
        edit ? h('span', { class: 'plus' }, '+') : null));
      return;
    }
    const img = h('img', { alt: '', draggable: 'false', loading: 'eager' });
    const res = resolveSymbol(cell, profile);
    const noSymbol = cell.symbol?.src === 'none' || !res;
    if (!noSymbol) symbolUrl(cell, profile).then((u) => { if (u) img.src = u; else img.remove(); });
    const isFolder = cell.action?.type === 'folder';
    const el = h('button', {
      class: `cell${isFolder ? ' folder' : ''}${cell.hidden ? ' is-hidden' : ''}${selectedIdx === idx ? ' selected' : ''}${moveFrom === idx ? ' move-from' : ''}${noSymbol ? ' text-only' : ''}${res?.src === 'photo' ? ' photo' : ''}${cell.person && cell.onDutyDate && edit ? ' on-duty' : ''}`,
      'data-cell': idx, type: 'button', 'aria-label': cell.label,
      style: { '--wc': cellColor(cell) },
    },
    noSymbol ? null : h('span', { class: 'sym' }, img),
    profile.showLabels || noSymbol ? h('span', { class: 'label' }, cell.label) : null,
    edit && cell.hidden ? h('span', { class: 'badge' }, 'Skjult') : null,
    edit && cell.recordingId ? h('span', { class: 'badge rec' }, '🎙') : null,
    isFolder ? h('span', { class: 'folder-tab', 'aria-hidden': 'true' }) : null);
    frag.append(el);
  });
  container.replaceChildren(frag);
}
