// Document Jump Pins / Paragraph Bookmarks (Power-user wave 10):
// - Toggle pin on current paragraph (Ctrl+Alt+L)
// - Jump to Pin searchable picker (Ctrl+Alt+Shift+M)
// - Next / Previous Pin navigation (command registry & Alt+Q)
// Zero DOM clutter when a document has no pins; persisted per document in localStorage.

import { mk } from './dom.js';

const PIN_PREFIX = 'rikuy.pins.v1:';
const HEAD_RE = /\\(?:part|chapter|(?:sub){0,2}section|paragraph)\*?\s*(?:\[[^\]]*\])?\s*\{([^{}]{1,120})\}/g;

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function docPinKey(app) {
  const main = (app && app.main) || 'main.tex';
  const src = (app && app.src && app.src(main)) || '';
  const titleM = /\\title\s*\{([^{}]{1,120})\}/.exec(src);
  const secM = /\\(?:chapter|section)\*?\s*\{([^{}]{1,120})\}/.exec(src);
  const anchor = (titleM && titleM[1]) || (secM && secM[1]) || src.slice(0, 160);
  return PIN_PREFIX + main + ':' + hashStr(anchor);
}

export function loadPins(app) {
  try {
    const raw = localStorage.getItem(docPinKey(app));
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x) => x && typeof x.f === 'string' && typeof x.offset === 'number') : [];
  } catch (e) {
    return [];
  }
}

export function savePins(app, pins) {
  try {
    if (!pins || !pins.length) localStorage.removeItem(docPinKey(app));
    else localStorage.setItem(docPinKey(app), JSON.stringify(pins));
  } catch (e) { /* storage unavailable */ }
}

function cleanSnippet(raw) {
  return String(raw || '')
    .replace(/%[^\n]*/g, ' ')
    .replace(/\\(?:begin|end)\s*\{[^{}]*\}/g, ' ')
    .replace(/\\[A-Za-z]+\*?/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 96);
}

function headingBefore(src, offset) {
  let last = '';
  HEAD_RE.lastIndex = 0;
  let m;
  while ((m = HEAD_RE.exec(src))) {
    if (m.index > offset) break;
    last = m[1].replace(/\\[A-Za-z]+\*?|\{|\}/g, '').trim();
  }
  return last;
}

function blockAtCaret(app) {
  const c = app && app.caretNow ? app.caretNow() : null;
  if (!c || c.ghost || !c.f) return null;
  const blocks = (app.renderer && app.renderer.blocks) || [];
  let best = null;
  for (const B of blocks) {
    if (B.f !== c.f) continue;
    if (c.a >= B.s && c.a <= B.e) { best = B; break; }
    if (!best || Math.abs(B.s - c.a) < Math.abs(best.s - c.a)) best = B;
  }
  if (!best) return { f: c.f, s: c.a, e: c.a, el: null };
  const el = best.items && best.items[0] ? best.items[0].el : null;
  return { f: best.f, s: best.s, e: best.e, el, B: best };
}

function resolvePinBlock(app, pin) {
  const blocks = (app && app.renderer && app.renderer.blocks) || [];
  const sameFile = blocks.filter((B) => B.f === pin.f);
  if (!sameFile.length) return null;
  // Exact range match first
  let match = sameFile.find((B) => pin.offset >= B.s && pin.offset <= B.e);
  if (match) return match;
  // Fallback: snippet match if paragraph shifted
  if (pin.snippet) {
    const needle = pin.snippet.slice(0, 32).toLowerCase();
    const byText = sameFile.find((B) => {
      const txt = B.items && B.items[0] && B.items[0].el ? B.items[0].el.textContent : '';
      return txt && txt.toLowerCase().includes(needle);
    });
    if (byText) return byText;
  }
  // Nearest block by offset
  let best = sameFile[0];
  let bestDist = Math.abs(best.s - pin.offset);
  for (const B of sameFile) {
    const d = Math.abs(B.s - pin.offset);
    if (d < bestDist) { best = B; bestDist = d; }
  }
  return best;
}

/**
 * Sync subtle pin indicators onto pinned paragraph blocks ONLY when pins exist.
 * When a document has 0 pins, removes any stale attributes and touches nothing else.
 */
