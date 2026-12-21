// Power-user UI/UX wave 19: the dialogs and actions behind the Tell Me commands.
//   - Format & Clean BibTeX modal (stats, Format All, duplicates, unused, sorting)
//   - Matrix / Cases builder popover
//   - Manuscript Review Mode toggle
//   - Copy All Equations / Copy All Theorems & Claims as LaTeX

import { mk } from './dom.js';
import { preambleEnd, packages, usePackages, stripComments } from '../preamble.js';
import { lineNumbers, lineNumberEdits, stepEdits } from '../pagesrc.js';
import { docSpacing, docSpacingEdits } from '../parasrc.js';
import { scanBibItems, formatBib, sortBib, analyzeBib, removeItemsEdits } from '../bibclean.js';
import { scanMathSpans, DISPLAY_ENVS } from '../mathpower.js';
import { maskComments } from '../mathdelims.js';
import { MATRIX_ENVS, matrixText } from '../mathpower.js';

// ---- shared helpers -----------------------------------------------------------------------------

// The caret, from the source pane when it has the focus, else from the page.
export function activeCursor(app, at) {
  const act = typeof document !== 'undefined' ? document.activeElement : null;
  if (act && act.closest && act.closest('#srcpane') && app.cm) {
    const doc = app.cm.getDoc();
    const f = app.srcFile || app.main;
    const from = doc.indexFromPos(doc.getCursor('from'));
    const to = doc.indexFromPos(doc.getCursor('to'));
    return { f, a: Math.min(from, to), b: Math.max(from, to), fromSource: true };
  }
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return null;
  return { f: c.f, a: Math.min(c.a, c.b), b: Math.max(c.a, c.b), collapsed: c.collapsed, fromSource: false };
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b };
}

export function commitCursorEdits(app, cur, rawEdits, kind, caretPos) {
  const edits = rawEdits.map((ed) => ({ f: cur.f, s: ed.s, e: ed.e, t: ed.t }));
  const nextPos = caretPos != null ? caretPos : cur.a;
  const nextCaret = cur.fromSource ? null : { f: cur.f, p: nextPos, bias: 1 };
  app.closeGroup();
  app.commit(edits, nextCaret, kind);
  app.closeGroup();
  if (cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(nextPos, doc.getValue().length)));
    app.cm.focus();
  }
}

function centerPop(app, p, width) {
  if (!app.pop || app.pop.el !== p) return;
  const vw = typeof innerWidth !== 'undefined' ? innerWidth : 1024;
  const w = Math.min(width, vw - 24);
  const l = Math.max(12, Math.round((vw - w) / 2));
  app.pop.rect = { left: l, top: 72, right: l + w, bottom: 92 };
}

function applyEdits(src, edits) {
  let s = src;
  for (const e of [...edits].sort((a, b) => b.s - a.s || b.e - a.e)) s = s.slice(0, e.s) + e.t + s.slice(e.e);
  return s;
}

// ---- BibTeX -------------------------------------------------------------------------------------

export function bibFilesOf(app) {
  return [...app.files.keys()].filter((f) => /\.bib$/i.test(f) && typeof app.files.get(f) === 'string').sort();
}
function texSourcesOf(app) {
  return [...app.files.entries()].filter(([f, t]) => /\.(tex|sty|cls|ltx)$/i.test(f) && typeof t === 'string').map(([, t]) => t);
}

function commitBib(app, f, text, kind) {
  const cur = app.src(f) || '';
  if (cur === text) return false;
  // one replacement of the changed middle keeps the edit small
  let s = 0;
  while (s < cur.length && s < text.length && cur[s] === text[s]) s++;
  let e1 = cur.length, e2 = text.length;
  while (e1 > s && e2 > s && cur[e1 - 1] === text[e2 - 1]) { e1--; e2--; }
  app.closeGroup();
  app.commit([{ f, s, e: e1, t: text.slice(s, e2) }], null, kind);
  app.closeGroup();
  return true;
}

