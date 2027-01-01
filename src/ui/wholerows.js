// Scrolling lists and the BibTeX preview: shorten the visible area so that its bottom edge falls
// between rows or lines. The space left over stays empty, so the controls after the list do not move.
export function elementRows(selector) {
  return (box) => [...box.querySelectorAll(selector)].map((e) => {
    const r = e.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, height: r.height, heading: e.matches('.stp-g, .th-mh') };
  }).filter((r) => r.height > 0);
}

export function textRows(box) {
  const text = box.textContent || '';
  if (!text) return [];
  const c = getComputedStyle(box);
  const lh = parseFloat(c.lineHeight);
  if (!(lh > 0)) return [];
  const r = box.getBoundingClientRect();
  const start = r.top + (parseFloat(c.borderTopWidth) || 0) + (parseFloat(c.paddingTop) || 0) - box.scrollTop;
  const range = document.createRange();
  range.selectNodeContents(box);
  const lines = new Set();
  for (const q of range.getClientRects()) {
    if (!q.width || !q.height) continue;
    const mid = (q.top + q.bottom) / 2;
    lines.add(Math.max(0, Math.floor((mid - start) / lh)));
  }
  return [...lines].sort((a, b) => a - b).map((i) => ({ top: start + i * lh, bottom: start + (i + 1) * lh, height: lh, heading: false }));
}

const PROPS = ['height', 'maxHeight', 'flex', 'boxSizing', 'marginBottom'];

export function fitWholeRows(box, rows) {
  let frame = 0, timer = 0, dead = false, attached = false;
  const fit = () => {
    if (dead) return;
    if (!box.isConnected) {
      if (attached) destroy();
      return;
    }
    attached = true;
    const saved = box.scrollTop;
    for (const p of PROPS) box.style[p] = '';
    if (!box.getClientRects().length) return;
    box.scrollTop = saved;
    const c = getComputedStyle(box);
    const r = box.getBoundingClientRect();
    const bb = parseFloat(c.borderBottomWidth) || 0;
    const bottom = r.bottom - bb;
    if (box.scrollHeight <= box.clientHeight + 1) return;

    const items = rows(box);
    const i = items.findIndex((it) => it.top < bottom - 0.5 && it.bottom > bottom + 0.5);
    if (i < 0) return;
    let end = items[i].top;
    // a heading whose first row would be left out is not left alone at the bottom
    if (i > 0 && items[i - 1].heading && items.slice(0, i - 1).some((it) => !it.heading && it.top >= r.top - 0.5)) end = items[i - 1].top;
    const top = r.top + (parseFloat(c.borderTopWidth) || 0);
    if (!items.some((it) => !it.heading && it.top >= top - 0.5 && it.bottom <= end + 0.5)) return;

    const height = Math.max(0, end - r.top + bb);
    // keep a little of the gap after the last whole row out of view only when rounding needs it
    const target = Math.ceil(height * 100) / 100;
    const remove = r.height - target;
    if (remove <= 0) return;
    box.style.boxSizing = 'border-box';
    box.style.flex = '0 0 auto';
    box.style.height = target + 'px';
    box.style.maxHeight = target + 'px';
    box.style.marginBottom = ((parseFloat(c.marginBottom) || 0) + remove) + 'px';
    box.scrollTop = saved;
  };
  const schedule = () => {
    if (dead || frame) return;
    frame = requestAnimationFrame(() => { frame = 0; fit(); });
  };
  const parent = box.parentElement;
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
  if (ro) {
    if (parent) {
      ro.observe(parent);
      for (const s of parent.children) if (s !== box) ro.observe(s);
    }
    const main = document.getElementById('main');
    if (main && main !== parent) ro.observe(main);
  }
  const mo = new MutationObserver(schedule);
  mo.observe(box, { childList: true, characterData: true, subtree: true });
  const pane = parent;
  const hidden = new MutationObserver(() => {
    if (!box.isConnected && attached) destroy();
    else schedule();
  });
  if (pane) {
    hidden.observe(pane, { attributes: true, attributeFilter: ['hidden', 'class'] });
    if (pane.parentElement) hidden.observe(pane.parentElement, { childList: true });
  }
  const onScroll = () => {
    clearTimeout(timer);
    timer = setTimeout(schedule, 120);
  };
  box.addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', schedule);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);

  function destroy() {
    dead = true;
    if (frame) cancelAnimationFrame(frame);
    clearTimeout(timer);
    if (ro) ro.disconnect();
    mo.disconnect();
    hidden.disconnect();
    box.removeEventListener('scroll', onScroll);
    removeEventListener('resize', schedule);
  }
  fit();
  schedule();
  return { fit, schedule, destroy };
}