export function syncPinMarkers(app) {
  if (!app || !app.root) return;
  const prev = app.root.querySelectorAll('[data-pinned="1"]');
  const pins = loadPins(app);
  if (!pins.length) {
    for (const el of prev) el.removeAttribute('data-pinned');
    return;
  }
  const want = new Set();
  for (const pin of pins) {
    const B = resolvePinBlock(app, pin);
    const el = B && B.items && B.items[0] ? B.items[0].el : null;
    if (el) want.add(el);
  }
  for (const el of prev) {
    if (!want.has(el)) el.removeAttribute('data-pinned');
  }
  for (const el of want) {
    if (el.getAttribute('data-pinned') !== '1') el.setAttribute('data-pinned', '1');
  }
}

export function toggleParagraphPin(app) {
  const blk = blockAtCaret(app);
  if (!blk) {
    app.toast('Click in a paragraph to pin it.');
    return false;
  }
  const pins = loadPins(app);
  const existingIdx = pins.findIndex((p) => p.f === blk.f && p.offset >= blk.s && p.offset <= blk.e);
  if (existingIdx >= 0) {
    pins.splice(existingIdx, 1);
    savePins(app, pins);
    syncPinMarkers(app);
    app.toast('Removed paragraph pin' + (pins.length ? ' (' + pins.length + ' left)' : '') + '.');
    return true;
  }

  const src = (app.src && app.src(blk.f)) || '';
  const elText = blk.el ? blk.el.textContent.replace(/\u200B/g, '').trim().slice(0, 96) : '';
  const snippet = elText || cleanSnippet(src.slice(blk.s, blk.e)) || '(paragraph)';
  const heading = headingBefore(src, blk.s) || blk.f;
  const pin = {
    id: 'pin-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
    f: blk.f,
    offset: blk.s,
    snippet,
    heading,
    createdAt: Date.now(),
  };
  pins.push(pin);
  pins.sort((a, b) => (a.f === b.f ? a.offset - b.offset : a.f.localeCompare(b.f)));
  savePins(app, pins);
  syncPinMarkers(app);
  app.toast('Pinned paragraph (' + pins.length + ' total).');
  return true;
}

