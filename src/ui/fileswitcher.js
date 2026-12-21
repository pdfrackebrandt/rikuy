// Quick Switch File (power-user wave 5): the project's files by a few letters, the ones opened
// last first (most recently used), each with its path and a badge of its kind. Ctrl+Alt+Shift+P,
// or Quick Switch File in the Search box (Alt+Q). Arrows move, Enter opens the file (on the page
// where it is drawn, else in the source pane), Esc closes and puts the caret back.

import { mk } from './dom.js';

const MRU_MAX = 30;

// how well the query's letters stand in the path: 4 the file name's start, 3 inside the name,
// 2 inside the path, 1 in order through the path, 0 not there
export function switchScore(q, path) {
  const n = path.toLowerCase(), base = n.split('/').pop(), w = q.toLowerCase().replace(/\s+/g, '');
  if (!w) return 1;
  if (base.startsWith(w)) return 4;
  if (base.includes(w)) return 3;
  if (n.includes(w)) return 2;
  let k = 0;
  for (const ch of n) if (ch === w[k] && ++k === w.length) return 1;
  return 0;
}

export function fileKind(f) {
  const m = /\.([A-Za-z0-9]+)$/.exec(f);
  const ext = m ? m[1].toLowerCase() : '';
  if (/^(tex|ltx|dtx)$/.test(ext)) return 'TEX';
  if (ext === 'bib') return 'BIB';
  if (/^(cls|clo)$/.test(ext)) return 'CLS';
  if (/^(sty|bst|def|cfg)$/.test(ext)) return 'STY';
  if (/^(png|jpe?g|gif|svg|pdf|eps|webp)$/.test(ext)) return 'FIG';
  return ext ? ext.toUpperCase().slice(0, 4) : 'FILE';
}

export function noteFileUsed(app, f) {
  if (!f) return;
  const m = (app.fileMru || []).filter((x) => x !== f);
  m.unshift(f);
  app.fileMru = m.slice(0, MRU_MAX);
}

export function projectFiles(app) {
  const out = new Set();
  for (const f of app.files ? app.files.keys() : []) out.add(f);
  for (const f of app.assets ? app.assets.keys() : []) out.add(f);
  for (const f of app.assetBlobs ? app.assetBlobs.keys() : []) out.add(f);
  return [...out];
}

export function openFileSwitcher(app) {
  const back = app.caretNow();
  const here = back && !back.ghost && back.f != null ? back.f : app.main;
  if (here && !(app.fileMru || []).includes(here)) noteFileUsed(app, here);
  const p = app.makePop(null, 'pop-fs', 'Quick Switch File');
  const W = 460;
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 70, bottom: 70, width: W, height: 0 };
  const kept = back && !back.ghost && back.f != null ? (back.collapsed ? { f: back.f, p: back.a, bias: 1 } : { f: back.f, p: back.a, selA: back.a, selB: back.b }) : null;
  app.pop.returnCaret = kept;
  const inp = mk('input');
  inp.type = 'text'; inp.id = 'fs-q'; inp.placeholder = 'A file\'s name'; inp.autocomplete = 'off'; inp.spellcheck = false;
  inp.setAttribute('aria-label', 'File name');
  const list = mk('div', 'fs-list');
  list.id = 'fs-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Files of the project');
  inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-controls', list.id); inp.setAttribute('aria-expanded', 'true'); inp.setAttribute('aria-autocomplete', 'list');
  const live = mk('div', 'sr');
  live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
  p.append(inp, list, live);
  const onPage = (f) => app.renderer && app.renderer.blocks.find((B) => B.f === f && B.e > B.s);
  let rows = [], hi = 0;

  const go = async (r) => {
    if (!r) return;
    app.closePop(true);
    noteFileUsed(app, r.f);
    const B = onPage(r.f);
    if (B) {
      app.restoreCaret({ f: r.f, p: B.s, bias: 1 }, true);
      app.goTo(r.f, B.s);
      app.root.focus({ preventScroll: true });
      return;
    }
    if (fileKind(r.f) === 'FIG') {
      if (app.toggleSource) await app.toggleSource(true);
      if (app.showSrcFile) app.showSrcFile(r.f);
      return;
    }
    await app.toggleSource(true);
    if (app.showSrcFile) app.showSrcFile(r.f);
    if (app.cm) { app.cm.focus(); app.cm.setCursor({ line: 0, ch: 0 }); }
  };

  const draw = () => {
    const q = inp.value.trim();
    const mru = app.fileMru || [];
    const rank = (f) => { const i = mru.indexOf(f); return i < 0 ? MRU_MAX + 1 : i; };
    rows = projectFiles(app).map((f) => ({ f, s: switchScore(q, f) })).filter((x) => x.s > 0)
      .sort((a, b) => (q ? b.s - a.s : 0) || rank(a.f) - rank(b.f) || (a.f === app.main ? -1 : b.f === app.main ? 1 : a.f.localeCompare(b.f)));
    hi = Math.min(hi, Math.max(0, rows.length - 1));
    list.replaceChildren();
    rows.forEach((r, i) => {
      const b = mk('div', 'fs-item' + (i === hi ? ' on' : ''));
      b.id = 'fs-' + i;
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', i === hi ? 'true' : 'false');
      b.dataset.file = r.f;
      const kind = fileKind(r.f);
      const badge = mk('span', 'fs-badge fs-' + kind.toLowerCase(), kind);
      badge.setAttribute('aria-hidden', 'true');
      const dir = r.f.includes('/') ? r.f.slice(0, r.f.lastIndexOf('/') + 1) : '';
      const name = mk('span', 'fs-path');
      if (dir) name.append(mk('span', 'fs-dir', dir));
      name.append(mk('span', 'fs-name', r.f.slice(dir.length)));
      const where = mk('span', 'fs-where', r.f === app.main ? 'main file' : r.f === here ? 'current' : onPage(r.f) ? 'on the page' : kind === 'FIG' ? 'figure' : 'source');
      b.append(badge, name, where);
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => go(r));
      list.append(b);
    });
    if (!rows.length) list.append(mk('div', 'fs-none', 'No file of this project by that name.'));
    if (rows[hi]) inp.setAttribute('aria-activedescendant', 'fs-' + hi); else inp.removeAttribute('aria-activedescendant');
    live.textContent = rows.length === 1 ? '1 file' : rows.length + ' files';
  };
  inp.addEventListener('input', () => { hi = 0; draw(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (rows.length) hi = (hi + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      draw();
      const o = list.querySelector('.fs-item.on');
      if (o) o.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') { e.preventDefault(); go(rows[hi]); }
    else if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      app.closePop(true);
      if (kept && app.files.get(kept.f) != null) { app.restoreCaret(kept, true); app.scrollToCaret(); }
      else app.root.focus({ preventScroll: true });
    }
  });
  draw();
  app.positionPop();
  inp.focus();
  return true;
}