export function sortBibFile(app, by, dir = 'asc') {
  const files = bibFilesOf(app);
  if (!files.length) { app.toast('No .bib file in this project.'); return false; }
  const edits = [];
  let count = 0;
  for (const f of files) {
    const src = app.src(f) || '';
    const next = sortBib(src, by, dir);
    count += scanBibItems(src).filter((x) => x.kind === 'entry').length;
    if (next === src) continue;
    let s = 0;
    while (s < src.length && s < next.length && src[s] === next[s]) s++;
    let e1 = src.length, e2 = next.length;
    while (e1 > s && e2 > s && src[e1 - 1] === next[e2 - 1]) { e1--; e2--; }
    edits.push({ f, s, e: e1, t: next.slice(s, e2) });
  }
  if (!count) { app.toast('The .bib ' + (files.length === 1 ? 'file has' : 'files have') + ' no entries to sort.'); return false; }
  if (!edits.length) { app.toast('BibTeX entries are already sorted by ' + by + '.'); return false; }
  app.closeGroup();
  app.commit(edits, null, 'bib-sort');
  app.closeGroup();
  const label = { key: 'citation key', author: 'author', year: 'year' }[by] || by;
  app.toast('Sorted ' + count + ' BibTeX ' + (count === 1 ? 'entry' : 'entries') + ' by ' + label + (dir === 'desc' ? ' (descending).' : '.'));
  return true;
}

export function removeUnusedBib(app) {
  const files = bibFilesOf(app);
  if (!files.length) { app.toast('No .bib file in this project.'); return false; }
  const a = analyzeBib(files.map((f) => ({ name: f, src: app.src(f) || '' })), texSourcesOf(app));
  if (!a.total) { app.toast('The .bib ' + (files.length === 1 ? 'file is' : 'files are') + ' empty.'); return false; }
  if (a.nociteAll) { app.toast('\\nocite{*} cites every entry: nothing is unused.'); return false; }
  if (!a.unused.length) { app.toast('Every BibTeX entry is cited: nothing unused to remove.'); return false; }
  const edits = [];
  for (const f of files) {
    const mine = a.unused.filter((e) => e.file === f);
    if (!mine.length) continue;
    for (const ed of removeItemsEdits(app.src(f) || '', mine)) edits.push({ f, ...ed });
  }
  app.closeGroup();
  app.commit(edits, null, 'bib-clean');
  app.closeGroup();
  const n = a.unused.length;
  app.toast('Removed ' + n + ' unused BibTeX ' + (n === 1 ? 'entry' : 'entries') + '.');
  return true;
}