export function jumpToPin(app, pin) {
  if (!pin || app.files.get(pin.f) == null) return false;
  const B = resolvePinBlock(app, pin);
  const target = B ? B.s : pin.offset;
  if (app.jumpHistory && typeof app.jumpHistory.record === 'function') {
    app.jumpHistory.record();
  }
  app.goTo(pin.f, target);
  if (app.restoreCaret) app.restoreCaret({ f: pin.f, p: target, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
  if (app.root) app.root.focus({ preventScroll: true });
  return true;
}

export function stepPin(app, dir) {
  const pins = loadPins(app);
  if (!pins.length) {
    app.toast('No pinned paragraphs yet. Press Ctrl+Alt+L to pin the current paragraph.');
    return false;
  }
  const blk = blockAtCaret(app);
  const c = app.caretNow ? app.caretNow() : null;
  const curF = (blk && blk.f) || (c && c.f) || null;
  const curS = blk ? blk.s : (c ? c.a : 0);
  const curE = blk ? blk.e : (c ? c.a : 0);
  const sorted = [...pins].sort((a, b) => (a.f === b.f ? a.offset - b.offset : a.f.localeCompare(b.f)));
  let target = null;
  if (curF) {
    if (dir > 0) {
      target = sorted.find((p) => p.f > curF || (p.f === curF && p.offset > curE)) || sorted[0];
    } else {
      for (let i = sorted.length - 1; i >= 0; i--) {
        const p = sorted[i];
        if (p.f < curF || (p.f === curF && p.offset < curS)) { target = p; break; }
      }
      if (!target) target = sorted[sorted.length - 1];
    }
  } else {
    target = dir > 0 ? sorted[0] : sorted[sorted.length - 1];
  }
  return jumpToPin(app, target);
}

export function openPinPicker(app) {
  const existing = document.querySelector('.pop-pin');
  if (existing) {
    const q = existing.querySelector('#pin-q');
    if (q) { q.focus(); q.select(); }
    return;
  }

  const back = app.caretNow ? app.caretNow() : null;
  const kept = back && !back.ghost && back.f != null
    ? (back.collapsed ? { f: back.f, p: back.a, bias: 1 } : { f: back.f, p: back.a, selA: back.a, selB: back.b })
    : null;

  const W = Math.min(480, window.innerWidth - 16);
  const p = app.makePop(null, 'pop-pin', 'Jump to Paragraph Pin');
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 70, bottom: 70, width: W, height: 0 };
  app.pop.returnCaret = kept;

  const inp = mk('input');
  inp.type = 'text';
  inp.id = 'pin-q';
  inp.placeholder = 'Filter pinned paragraphs by heading or text…';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Filter pinned paragraphs');

  const list = mk('div', 'pin-list');
  list.id = 'pin-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Pinned paragraphs');
  inp.setAttribute('role', 'combobox');
  inp.setAttribute('aria-controls', list.id);
  inp.setAttribute('aria-expanded', 'true');
  inp.setAttribute('aria-autocomplete', 'list');

  const bar = mk('div', 'pin-bar');
  const hint = mk('span', 'pin-hint', 'Enter jumps · Ctrl+Alt+L pins current paragraph · Esc closes');
  const clearAll = mk('button', 'pin-clear-all', 'Clear all');
  clearAll.type = 'button';
  clearAll.addEventListener('click', () => {
    savePins(app, []);
    syncPinMarkers(app);
    draw();
    app.toast('Cleared all paragraph pins.');
  });
  bar.append(hint, clearAll);

  const live = mk('div', 'sr');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');

  p.append(inp, list, bar, live);

  let rows = [];
  let hi = 0;

  const go = (pin) => {
    if (!pin) return;
    app.closePop(false);
    jumpToPin(app, pin);
  };

  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    const allPins = loadPins(app);
    clearAll.hidden = allPins.length === 0;
    rows = allPins.filter((pin) => {
      if (!q) return true;
      const hay = ((pin.heading || '') + ' ' + (pin.snippet || '') + ' ' + pin.f).toLowerCase();
      return q.split(/\s+/).filter(Boolean).every((tok) => hay.includes(tok));
    });

    if (hi >= rows.length) hi = Math.max(0, rows.length - 1);
    list.replaceChildren();

    rows.forEach((pin, i) => {
      const row = mk('div', 'pin-item' + (i === hi ? ' on' : ''));
      row.id = 'pin-opt-' + i;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', i === hi ? 'true' : 'false');
      row.dataset.pinId = pin.id;

      const body = mk('div', 'pin-body');
      const head = mk('div', 'pin-head', pin.heading || pin.f);
      const snip = mk('div', 'pin-snip', pin.snippet || '(paragraph)');
      body.append(head, snip);

      const rm = mk('button', 'pin-rm', '×');
      rm.type = 'button';
      rm.setAttribute('aria-label', 'Remove pin');
      rm.title = 'Remove this pin';
      rm.addEventListener('mousedown', (e) => e.preventDefault());
      rm.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = loadPins(app).filter((x) => x.id !== pin.id);
        savePins(app, next);
        syncPinMarkers(app);
        draw();
      });

      row.append(body, rm);
      row.addEventListener('mousedown', (e) => e.preventDefault());
      row.addEventListener('click', () => go(pin));
      list.append(row);
    });

    if (!rows.length) {
      list.append(mk('div', 'pin-none', allPins.length
        ? 'No pinned paragraph matches that filter.'
        : 'No pinned paragraphs yet. Press Ctrl+Alt+L to pin the current paragraph.'));
    }

    if (rows[hi]) {
      inp.setAttribute('aria-activedescendant', 'pin-opt-' + hi);
      const el = list.children[hi];
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    } else {
      inp.removeAttribute('aria-activedescendant');
    }

    live.textContent = rows.length + ' pin' + (rows.length === 1 ? '' : 's');
  };

  inp.addEventListener('input', () => { hi = 0; draw(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (rows.length) { hi = (hi + 1) % rows.length; draw(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (rows.length) { hi = (hi - 1 + rows.length) % rows.length; draw(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (rows[hi]) go(rows[hi]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      app.closePop(false);
    }
  });

  app.positionPop();
  draw();
  inp.focus();
}
