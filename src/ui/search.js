// Word's search box, "Search" in the bar (Alt+Q): any command by its name, one of its other
// names ("Bullets" finds Bulleted list) or its item of the insert list, run where the caret is.
// Prefix modes for power users:
//   #  jump to any heading/section in the document
//   @  insert a bibliography citation at the caret (Shift+Enter jumps to its .bib / \bibitem)
//   :  jump to a page number (:12) or source line number (:L120)
//   >  (or default) search all commands, with recently used (MRU) shown first when opened empty.

import { search, enabled, command } from '../commands.js';
import { firstKey, macUA } from '../keys.js';
import { tabById } from '../ribbon/order.js';
import { $, mk } from './dom.js';
import { jumpToBibKey } from './quickinsert.js';

const MAX = 12;

// (what Recently used keeps: not the box itself, Undo and Redo, the zoom, nor Repeat)
const NOT_RECENT = /^(search|undo|redo|repeat|zoom|context-menu|next-pane|previous-pane)/;
const RECENT_MAX = 20;

export const methods = {
  // a command just run, first in the box's Recently used and first among matches as good
  noteRecent(id) {
    const c = command(id);
    if (!c || c.searchable === false || NOT_RECENT.test(id) || !this.prefs) return;
    const r = (this.prefs.recentCmds || []).filter((x) => x !== id);
    r.unshift(id);
    this.prefs.recentCmds = r.slice(0, RECENT_MAX);
    if (this.savePrefs) this.savePrefs();
  },
  // Alt+Q: the focus to the box, with what it held selected; the place on the page is kept
  openSearch() {
    const inp = $('#rk-search');
    if (!inp) return;
    this.keepPlace();
    inp.focus();
    inp.select();
  },
  // the place kept, back on the page: a field took the document's selection with the focus, so
  // the page's focus alone would put the caret at its start
  // Whether there was one: with none, the page is not given the focus (its start would become the
  // caret, and a command would write into the title)
  backToPlace() {
    const r = this.searchRange, s = getSelection();
    if (!(r && r.startContainer.isConnected && this.root.contains(r.startContainer))) return false;
    this.root.focus({ preventScroll: true });
    s.removeAllRanges(); s.addRange(r);
    return true;
  },
  // where the caret is on the page, kept while a field of the bar has the focus (none: none)
  keepPlace() {
    const s = getSelection(), on = s.rangeCount && this.root.contains(s.anchorNode);
    this.searchRange = on ? s.getRangeAt(0).cloneRange() : null;
    this.searchAt = on ? this.ribbonAt() : null;
  }
};

function parseMode(val) {
  const s = val.trimStart();
  if (!s) return { mode: 'empty', q: '' };
  if (s[0] === '#') return { mode: 'heading', q: s.slice(1).trim() };
  if (s[0] === '@') return { mode: 'cite', q: s.slice(1).trim() };
  if (s[0] === ':') return { mode: 'goto', q: s.slice(1).trim() };
  if (s[0] === '>') return { mode: 'cmd', q: s.slice(1).trim(), explicit: true };
  return { mode: 'cmd', q: s.trim(), explicit: false };
}