export function openBibCleaner(app) {
  if (!app || !app.files) return false;
  const kept = keptCaret(app);
  const files = bibFilesOf(app);
  const p = app.makePop(null, 'pop-bibclean', 'Format & Clean BibTeX');
  if (!p) return false;
  centerPop(app, p, 640);
  if (app.pop) app.pop.returnCaret = kept;

  if (!files.length) {
    const empty = mk('div', 'bc-empty', 'No .bib file in this project. Add a bibliography file (for example refs.bib) to format and clean it.');
    empty.setAttribute('role', 'status');
    p.append(empty);
    const close = mk('button', 'bc-btn', 'Close');
    close.type = 'button';
    close.addEventListener('click', () => app.closePop());
    p.append(close);
    app.positionPop();
    app.toast('No .bib file in this project.');
    return true;
  }

  let file = files.includes(app.srcFile) ? app.srcFile : files[0];
  let tab = 'overview';
  const checked = new Set();

  const bar = mk('div', 'bc-bar');
  if (files.length > 1) {
    const sel = mk('select', 'bc-file');
    sel.setAttribute('aria-label', 'Bibliography file');
    for (const f of files) { const o = mk('option', '', f); o.value = f; sel.append(o); }
    sel.value = file;
    sel.addEventListener('change', () => { file = sel.value; checked.clear(); render(); });
    bar.append(sel);
  } else bar.append(mk('span', 'bc-fname mono', file));
  p.append(bar);

  const stats = mk('div', 'bc-stats');
  stats.setAttribute('role', 'status');
  p.append(stats);

  const tabs = mk('div', 'bc-tabs');
  tabs.setAttribute('role', 'tablist');
  const tabBtns = {};
  for (const [id, label] of [['overview', 'Format & Sort'], ['dups', 'Duplicates'], ['unused', 'Unused']]) {
    const b = mk('button', 'bc-tab', label);
    b.type = 'button';
    b.id = 'bc-tab-' + id;
    b.setAttribute('role', 'tab');
    b.dataset.tab = id;
    b.addEventListener('click', () => { tab = id; render(); });
    tabBtns[id] = b;
    tabs.append(b);
  }
  p.append(tabs);

  const body = mk('div', 'bc-body');
  p.append(body);
  const foot = mk('div', 'bc-foot', 'Every change is one Undo step · Esc closes');
  p.append(foot);

  const state = () => {
    const src = app.src(file) || '';
    const a = analyzeBib([{ name: file, src }], texSourcesOf(app));
    return { src, a };
  };

  const jump = (entry) => {
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    Promise.resolve(app.reveal(entry.file, entry.s, true)).then(() => {
      if (app.cm) {
        const doc = app.cm.getDoc();
        doc.setSelection(doc.posFromIndex(entry.s), doc.posFromIndex(entry.e));
        app.cm.focus();
      }
    });
  };

  const removeEntries = (entries, what) => {
    if (!entries.length) return;
    const src = app.src(file) || '';
    const next = applyEdits(src, removeItemsEdits(src, entries));
    commitBib(app, file, next, 'bib-clean');
    app.toast('Removed ' + entries.length + ' ' + what + ' BibTeX ' + (entries.length === 1 ? 'entry' : 'entries') + '.');
    render();
  };

  const entryRow = (e, extra) => {
    const row = mk('div', 'bc-row');
    row.append(mk('span', 'bc-key mono', e.key));
    row.append(mk('span', 'bc-meta', '@' + e.type + ' · line ' + e.line + (e.title ? ' · ' + e.title.slice(0, 60) : '')));
    const acts = mk('span', 'bc-acts');
    const j = mk('button', 'bc-btn', 'Jump');
    j.type = 'button';
    j.setAttribute('aria-label', 'Jump to entry ' + e.key);
    j.addEventListener('click', () => jump(e));
    acts.append(j);
    if (extra) acts.append(extra);
    row.append(acts);
    return row;
  };

  const render = () => {
    const { src, a } = state();
    stats.textContent = '';
    const dupCount = a.dupKeys.reduce((n, g) => n + g.length - 1, 0);
    const nearCount = a.near.reduce((n, g) => n + g.entries.length - 1, 0);
    for (const [label, n, id] of [['entries', a.total, 'total'], ['duplicate keys', dupCount, 'dup'], ['near-duplicates', nearCount, 'near'], ['unused', a.unused.length, 'unused']]) {
      const s = mk('span', 'bc-stat');
      s.dataset.stat = id;
      s.append(mk('b', '', String(n)), document.createTextNode(' ' + label));
      stats.append(s);
    }
    tabBtns.dups.textContent = 'Duplicates (' + (dupCount + nearCount) + ')';
    tabBtns.unused.textContent = 'Unused (' + a.unused.length + ')';
    for (const [id, b] of Object.entries(tabBtns)) {
      b.setAttribute('aria-selected', id === tab ? 'true' : 'false');
      b.classList.toggle('on', id === tab);
    }
    body.textContent = '';
    if (!a.total) {
      const e = mk('div', 'bc-empty', src.trim() ? 'No BibTeX entries found in ' + file + '.' : file + ' is empty.');
      e.setAttribute('role', 'status');
      body.append(e);
      return;
    }
    if (tab === 'overview') {
      const fmt = mk('button', 'bc-btn bc-pri', 'Format All');
      fmt.type = 'button';
      fmt.id = 'bc-format';
      fmt.title = 'Normalize indentation, field order, braces and trailing whitespace';
      fmt.addEventListener('click', () => {
        const cur = app.src(file) || '';
        const next = formatBib(cur);
        if (!commitBib(app, file, next, 'bib-format')) app.toast(file + ' is already formatted.');
        else app.toast('Formatted ' + file + '.');
        render();
      });
      body.append(fmt);

      const sortRow = mk('div', 'bc-sort');
      sortRow.append(mk('span', 'bc-label', 'Sort by'));
      const by = mk('select', 'bc-sort-by');
      by.id = 'bc-sort-by';
      by.setAttribute('aria-label', 'Sort entries by');
      for (const [v, l] of [['key', 'Citation key'], ['author', 'Author surname'], ['year', 'Year']]) { const o = mk('option', '', l); o.value = v; by.append(o); }
      const dir = mk('select', 'bc-sort-dir');
      dir.id = 'bc-sort-dir';
      dir.setAttribute('aria-label', 'Sort direction');
      for (const [v, l] of [['asc', 'Ascending'], ['desc', 'Descending']]) { const o = mk('option', '', l); o.value = v; dir.append(o); }
      const go = mk('button', 'bc-btn', 'Sort');
      go.type = 'button';
      go.id = 'bc-sort';
      go.addEventListener('click', () => {
        const cur = app.src(file) || '';
        const next = sortBib(cur, by.value, dir.value);
        if (!commitBib(app, file, next, 'bib-sort')) app.toast('Entries are already in that order.');
        else app.toast('Sorted ' + file + ' by ' + { key: 'citation key', author: 'author', year: 'year' }[by.value] + (dir.value === 'desc' ? ' (descending).' : '.'));
        render();
      });
      sortRow.append(by, dir, go);
      body.append(sortRow);
    } else if (tab === 'dups') {
      if (!a.dupKeys.length && !a.near.length) {
        body.append(mk('div', 'bc-empty', 'No duplicate keys or near-duplicate entries.'));
        return;
      }
      for (const g of a.dupKeys) {
        const sec = mk('div', 'bc-group');
        sec.append(mk('div', 'bc-gh', 'Duplicate key "' + g[0].key + '" (' + g.length + ' entries)'));
        g.forEach((e, k) => {
          let rm = null;
          if (k > 0) {
            rm = mk('button', 'bc-btn', 'Remove Duplicate');
            rm.type = 'button';
            rm.setAttribute('aria-label', 'Remove duplicate entry ' + e.key + ' at line ' + e.line);
            rm.addEventListener('click', () => removeEntries([e], 'duplicate'));
          }
          sec.append(entryRow(e, rm));
        });
        body.append(sec);
      }
      for (const g of a.near) {
        const sec = mk('div', 'bc-group');
        sec.append(mk('div', 'bc-gh', 'Near-duplicates: ' + g.why));
        g.entries.forEach((e, k) => {
          let rm = null;
          if (k > 0) {
            rm = mk('button', 'bc-btn', 'Remove Duplicate');
            rm.type = 'button';
            rm.setAttribute('aria-label', 'Remove near-duplicate entry ' + e.key + ' at line ' + e.line);
            rm.addEventListener('click', () => removeEntries([e], 'near-duplicate'));
          }
          sec.append(entryRow(e, rm));
        });
        body.append(sec);
      }
    } else {
      if (a.nociteAll) { body.append(mk('div', 'bc-empty', '\\nocite{*} cites every entry, so none is unused.')); return; }
      if (!a.unused.length) { body.append(mk('div', 'bc-empty', 'Every entry is cited.')); return; }
      const top = mk('div', 'bc-sort');
      const rmSel = mk('button', 'bc-btn', 'Remove Selected');
      rmSel.type = 'button';
      rmSel.id = 'bc-rm-selected';
      const rmAll = mk('button', 'bc-btn bc-pri', 'Remove All Unused');
      rmAll.type = 'button';
      rmAll.id = 'bc-rm-unused';
      rmAll.addEventListener('click', () => removeEntries(a.unused, 'unused'));
      rmSel.addEventListener('click', () => removeEntries(a.unused.filter((e) => checked.has(e.s)), 'unused'));
      top.append(rmAll, rmSel);
      body.append(top);
      const syncSel = () => { rmSel.disabled = !a.unused.some((e) => checked.has(e.s)); };
      for (const e of a.unused) {
        const cb = mk('input', 'bc-check');
        cb.type = 'checkbox';
        cb.checked = checked.has(e.s);
        cb.setAttribute('aria-label', 'Select unused entry ' + e.key);
        cb.addEventListener('change', () => { if (cb.checked) checked.add(e.s); else checked.delete(e.s); syncSel(); });
        const row = entryRow(e, null);
        row.prepend(cb);
        body.append(row);
      }
      syncSel();
    }
  };

  render();
  app.positionPop();
  return true;
}

