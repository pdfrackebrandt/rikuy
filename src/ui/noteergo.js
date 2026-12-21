// Power-user UI/UX wave 37: Footnotes & Editorial Notes (Tell Me only).
//   - Move Selection to Footnote / Unwrap Footnote at Caret
//   - Audit All Footnotes in Document (modal: index, line, word count, snippet, Jump)
//   - Toggle Footnote <-> Margin Note (\footnote <-> \marginpar)
// Comments and verbatim are never read. Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { mk } from './dom.js';

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos && i < src.length; i++) if (src[i] === '\n') n++;
  return n;
}

function skipSpace(masked, i) {
  while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t' || masked[i] === '\n')) i++;
  return i;
}

function matchBrace(masked, open) {
  let depth = 0;
  for (let i = open; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function skipOptional(masked, i) {
  let k = i;
  while (k < masked.length && (masked[k] === ' ' || masked[k] === '\t')) k++;
  if (masked[k] !== '[') return i;
  let depth = 0;
  for (let p = k; p < masked.length; p++) {
    const c = masked[p];
    if (c === '\\') { p++; continue; }
    if (c === '[') depth++;
    else if (c === ']') { depth--; if (depth === 0) return p + 1; }
    else if (c === '\n' && masked[p + 1] === '\n') return i;
  }
  return i;
}

// All \name[...]{...} occurrences (names list) outside comments/verbatim.
export function scanNoteCommands(src, names) {
  const masked = maskIgnoredExtended(src);
  const re = new RegExp('\\\\(' + names.join('|') + ')(?![A-Za-z@])', 'g');
  const out = [];
  for (let m; (m = re.exec(masked));) {
    let k = m.index + m[0].length;
    k = skipOptional(masked, k);
    while (k < masked.length && /[ \t]/.test(masked[k])) k++;
    if (masked[k] !== '{') continue;
    const close = matchBrace(masked, k);
    if (close < 0) continue;
    out.push({ name: m[1], start: m.index, open: k, close, end: close + 1, line: lineOf(src, m.index) });
  }
  return out;
}

function innermostAt(list, a, b) {
  let best = null;
  for (const n of list) {
    if (n.start <= a && b <= n.end) {
      if (!best || (n.end - n.start) < (best.end - best.start)) best = n;
    }
  }
  return best;
}

// ---- 1. selection -> footnote / unwrap footnote ---------------------------------------------------

export function selectionToFootnoteOrUnwrapEdit(src, a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const notes = scanNoteCommands(src, ['footnote']);
  if (hi > lo) {
    const raw = src.slice(lo, hi);
    if (!raw.trim()) return { error: 'Select some text to move into a footnote first.' };
    const masked = maskIgnoredExtended(src);
    const bd = /\\begin\s*\{document\}/.exec(masked);
    if (bd && lo < bd.index + bd[0].length) return { error: 'Select text in the document body to move into a footnote.' };
    let s = lo, e = hi;
    // trim whitespace at the selection edges out of the footnote text
    while (s < e && /\s/.test(src[s])) s++;
    while (e > s && /\s/.test(src[e - 1])) e--;
    const text = src.slice(s, e);
    // a single leading space before \footnote is dropped so the mark hugs the preceding word
    let start = lo;
    // (a selection starting with spaces drops them, since start stays at lo)
    if (s === lo && lo > 0 && src[lo - 1] === ' ' && lo > 1 && !/\s/.test(src[lo - 2])) start = lo - 1;
    const end = hi;
    const t = '\\footnote{' + text + '}';
    return { edits: [{ s: start, e: end, t }], caret: start + t.length, mode: 'wrap' };
  }
  const note = innermostAt(notes, lo, lo);
  if (!note) return { error: 'Select text to move into a footnote, or place the caret inside a \\footnote{...} to unwrap it.' };
  const inner = src.slice(note.open + 1, note.close);
  // attach with a single space when the preceding character is a word character
  const prev = note.start > 0 ? src[note.start - 1] : '';
  const lead = prev && !/\s/.test(prev) && !/[\(\[\{]/.test(prev) && inner && !/^\s/.test(inner) ? ' ' : '';
  const t = lead + inner.trim();
  return { edits: [{ s: note.start, e: note.end, t }], caret: note.start + t.length, mode: 'unwrap' };
}

// ---- 2. audit ------------------------------------------------------------------------------------

function plainWords(text) {
  const s = text
    .replace(/\\[A-Za-z@]+\*?/g, ' ')
    .replace(/[{}$~\\]/g, ' ')
    .trim();
  return s ? s.split(/\s+/).length : 0;
}

export function auditFootnotes(src) {
  return scanNoteCommands(src, ['footnote']).map((n, i) => {
    const text = src.slice(n.open + 1, n.close).replace(/\s+/g, ' ').trim();
    return {
      index: i + 1,
      pos: n.start,
      line: n.line,
      words: plainWords(text),
      text,
      snippet: text.length > 90 ? text.slice(0, 87) + '...' : text,
    };
  });
}

// ---- 3. footnote <-> marginpar ---------------------------------------------------------------------

export function toggleMarginparFootnoteEdit(src, caret) {
  const list = scanNoteCommands(src, ['footnote', 'marginpar']);
  const note = innermostAt(list, caret, caret);
  if (!note) return { error: 'Place the caret inside a \\footnote{...} or \\marginpar{...} first.' };
  const next = note.name === 'footnote' ? 'marginpar' : 'footnote';
  const nameS = note.start + 1;
  return { edits: [{ s: nameS, e: nameS + note.name.length, t: next }], oldName: note.name, nextName: next };
}

// ---- audit modal ---------------------------------------------------------------------------------

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.p, bias: 1 } : { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
}

async function jumpTo(app, kept, f, p) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  const onPage = app.renderer && app.renderer.blocks && app.renderer.blocks.some((B) => B.f === f && B.e > B.s);
  const srcOn = typeof document !== 'undefined' && document.body.classList.contains('src-on');
  if (f !== app.main && !onPage && app.reveal) { await app.reveal(f, p, true); return; }
  if (srcOn && app.reveal && (app.srcFile || app.main) !== f) { await app.reveal(f, p, true); return; }
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openFootnoteAuditModal(app) {
  if (!app || !app.files || !app.files.size) return false;
  const f = app.cur || app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const items = auditFootnotes(src);
  if (!items.length) {
    toast(app, 'No \\footnote{...} found in ' + f + '.');
    return true;
  }
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-footnote-audit', 'Audit All Footnotes');
  if (!p) return false;
  const W = Math.min(620, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const total = items.reduce((s, it) => s + it.words, 0);
  const summary = mk('div', 'chk-summary', items.length + ' footnote' + (items.length === 1 ? '' : 's') + ' in ' + f + ' \u00b7 ' + total + ' word' + (total === 1 ? '' : 's'));
  summary.id = 'pux37-fn-summary';
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Footnotes');
  p.append(list);

  const ui = [];
  let selIdx = 0;
  for (const it of items) {
    const row = mk('div', 'chk-row fn-audit-row');
    row.dataset.index = String(it.index);
    row.dataset.line = String(it.line);
    row.dataset.words = String(it.words);
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(
      mk('div', 'chk-title', '#' + it.index + ' \u00b7 line ' + it.line + ' \u00b7 ' + it.words + ' word' + (it.words === 1 ? '' : 's')),
      mk('div', 'chk-detail', it.snippet || '(empty footnote)')
    );
    row.append(main);
    const go = () => jumpTo(app, kept, f, it.pos);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to footnote ' + it.index + ' on line ' + it.line);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    ui.push({ el: row, go });
  }
  const syncSel = () => ui.forEach((r, i) => {
    r.el.classList.toggle('on', i === selIdx);
    r.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    r.el.tabIndex = i === selIdx ? 0 : -1;
  });
  p.append(mk('div', 'chk-foot', 'Up/Down to select \u00b7 Enter to jump \u00b7 Esc to close'));
  p.addEventListener('keydown', (e) => {
    if (!ui.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : ui.length - 1)) % ui.length;
      syncSel();
      ui[selIdx].el.focus({ preventScroll: true });
      ui[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      ui[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (ui.length) ui[0].el.focus({ preventScroll: true }); });
  return true;
}
