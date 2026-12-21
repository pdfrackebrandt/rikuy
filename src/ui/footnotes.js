// Power-user UI/UX wave 18: Smart Footnote & Endnote Conversions
// - Convert Selection to Footnote: wraps selected prose in \footnote{...} attached cleanly to
//   the preceding word (trimming stray leading spaces) in one atomic Undo step.
// - Unwrap Footnote to Inline Text: promotes a \footnote{...} (or \endnote{...}) at/beside the
//   caret back into inline parenthetical prose (...) in one atomic Undo step.
// - Convert Document Footnotes <-> Endnotes: toggles \footnote{...} <-> \endnote{...} across the
//   document body (skipping % comments and verbatim), auto-adding \usepackage{endnotes} and
//   \theendnotes when converting to endnotes, all in one atomic Undo step.

import { maskIgnored } from './refinspector.js';

function findBalancedBrace(src, openIdx) {
  if (src[openIdx] !== '{') return -1;
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '%') {
      const nl = src.indexOf('\n', i);
      if (nl < 0) return -1;
      i = nl;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

function findBalancedBracket(src, openIdx) {
  if (src[openIdx] !== '[') return -1;
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') depth = Math.max(0, depth - 1);
    else if (ch === ']' && depth === 0) return i + 1;
  }
  return -1;
}

function skipWs(src, i) {
  while (i < src.length && (src[i] === ' ' || src[i] === '\t' || src[i] === '\r' || src[i] === '\n')) i++;
  return i;
}

function scanNotes(src, masked, kindFilter = null) {
  const re = kindFilter === 'footnote'
    ? /\\footnote(?![A-Za-z@])/g
    : kindFilter === 'endnote'
      ? /\\endnote(?![A-Za-z@])/g
      : /\\(footnote|endnote)(?![A-Za-z@])/g;
  const out = [];
  for (let m; (m = re.exec(masked));) {
    const cmdStart = m.index;
    const cmdEnd = cmdStart + m[0].length;
    const kind = kindFilter || m[1];
    let p = skipWs(masked, cmdEnd);
    if (masked[p] === '[') {
      const bEnd = findBalancedBracket(masked, p);
      if (bEnd < 0) continue;
      p = skipWs(masked, bEnd);
    }
    if (masked[p] !== '{') continue;
    const braceEnd = findBalancedBrace(masked, p);
    if (braceEnd < 0) continue;
    out.push({ kind, s: cmdStart, cmdEnd, open: p, close: braceEnd, e: braceEnd });
  }
  return out;
}

function documentBodyBounds(masked) {
  const bMatch = /\\begin\{document\}/.exec(masked);
  const start = bMatch ? bMatch.index + bMatch[0].length : 0;
  const eMatch = /\\end\{document\}/.exec(masked);
  const end = eMatch && eMatch.index >= start ? eMatch.index : masked.length;
  return { start, end, hasEndDoc: !!(eMatch && eMatch.index >= start) };
}

export function convertSelectionToFootnote(app, at) {
  if (!app || !app.files || !app.files.size) return false;
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null || c.collapsed || c.b <= c.a) {
    if (app.toast) app.toast('Select text to convert to a footnote.');
    return false;
  }
  const f = c.f;
  const src = app.src(f);
  if (typeof src !== 'string') return false;

  const raw = src.slice(c.a, c.b);
  const trimmed = raw.trim();
  if (!trimmed) {
    if (app.toast) app.toast('Selection is empty.');
    return false;
  }

  // Trim stray leading horizontal spaces between the preceding word and \footnote{...}
  let start = c.a;
  let back = start;
  while (back > 0 && (src[back - 1] === ' ' || src[back - 1] === '\t')) back--;
  if (back < start && back > 0 && src[back - 1] !== '\n' && src[back - 1] !== '\r') {
    start = back;
  }

  // Keep any trailing whitespace from the selection outside the footnote braces
  const trailMatch = /[ \t]+$/.exec(raw);
  const end = trailMatch ? c.b - trailMatch[0].length : c.b;

  const inserted = '\\footnote{' + trimmed + '}';
  const caretPos = start + inserted.length;

  app.closeGroup();
  app.commit([{ f, s: start, e: end, t: inserted }], { f, p: caretPos, bias: 1 }, 'footnote');
  app.closeGroup();
  if (app.toast) app.toast('Converted selection to footnote.');
  return true;
}

export function findNoteAtCaret(app, at) {
  if (!app || !app.files || !app.files.size) return null;
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return null;
  const f = c.f;
  const src = app.src(f);
  if (typeof src !== 'string') return null;
  const masked = maskIgnored(src);
  const notes = scanNotes(src, masked);
  if (!notes.length) return null;

  // Prefer innermost note containing [c.a, c.b], otherwise immediately adjacent (±1 char)
  const containing = notes.filter((n) => c.a >= n.s && c.b <= n.e);
  if (containing.length) {
    containing.sort((a, b) => (a.e - a.s) - (b.e - b.s));
    return { f, src, note: containing[0] };
  }
  const adjacent = notes.filter((n) =>
    (c.a >= n.s - 1 && c.a <= n.e + 1) ||
    (c.b >= n.s - 1 && c.b <= n.e + 1) ||
    (c.a <= n.s && c.b >= n.e)
  );
  if (adjacent.length) {
    adjacent.sort((a, b) => Math.min(Math.abs(c.a - a.s), Math.abs(c.a - a.e)) - Math.min(Math.abs(c.a - b.s), Math.abs(c.a - b.e)));
    return { f, src, note: adjacent[0] };
  }
  return null;
}