// ---- Matrix builder -----------------------------------------------------------------------------

export function openMatrixBuilder(app, at) {
  const cur = activeCursor(app, at);
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-matrix', 'Insert Matrix or Cases');
  if (!p) return false;
  centerPop(app, p, 380);
  if (app.pop) app.pop.returnCaret = kept;

  const grid = mk('div', 'mx-form');
  const envSel = mk('select', 'mx-env');
  envSel.id = 'mx-env';
  envSel.setAttribute('aria-label', 'Environment');
  for (const e of MATRIX_ENVS) { const o = mk('option', '', e); o.value = e; envSel.append(o); }
  const rows = mk('input', 'mx-rows');
  rows.type = 'number'; rows.min = '1'; rows.max = '20'; rows.value = '2'; rows.id = 'mx-rows';
  rows.setAttribute('aria-label', 'Rows');
  const cols = mk('input', 'mx-cols');
  cols.type = 'number'; cols.min = '1'; cols.max = '20'; cols.value = '2'; cols.id = 'mx-cols';
  cols.setAttribute('aria-label', 'Columns');
  const lab = (t, el) => { const l = mk('label', 'mx-lab', t); l.append(el); return l; };
  grid.append(lab('Environment ', envSel), lab('Rows ', rows), lab('Columns ', cols));
  p.append(grid);

  const presets = mk('div', 'mx-presets');
  presets.setAttribute('role', 'group');
  presets.setAttribute('aria-label', 'Size presets');
  for (const [r, c] of [[2, 2], [3, 3], [2, 3], [3, 2]]) {
    const b = mk('button', 'bc-btn mx-preset', r + '×' + c);
    b.type = 'button';
    b.dataset.size = r + 'x' + c;
    b.addEventListener('click', () => { rows.value = String(r); cols.value = String(c); preview(); });
    presets.append(b);
  }
  p.append(presets);

  const pre = mk('pre', 'mx-preview mono');
  pre.setAttribute('aria-label', 'Preview');
  p.append(pre);

  const acts = mk('div', 'mx-acts');
  const ins = mk('button', 'bc-btn bc-pri', 'Insert');
  ins.type = 'button';
  ins.id = 'mx-insert';
  const cancel = mk('button', 'bc-btn', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', () => app.closePop());
  acts.append(ins, cancel);
  p.append(acts);

  const clamp = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.max(1, Math.min(20, n)) : d; };
  const preview = () => { pre.textContent = matrixText(envSel.value, clamp(rows.value, 2), clamp(cols.value, 2)); };
  for (const el of [envSel, rows, cols]) el.addEventListener('input', preview);
  preview();

  const insert = () => {
    const text = matrixText(envSel.value, clamp(rows.value, 2), clamp(cols.value, 2));
    // (where the source pane had the focus, the caret read before the dialog took it)
    const fromSrc = !!(cur && cur.fromSource);
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    {
      const f = cur ? cur.f : (app.cur || app.main);
      const src = app.src(f) || '';
      let pos;
      if (cur) pos = cur.b;
      else { const e = src.lastIndexOf('\\end{document}'); pos = e >= 0 ? e : src.length; }
      const before = pos > 0 && src[pos - 1] !== '\n' ? '\n' : '';
      const after = src[pos] && src[pos] !== '\n' ? '\n' : '';
      const t = before + text + after;
      app.closeGroup();
      app.commit([{ f, s: pos, e: pos, t }], { f, p: pos + before.length + text.length, bias: 1 }, 'insert-matrix');
      app.closeGroup();
      if (fromSrc && app.cm) {
        const doc = app.cm.getDoc();
        doc.setCursor(doc.posFromIndex(pos + before.length + text.length));
        app.cm.focus();
      }
    }
    app.toast('Inserted ' + envSel.value + ' (' + clamp(rows.value, 2) + '×' + clamp(cols.value, 2) + ').');
  };
  ins.addEventListener('click', insert);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target !== cancel) { e.preventDefault(); insert(); }
  });
  app.positionPop();
  requestAnimationFrame(() => envSel.focus());
  return true;
}

