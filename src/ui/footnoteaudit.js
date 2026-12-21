// Power-user UI/UX wave 46: Footnotes & Margin Notes (Tell Me only).
//   - Wrap Selection in Footnote (trims preceding horizontal space)
//   - Unwrap Footnote or Margin Note to Inline Text (balanced braces)
//   - Audit Footnotes & Margin Notes (word counts, >60-word warnings, punctuation-order flags, Jump)
// Comments and verbatim are ignored. Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { mk } from './dom.js';

export const LONG_NOTE_WORDS = 60;

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos && i < src.length; i++) if (src[i] === '\n') n++;
  return n;
}

function matchBalanced(str, openIdx, openCh, closeCh) {
  if (str[openIdx] !== openCh) return -1;
  let depth = 0;
  for (let i = openIdx; i < str.length; i++) {
    if (str[i] === '\\') { i++; continue; }
    if (str[i] === openCh) depth++;
    else if (str[i] === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function skipWs(str, i) {
  while (i < str.length && (str[i] === ' ' || str[i] === '\t' || str[i] === '\n' || str[i] === '\r')) i++;
  return i;
}

export function scanNotes(src) {
  const masked = maskIgnoredExtended(src);
  const re = /\\(footnote|marginpar)(?![A-Za-z@])/g;
  const out = [];
  let m;
  while ((m = re.exec(masked))) {
    const cmd = m[1];
    const start = m.index;
    let i = skipWs(masked, start + m[0].length);
    // Optional [...] argument (e.g. \footnote[2]{...} or \marginpar[left]{right})
    if (masked[i] === '[') {
      const optClose = matchBalanced(masked, i, '[', ']');
      if (optClose < 0) continue;
      i = skipWs(masked, optClose + 1);
    }
    if (masked[i] !== '{') continue;
    const close = matchBalanced(masked, i, '{', '}');
    if (close < 0) continue;
    const contentStart = i + 1;
    const contentEnd = close;
    const end = close + 1;
    const text = src.slice(contentStart, contentEnd);
    out.push({
      cmd,
      start,
      end,
      contentStart,
      contentEnd,
      text,
      line: lineOf(src, start),
    });
  }
  return out;
}

// ---- 1. Wrap Selection in Footnote -------------------------------------------------------------

export function wrapSelectionInFootnoteEdit(src, a, b) {
  let s = Math.min(a, b);
  const e = Math.max(a, b);
  const hasSel = s < e;
  const inner = hasSel ? src.slice(s, e) : '';

  // Trim horizontal whitespace immediately before \footnote so it attaches cleanly
  let trimStart = s;
  while (trimStart > 0 && (src[trimStart - 1] === ' ' || src[trimStart - 1] === '\t')) {
    trimStart--;
  }
  // Only trim if there is non-newline content before the whitespace on the same line
  if (trimStart === 0 || src[trimStart - 1] === '\n') {
    trimStart = s;
  }

  const replacement = '\\footnote{' + inner + '}';
  const cursorPos = hasSel ? trimStart + replacement.length : trimStart + 10; // inside {} if empty
  return {
    edit: { s: trimStart, e, t: replacement },
    cursorPos,
    wrapped: hasSel,
  };
}

// ---- 2. Unwrap Footnote or Margin Note to Inline Text ------------------------------------------

export function unwrapNoteAtCaretEdit(src, pos) {
  const notes = scanNotes(src);
  // Pick innermost note containing or touching pos
  let hit = null;
  for (const n of notes) {
    if (pos >= n.start && pos <= n.end) {
      if (!hit || (n.end - n.start) <= (hit.end - hit.start)) hit = n;
    }
  }
  if (!hit) return { error: 'no-note' };

  return {
    cmd: hit.cmd,
    edit: { s: hit.start, e: hit.end, t: hit.text },
    cursorPos: hit.start + hit.text.length,
  };
}

// ---- 3. Audit Footnotes & Margin Notes ---------------------------------------------------------

function countWords(text) {
  const cleaned = text
    .replace(/\\[A-Za-z@]+\*?/g, ' ')
    .replace(/[{}~]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function auditFootnotesAndMarginNotes(src) {
  const notes = scanNotes(src);
  const items = notes.map((n, idx) => {
    const words = countWords(n.text);
    const flags = [];
    const tooLong = words > LONG_NOTE_WORDS;
    if (tooLong) flags.push('long (' + words + 'w > ' + LONG_NOTE_WORDS + ')');

    const spaceBefore = n.start > 0 && (src[n.start - 1] === ' ' || src[n.start - 1] === '\t');
    if (spaceBefore) flags.push('space before \\' + n.cmd);

    const afterCh = n.end < src.length ? src[n.end] : '';
    const beforePunct = n.cmd === 'footnote' && /[.,;:!?]/.test(afterCh);
    if (beforePunct) flags.push('before punctuation "' + afterCh + '"');

    const snippet = n.text.replace(/\s+/g, ' ').trim().slice(0, 72);
    return {
      index: idx + 1,
      cmd: n.cmd,
      line: n.line,
      pos: n.start,
      words,
      tooLong,
      spaceBefore,
      beforePunct,
      flags,
      snippet,
    };
  });

  const longCount = items.filter((x) => x.tooLong).length;
  const punctCount = items.filter((x) => x.spaceBefore || x.beforePunct).length;
  return { items, total: items.length, longCount, punctCount };
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
}

function jumpTo(app, kept, f, pos) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p: pos, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openNoteAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;

  const r = auditFootnotesAndMarginNotes(src);
  if (!r.total) {
    if (app.toast) app.toast('No footnotes or margin notes found in ' + f + '.');
    return true;
  }

  const summary =
    r.total + ' note' + (r.total === 1 ? '' : 's') +
    ' · ' + r.longCount + ' long (>' + LONG_NOTE_WORDS + 'w)' +
    ' · ' + r.punctCount + ' spacing/punctuation issue' + (r.punctCount === 1 ? '' : 's');
  if (app.toast) app.toast('Note audit: ' + summary + '.');

  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-note-audit46', 'Audit Footnotes & Margin Notes');
  if (!p) return false;
  const W = Math.min(620, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const sum = mk('div', 'chk-summary', summary + ' in ' + f);
  sum.setAttribute('aria-live', 'polite');
  p.append(sum);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Audit Footnotes & Margin Notes');
  p.append(list);

  const rows = [];
  let selIdx = 0;
  for (const it of r.items) {
    const row = mk('div', 'chk-row');
    row.setAttribute('role', 'option');
    row.dataset.cmd = it.cmd;
    row.dataset.flags = String(it.flags.length);
    row.tabIndex = -1;

    const title = '#' + it.index + ' \\' + it.cmd + ' (' + it.words + 'w)' + (it.snippet ? ' — ' + it.snippet : '');
    const detail = 'line ' + it.line + (it.flags.length ? ' · ⚠ ' + it.flags.join(' · ') : ' · ✓ clean');

    const main = mk('div', 'chk-main');
    main.append(mk('div', 'chk-title', title), mk('div', 'chk-detail', detail));
    row.append(main);

    const go = () => jumpTo(app, kept, f, it.pos);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to note #' + it.index + ' on line ' + it.line);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    rows.push({ el: row, go });
  }

  const syncSel = () => rows.forEach((x, i) => {
    x.el.classList.toggle('on', i === selIdx);
    x.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    x.el.tabIndex = i === selIdx ? 0 : -1;
  });
  p.append(mk('div', 'chk-foot', 'Up/Down to select · Enter to jump · Esc to close'));
  p.addEventListener('keydown', (e) => {
    if (!rows.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      syncSel();
      rows[selIdx].el.focus({ preventScroll: true });
      rows[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON' && !e.target.classList.contains('chk-jump'))) {
      e.preventDefault();
      rows[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (rows.length) rows[0].el.focus({ preventScroll: true }); });
  return true;
}