export function unwrapFootnoteToInline(app, at) {
  const hit = findNoteAtCaret(app, at);
  if (!hit) {
    if (app.toast) app.toast('Place the caret inside or beside a \\footnote{...} first.');
    return false;
  }
  const { f, src, note } = hit;
  const inner = src.slice(note.open + 1, note.close - 1).trim();
  const needsSpace = note.s > 0 && !/[\s([{]/.test(src[note.s - 1]);
  const repl = (needsSpace ? ' ' : '') + '(' + inner + ')';
  const caretPos = note.s + repl.length;

  app.closeGroup();
  app.commit([{ f, s: note.s, e: note.e, t: repl }], { f, p: caretPos, bias: 1 }, 'footnote');
  app.closeGroup();
  if (app.toast) app.toast('Unwrapped ' + note.kind + ' to inline text.');
  return true;
}

export function convertFootnotesToEndnotes(app, at) {
  if (!app || !app.files || !app.files.size) return false;
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const f = (c && !c.ghost && c.f != null) ? c.f : (app.cur || app.main);
  const src = app.src(f);
  if (typeof src !== 'string') return false;

  const masked = maskIgnored(src);
  const body = documentBodyBounds(masked);
  const notes = scanNotes(src, masked, 'footnote').filter((n) => n.s >= body.start && n.e <= body.end);
  if (!notes.length) {
    if (app.toast) app.toast('No \\footnote commands found in the document body.');
    return false;
  }

  const edits = notes.map((n) => ({ f, s: n.s, e: n.cmdEnd, t: '\\endnote' }));
  const pkgEdits = app.packageEdits ? app.packageEdits(['endnotes']) : [];

  const bodyMasked = masked.slice(body.start, body.end);
  const hasTheEndnotes = /\\theendnotes(?![A-Za-z@])/.test(bodyMasked);
  const extraEdits = [];
  if (!hasTheEndnotes) {
    const insertAt = body.end;
    const prefix = insertAt > 0 && src[insertAt - 1] !== '\n' ? '\n\n' : (insertAt > 1 && src[insertAt - 2] !== '\n' ? '\n' : '');
    const suffix = body.hasEndDoc ? '\n\n' : '\n';
    extraEdits.push({ f, s: insertAt, e: insertAt, t: prefix + '\\theendnotes' + suffix });
  }

  const allEdits = [...pkgEdits, ...edits, ...extraEdits];
  const caret = c && !c.ghost && c.f != null ? { f: c.f, p: c.a, bias: 1 } : null;

  app.closeGroup();
  app.commit(allEdits, caret, 'footnote');
  app.closeGroup();
  const n = notes.length;
  const suffix = pkgEdits.length ? ' (added \\usepackage{endnotes})' : '';
  if (app.toast) app.toast('Converted ' + n + ' footnote' + (n === 1 ? '' : 's') + ' to endnotes' + suffix + '.');
  return true;
}

export function convertEndnotesToFootnotes(app, at) {
  if (!app || !app.files || !app.files.size) return false;
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const f = (c && !c.ghost && c.f != null) ? c.f : (app.cur || app.main);
  const src = app.src(f);
  if (typeof src !== 'string') return false;

  const masked = maskIgnored(src);
  const body = documentBodyBounds(masked);
  const notes = scanNotes(src, masked, 'endnote').filter((n) => n.s >= body.start && n.e <= body.end);
  if (!notes.length) {
    if (app.toast) app.toast('No \\endnote commands found in the document body.');
    return false;
  }

  const edits = notes.map((n) => ({ f, s: n.s, e: n.cmdEnd, t: '\\footnote' }));

  // Cleanly remove standalone \theendnotes lines in the document body
  const theRe = /\\theendnotes(?![A-Za-z@])/g;
  for (let m; (m = theRe.exec(masked));) {
    if (m.index < body.start || m.index >= body.end) continue;
    let s = m.index;
    let e = m.index + m[0].length;
    let ls = s;
    while (ls > 0 && (src[ls - 1] === ' ' || src[ls - 1] === '\t')) ls--;
    let le = e;
    while (le < src.length && (src[le] === ' ' || src[le] === '\t')) le++;
    if (ls === 0 || src[ls - 1] === '\n') {
      if (src[le] === '\r' && src[le + 1] === '\n') le += 2;
      else if (src[le] === '\n') le += 1;
      s = ls;
      e = le;
    }
    edits.push({ f, s, e, t: '' });
  }

  const caret = c && !c.ghost && c.f != null ? { f: c.f, p: c.a, bias: 1 } : null;

  app.closeGroup();
  app.commit(edits, caret, 'footnote');
  app.closeGroup();
  const n = notes.length;
  if (app.toast) app.toast('Converted ' + n + ' endnote' + (n === 1 ? '' : 's') + ' to footnotes.');
  return true;
}