// ---- Manuscript Review Mode ---------------------------------------------------------------------

function reviewState(src) {
  const end = preambleEnd(src);
  if (end < 0) return null;
  const sp = docSpacing(src, {});
  const dbl = !!(sp && sp.v && sp.v.lines === 2);
  const ln = lineNumbers(src, {});
  return { end, dbl, lines: !!(ln && ln.on), sp };
}

export function manuscriptReviewOn(app) {
  const src = app.src(app.main);
  if (typeof src !== 'string') return false;
  const st = reviewState(src);
  return !!(st && st.dbl && st.lines);
}

function dropPackageEdits(src, name, end) {
  const out = [];
  for (const p of packages(src, end)) {
    const hit = p.names.find((n) => n.name === name);
    if (!hit) continue;
    if (p.names.length === 1) {
      // the whole line, when the package stands alone on it
      const ls = p.line[0], le = p.line[1];
      if (!/\S/.test(src.slice(ls, p.s)) && !stripComments(src.slice(p.e, le)).trim()) out.push({ s: ls, e: le, t: '' });
      else out.push({ s: p.s, e: p.e, t: '' });
    } else {
      const k = p.names.indexOf(hit);
      if (k < p.names.length - 1) out.push({ s: hit.s, e: p.names[k + 1].s, t: '' });
      else out.push({ s: p.names[k - 1].e, e: hit.e, t: '' });
    }
  }
  return out;
}