export function installSearch(app) {
  const inp = $('#rk-search'), list = $('#rk-search-list');
  if (!inp) return;
  // (its key as this computer has it: Control+Option+Q on a Mac, where Option+Q types œ)
  const sk = firstKey(command('search'), macUA()), kbd = inp.parentElement && inp.parentElement.querySelector('.srch-key');
  if (sk) { if (kbd) kbd.textContent = sk; inp.title = 'Search (' + sk + '): commands, # headings, @ citations, : page or :L line'; }
  let hits = [], hi = 0, curMode = 'empty';
  const where = (c) => {
    const t = c.tab && tabById(c.tab);
    if (t) return t.name;
    if (c.place === 'bar') return 'Top bar';
    if (c.place === 'download') return 'Download';
    if (c.place === 'status') return 'Status bar';
    if (c.palette) return 'Insert list';
    if (c.menu) return 'Right click menu';
    return '';
  };
  const close = () => { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
  const recent = () => (app.prefs && app.prefs.recentCmds) || [];
  const activeFile = () => (app.searchAt && app.searchAt.c && app.searchAt.c.f) || app.main;

  const buildRows = (parsed) => {
    const { mode, q, explicit } = parsed;
    if (mode === 'heading') {
      const ql = q.toLowerCase();
      const all = app.goToTargets ? app.goToTargets('section') : [];
      const matched = all.filter((h) => !ql || ((h.num || '') + ' ' + (h.text || '')).toLowerCase().includes(ql)).slice(0, MAX);
      return {
        head: 'Headings',
        emptyMsg: all.length ? 'No heading matching "' + q + '".' : 'This document has no headings.',
        rows: matched.map((h) => ({
          kind: 'heading',
          name: (h.num ? h.num + ' ' : '') + (h.text || '(untitled)'),
          where: h.f !== app.main ? h.f : 'Heading',
          key: '',
          disabled: false,
          data: h,
        })),
      };
    }
    if (mode === 'cite') {
      const ql = q.toLowerCase();
      const all = app.bibList ? app.bibList() : [];
      const score = (x) => {
        if (!ql) return 1;
        const k = x.key.toLowerCase();
        if (k === ql) return 4;
        if (k.startsWith(ql)) return 3;
        if (k.includes(ql)) return 2;
        if ((x.label + ' ' + x.title).toLowerCase().includes(ql)) return 1;
        return 0;
      };
      const matched = all.map((x) => ({ x, s: score(x) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s || a.x.key.localeCompare(b.x.key)).slice(0, MAX).map((r) => r.x);
      return {
        head: 'Citations — Enter inserts, Shift+Enter jumps',
        emptyMsg: all.length ? 'No citation matching "' + q + '".' : 'No bibliography entries loaded.',
        rows: matched.map((x) => ({
          kind: 'cite',
          name: x.key,
          where: x.title ? x.title.slice(0, 56) : '',
          key: x.label || '',
          disabled: false,
          data: x,
        })),
      };
    }
    if (mode === 'goto') {
      const pages = app.layout ? app.layout.pages.length : 0;
      const f = activeFile();
      const totalLines = f && app.src(f) ? app.src(f).split('\n').length : 0;
      const rows = [];
      const lm = /^[lL](\d+)$/.exec(q);
      const pm = /^(\d+)$/.exec(q);
      if (lm) {
        const line = parseInt(lm[1], 10);
        const ok = line >= 1 && line <= totalLines;
        rows.push({
          kind: 'goto-line',
          name: 'Go to source line ' + line,
          where: f + ' (' + totalLines + ' lines)',
          key: ':L' + line,
          disabled: !ok,
          whyNot: 'Line ' + line + ' is out of range (1–' + totalLines + ').',
          data: { f, line },
        });
      } else if (pm) {
        const pg = parseInt(pm[1], 10);
        const ok = pg >= 1 && pg <= pages;
        rows.push({
          kind: 'goto-page',
          name: 'Go to Page ' + pg,
          where: 'of ' + pages,
          key: ':' + pg,
          disabled: !ok,
          whyNot: 'Page ' + pg + ' is out of range (1–' + pages + ').',
          data: { page: pg - 1 },
        });
      } else if (!q) {
        if (pages > 0) rows.push({ kind: 'goto-page', name: 'Go to Page 1', where: 'of ' + pages, key: ':1', disabled: false, data: { page: 0 } });
        if (pages > 1) rows.push({ kind: 'goto-page', name: 'Go to Page ' + pages, where: 'last page', key: ':' + pages, disabled: false, data: { page: pages - 1 } });
        if (totalLines > 0) rows.push({ kind: 'goto-line', name: 'Go to source line 1', where: f + ' (' + totalLines + ' lines)', key: ':L1', disabled: false, data: { f, line: 1 } });
      }
      return {
        head: 'Go to page (:12) or source line (:L120)',
        emptyMsg: 'Type a page number like :2, or a source line like :L40.',
        rows,
      };
    }
    // mode === 'empty' or 'cmd'
    const empty = mode === 'empty' || (explicit && !q);
    const cmds = empty
      ? recent().map(command).filter((c) => c && c.run && c.searchable !== false).slice(0, 8)
      : search(q, { max: MAX, recent: recent() });
    const at = app.searchAt ?? null;
    if (at) at.memo = {};
    return {
      head: empty ? 'Recently used' : '',
      emptyMsg: 'No command by that name. Try another word, or \\ on the page for the insert list.',
      showHint: empty,
      rows: cmds.map((c) => ({
        kind: 'cmd',
        name: c.name,
        where: where(c),
        key: firstKey(c, macUA()) || '',
        title: c.title && c.title !== c.name ? c.title : '',
        disabled: !enabled(app, c, at),
        data: c,
      })),
    };
  };

  const draw = () => {
    const parsed = parseMode(inp.value);
    curMode = parsed.mode;
    const built = buildRows(parsed);
    hits = built.rows;
    hi = Math.min(hi, Math.max(0, hits.length - 1));
    list.replaceChildren();
    if (parsed.mode === 'empty' && (!hits.length || document.activeElement !== inp)) { close(); return; }
    if (built.head) list.append(mk('div', 'srch-head', built.head));
    if (!hits.length) {
      list.append(mk('div', 'srch-none', built.emptyMsg));
    }
    hits.forEach((r, i) => {
      const o = mk('div', 'srch-opt' + (i === hi ? ' on' : ''));
      o.id = 'rk-so-' + i;
      o.setAttribute('role', 'option');
      o.setAttribute('aria-selected', i === hi ? 'true' : 'false');
      if (r.disabled) { o.classList.add('off'); o.setAttribute('aria-disabled', 'true'); }
      o.append(mk('span', 'srch-n', r.name));
      if (r.where) o.append(mk('span', 'srch-w', r.where));
      if (r.key) { const kk = mk('span', 'srch-k', r.key); kk.setAttribute('aria-hidden', 'true'); o.append(kk); }
      if (r.title) o.title = r.title;
      o.addEventListener('mousedown', (e) => e.preventDefault());
      o.addEventListener('click', (e) => go(i, e.shiftKey));
      list.append(o);
    });
    if (built.showHint) {
      list.append(mk('div', 'srch-hint', '# Headings · @ Citations · : Page / :L Line · > Commands'));
    }
    list.hidden = false;
    inp.setAttribute('aria-expanded', 'true');
    if (hits.length) inp.setAttribute('aria-activedescendant', 'rk-so-' + hi); else inp.removeAttribute('aria-activedescendant');
  };

  // the item picked runs at the place on the page; one that cannot says why
  const go = (i, shift = false) => {
    const r = hits[i];
    if (!r) return;
    inp.value = '';
    close();
    if (r.kind === 'heading') {
      app.searchAt = null; app.searchRange = null;
      const h = r.data;
      app.restoreCaret({ f: h.f, p: h.p, bias: 1 }, true);
      app.goTo(h.f, h.p, true);
      return;
    }
    if (r.kind === 'cite') {
      const placed = !shift && app.backToPlace();
      app.searchAt = null; app.searchRange = null;
      const x = r.data;
      if (placed) {
        const c = app.caretNow();
        const cmd = app.citeChoices ? app.citeChoices()[0][0] : 'cite';
        const piece = '\\' + cmd + '{' + x.key + '}';
        if (c && c.ghost) {
          app.insertPiece(null, app.ghost, piece, '');
        } else if (c && c.f != null) {
          app.commit([{ f: c.f, s: c.a, e: c.b, t: piece }], { f: c.f, p: c.a + piece.length, bias: 1 }, 'insert');
        }
        if (x.loose && app.citeBibFor) app.citeBibFor(x.loose);
      } else {
        jumpToBibKey(app, x.key);
      }
      return;
    }
    if (r.kind === 'goto-page') {
      app.searchAt = null; app.searchRange = null;
      if (r.disabled) { app.toast(r.whyNot || 'Page out of range.'); return; }
      app.goToPage(r.data.page);
      return;
    }
    if (r.kind === 'goto-line') {
      app.searchAt = null; app.searchRange = null;
      if (r.disabled) { app.toast(r.whyNot || 'Line out of range.'); return; }
      const { f, line } = r.data;
      const p = app.lineStartAt ? app.lineStartAt(f, line) : 0;
      app.restoreCaret({ f, p, bias: 1 }, true);
      app.goTo(f, p);
      if (document.body.classList.contains('src-on') && app.reveal) app.reveal(f, p, true);
      return;
    }
    const c = r.data;
    const placed = app.backToPlace();
    app.searchAt = null; app.searchRange = null;
    const at = placed ? app.ribbonAt() : null;
    if (at) at.memo = {};
    if (!enabled(app, c, at)) {
      const why = c.whyNot ? c.whyNot(app, at) : null;
      app.toast(why || (at ? c.name + ' does not apply here.' : 'Click in the text of the page first, then ' + c.name + '.'), 5000);
      return;
    }
    app.runCommand(c.id, null, at);
  };

  inp.addEventListener('pointerdown', () => app.keepPlace());
  inp.addEventListener('focus', () => { if (!app.searchRange) app.keepPlace(); hi = 0; draw(); });
  inp.addEventListener('input', () => { hi = 0; draw(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) { draw(); return; }
      if (!hits.length) return;
      hi = (hi + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
      draw();
      const o = $('#rk-so-' + hi);
      if (o) o.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') { e.preventDefault(); go(hi, e.shiftKey); }
    else if (e.key === 'Escape') {
      e.preventDefault();
      if (inp.value) { inp.value = ''; close(); } else { close(); if (!app.backToPlace()) app.root.focus({ preventScroll: true }); app.searchAt = null; app.searchRange = null; }
    }
  });
  inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) { close(); app.searchAt = null; app.searchRange = null; } }, 120));
  // (a name for each command in the list, and its other names: test/tabs.py)
  app.searchCommands = (q) => search(q, { max: MAX }).map((c) => ({ id: c.id, name: c.name }));
}
