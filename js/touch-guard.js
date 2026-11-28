// Berøringsvern: holdetid, aktiver ved slipp, pause etter valg, ignorer flere fingre.
// Ingen sveip/bla: hele flaten har touch-action: none.
export const DEFAULT_TOUCH = {
  holdMs: 0, onRelease: false, repeatMs: 300, ignoreMulti: true, highlight: 'kontur', clickSound: false,
};

export function attachTouchGuard(root, { getSettings, onActivate, selector = '[data-cell]' }) {
  const active = new Map(); // pointerId -> state
  let lastActivation = 0;
  let multiBlocked = false;

  const clearState = (st) => {
    clearTimeout(st.timer);
    st.el.classList.remove('pressing', 'holding');
    st.el.style.removeProperty('--hold-ms');
  };

  const activate = (st) => {
    const s = getSettings();
    const now = performance.now();
    if (now - lastActivation < (s.repeatMs || 0)) { st.el.classList.add('ignored'); setTimeout(() => st.el.classList.remove('ignored'), 250); return; }
    lastActivation = now;
    st.fired = true;
    st.el.classList.add('activated');
    setTimeout(() => st.el.classList.remove('activated'), 220);
    onActivate(st.el);
  };

  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest(selector);
    const s = getSettings();
    if (active.size >= 1 && s.ignoreMulti) {
      // Flere fingre: avbryt alt til alle fingre er løftet
      multiBlocked = true;
      for (const st of active.values()) clearState(st);
      active.clear();
      return;
    }
    if (!el || el.classList.contains('empty')) return;
    e.preventDefault();
    try { root.setPointerCapture?.(e.pointerId); } catch { /* */ }
    const st = { el, start: performance.now(), fired: false, timer: null };
    active.set(e.pointerId, st);
    if (multiBlocked) return;
    el.classList.add('pressing');
    if (s.holdMs > 0) {
      el.style.setProperty('--hold-ms', `${s.holdMs}ms`);
      el.classList.add('holding');
    }
    if (!s.onRelease) {
      if (s.holdMs > 0) st.timer = setTimeout(() => { if (active.get(e.pointerId) === st && !multiBlocked) activate(st); }, s.holdMs);
      else activate(st);
    }
  });

  const end = (e, cancelled) => {
    const st = active.get(e.pointerId);
    active.delete(e.pointerId);
    if (active.size === 0) setTimeout(() => { if (active.size === 0) multiBlocked = false; }, 0);
    if (!st) return;
    clearState(st);
    if (cancelled || multiBlocked) return;
    const s = getSettings();
    if (s.onRelease && !st.fired) {
      const held = performance.now() - st.start;
      const under = document.elementFromPoint(e.clientX, e.clientY)?.closest(selector);
      if (held >= (s.holdMs || 0) && under === st.el) activate(st);
    }
  };
  root.addEventListener('pointerup', (e) => end(e, false));
  root.addEventListener('pointercancel', (e) => end(e, true));
  root.addEventListener('contextmenu', (e) => e.preventDefault());
}