export function toggleManuscriptReview(app) {
  const f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const st = reviewState(src);
  if (!st) { app.toast('Manuscript Review Mode needs a document with a preamble (\\documentclass).'); return false; }
  const on = st.dbl && st.lines;
  let edits;
  if (!on) {
    edits = stepEdits(src, [
      (t) => usePackages(t, ['setspace', 'lineno']),
      (t) => { const s = reviewState(t); if (s && s.dbl) return []; const r = docSpacingEdits(t, { lines: 2 }, {}); return r.why ? [] : r.edits; },
      (t) => { const l = lineNumbers(t, {}); return l && l.on ? [] : lineNumberEdits(t, 'continuous'); },
    ]);
  } else {
    edits = stepEdits(src, [
      (t) => { const r = docSpacingEdits(t, { lines: 1 }, {}); return r.why ? [] : r.edits; },
      (t) => lineNumberEdits(t, 'none'),
      (t) => dropPackageEdits(t, 'setspace', preambleEnd(t)),
      (t) => dropPackageEdits(t, 'lineno', preambleEnd(t)),
    ]);
  }
  if (!edits || !edits.length) { app.toast('Manuscript Review Mode could not be changed.'); return false; }
  app.closeGroup();
  app.commit(edits.map((e) => ({ f, s: e.s, e: e.e, t: e.t })), null, 'review-mode');
  app.closeGroup();
  app.toast(on ? 'Manuscript Review Mode is now OFF.' : 'Manuscript Review Mode is now ON (double spacing and line numbers).');
  return true;
}

// ---- Extractors ---------------------------------------------------------------------------------

function writeClipboard(text, onDone) {
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch { /* ignore */ }
    if (onDone) onDone();
  };
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => { if (onDone) onDone(); }, fallback);
  } else fallback();
}

function projectTexFiles(app) {
  const names = [...app.files.keys()].filter((f) => /\.(tex|ltx)$/i.test(f) && typeof app.files.get(f) === 'string');
  return names.sort((a, b) => (a === app.main ? -1 : b === app.main ? 1 : a.localeCompare(b)));
}

export function extractEquations(src) {
  return scanMathSpans(src)
    .filter((sp) => sp.kind === 'display' && (sp.form !== 'env' || DISPLAY_ENVS.has(sp.name)))
    .sort((a, b) => a.s - b.s)
    .map((sp) => src.slice(sp.s, sp.e).trim());
}

export const CLAIM_ENVS = ['theorem', 'lemma', 'proposition', 'corollary', 'definition', 'assumption', 'remark', 'proof'];

export function extractClaims(src) {
  const m = maskComments(src);
  const names = CLAIM_ENVS.join('|');
  const re = new RegExp('\\\\(begin|end)\\s*\\{(' + names + ')\\*?\\}', 'g');
  const stack = [], found = [];
  for (let x; (x = re.exec(m));) {
    if (x[1] === 'begin') stack.push({ name: x[2], s: x.index });
    else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === x[2]) { const o = stack.splice(k, 1)[0]; found.push({ s: o.s, e: x.index + x[0].length }); break; }
      }
    }
  }
  return found.sort((a, b) => a.s - b.s).map((x) => src.slice(x.s, x.e));
}

export function copyAllEquations(app) {
  const all = [];
  for (const f of projectTexFiles(app)) all.push(...extractEquations(app.src(f) || ''));
  app._lastCopiedEquations = all.join('\n\n');
  if (!all.length) { app.toast('No display equations found.'); return false; }
  const n = all.length;
  writeClipboard(app._lastCopiedEquations + '\n', () => app.toast('Copied ' + n + ' ' + (n === 1 ? 'equation' : 'equations') + ' as LaTeX.'));
  return true;
}

export function copyAllClaims(app) {
  const all = [];
  for (const f of projectTexFiles(app)) all.push(...extractClaims(app.src(f) || ''));
  app._lastCopiedClaims = all.join('\n\n');
  if (!all.length) { app.toast('No theorems or claims found.'); return false; }
  const n = all.length;
  writeClipboard(app._lastCopiedClaims + '\n', () => app.toast('Copied ' + n + ' ' + (n === 1 ? 'theorem or claim' : 'theorems and claims') + ' as LaTeX.'));
  return true;
}
