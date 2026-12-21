// Power-user UI/UX wave 32: Beamer & Presentation Ergonomics (Tell Me only).
//   - Insert Beamer Frame
//   - Split Enclosing Beamer Frame at Caret
//   - Toggle [fragile] Option on Enclosing Beamer Frame
// Pure source scanners & edit builders; comments (%...) and verbatim are masked for scanning.

import { maskIgnoredExtended } from './mathclean.js';

function groupEnd(s, i, open, close) {
  if (s[i] !== open) return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === open) d++;
    else if (s[k] === close && --d === 0) return k + 1;
  }
  return -1;
}

const isWs = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r';
const eolOf = (src) => (src.includes('\r\n') ? '\r\n' : '\n');

function lineStartOf(src, pos) { return src.lastIndexOf('\n', pos - 1) + 1; }
function lineEndOf(src, pos) { const n = src.indexOf('\n', pos); return n < 0 ? src.length : n; }
function indentOfLine(src, pos) {
  const ls = lineStartOf(src, pos);
  const m = /^[ \t]*/.exec(src.slice(ls, Math.max(ls, pos) + 1));
  return m ? m[0] : '';
}

// Every \begin{frame}...\end{frame} pair, with its header parsed:
// \begin{frame}[<overlay>][<opts>][<overlay>]{title}[<overlay>]{subtitle}
export function scanFrames(src) {
  const masked = maskIgnoredExtended(src);
  const re = /\\(begin|end)\s*\{frame\}/g;
  const stack = [];
  const frames = [];
  for (let m; (m = re.exec(masked));) {
    if (m[1] === 'begin') {
      const afterBegin = m.index + m[0].length;
      const fr = { start: m.index, afterBegin, opts: null, title: null, depth: stack.length };
      let i = afterBegin;
      const skipWs = () => { while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++; };
      let groups = 0;
      for (;;) {
        // (spaces/newlines, and overlay specs <...>, may stand between the arguments)
        while (i < masked.length && (isWs(masked[i]))) i++;
        if (masked[i] === '<') { const n = groupEnd(masked, i, '<', '>'); if (n < 0) break; i = n; continue; }
        if (masked[i] === '[' && !fr.opts) {
          const n = groupEnd(masked, i, '[', ']');
          if (n < 0) break;
          fr.opts = { s: i, e: n, inner: src.slice(i + 1, n - 1) };
          i = n; continue;
        }
        if (masked[i] === '{' && groups < 2) {
          const n = groupEnd(masked, i, '{', '}');
          if (n < 0) break;
          if (groups === 0) fr.title = { s: i, e: n, inner: src.slice(i + 1, n - 1), innerS: i + 1, innerE: n - 1 };
          groups++;
          i = n; continue;
        }
        break;
      }
      void skipWs;
      // (the header ends right after its last argument; a space or newline after it is body)
      let hb = i;
      const lastArgEnd = Math.max(afterBegin, fr.opts ? fr.opts.e : 0, fr.title ? fr.title.e : 0);
      hb = lastArgEnd;
      // (an overlay spec <...> right after the last argument, on the same line, belongs to the header)
      let q = hb;
      while (q < masked.length && (masked[q] === ' ' || masked[q] === '	')) q++;
      if (masked[q] === '<' && !fr.title && !fr.opts) { const n = groupEnd(masked, q, '<', '>'); if (n > 0) hb = n; }
      else if (masked[q] === '<' && (fr.title || fr.opts)) { const n = groupEnd(masked, q, '<', '>'); if (n > 0 && !masked.slice(hb, q).includes('\n')) hb = n; }
      fr.bodyStart = hb;
      void i;
      stack.push(fr);
    } else {
      const fr = stack.pop();
      if (!fr) continue;
      fr.endStart = m.index;
      fr.end = m.index + m[0].length;
      fr.bodyEnd = m.index;
      frames.push(fr);
    }
  }
  return frames;
}

export function enclosingFrame(src, pos) {
  let best = null;
  for (const fr of scanFrames(src)) {
    if (fr.start <= pos && pos <= fr.end) {
      if (!best || fr.start >= best.start) best = fr;
    }
  }
  return best;
}

// ---- 1. Insert Beamer Frame --------------------------------------------------------------------

export function insertBeamerFrameEdit(src, a, b) {
  const eol = eolOf(src);
  const hasSel = b > a;
  if (!hasSel) {
    const ls = lineStartOf(src, a);
    const le = lineEndOf(src, a);
    const before = src.slice(ls, a);
    const after = src.slice(a, le);
    const indent = /^[ \t]*/.exec(before)[0];
    const atLineStart = !before.trim();
    const restBlank = !after.trim();
    const lines = ['\\begin{frame}{Frame Title}', indent + '  ', indent + '\\end{frame}'];
    let t = lines.join(eol);
    let s = a, e = a;
    if (atLineStart) {
      // (the frame takes the caret's blank line; keep whatever follows on the line)
      s = ls;
      t = indent + t;
    } else {
      t = eol + indent + t;
    }
    if (!restBlank) t += eol + indent;
    else if (le < src.length) { /* the line's end stays */ }
    const titleOff = t.indexOf('{Frame Title}') + 1;
    return { edit: { s, e, t }, sel: { a: s + titleOff, b: s + titleOff + 'Frame Title'.length } };
  }
  // wrap the selection: whole lines, each body line indented two spaces more
  let s = lineStartOf(src, a);
  if (src.slice(s, a).trim()) s = a; // selection starts mid-line: wrap from there
  let e = b;
  const le = lineEndOf(src, b);
  if (!src.slice(b, le).trim() && b > a && src[b - 1] !== '\n') e = b;
  else if (src[b - 1] === '\n') e = b - 1;
  const indent = /^[ \t]*/.exec(src.slice(lineStartOf(src, s)))[0];
  const midLine = s === a && src.slice(lineStartOf(src, a), a).trim();
  const base = midLine ? indentOfLine(src, a) : indent;
  const body = src.slice(s, e).replace(/\r?\n$/, '');
  const bodyLines = body.split(/\r?\n/).map((ln, i) => (i === 0 && midLine ? base + '  ' + ln.trim() : (ln.trim() ? base + '  ' + ln.trim() : '')));
  let t = (midLine ? eol + base : '') + '\\begin{frame}{Frame Title}' + eol + bodyLines.join(eol) + eol + base + '\\end{frame}';
  const titleOff = t.indexOf('{Frame Title}') + 1;
  return { edit: { s, e, t }, sel: { a: s + titleOff, b: s + titleOff + 'Frame Title'.length } };
}

// ---- 2. Split Enclosing Beamer Frame -----------------------------------------------------------

function headerText(src, fr, titleOverride) {
  let head = src.slice(fr.start, fr.bodyStart);
  if (titleOverride != null && fr.title) {
    head = head.slice(0, fr.title.s - fr.start) + '{' + titleOverride + '}' + head.slice(fr.title.e - fr.start);
  }
  return head;
}

export function splitBeamerFrameEdit(src, caret) {
  const fr = enclosingFrame(src, caret);
  if (!fr) return { error: 'no-frame' };
  const eol = eolOf(src);
  // a caret in the header splits at the body's start; one in \end{frame} at the body's end
  let pos = Math.max(fr.bodyStart, Math.min(caret, fr.bodyEnd));
  let ls = lineStartOf(src, pos);
  if (ls < fr.bodyStart) ls = fr.bodyStart;
  const splitAt = ls;
  const first = src.slice(fr.bodyStart, splitAt);
  const second = src.slice(splitAt, fr.bodyEnd);
  const endIndent = /^[ \t]*$/.test(src.slice(lineStartOf(src, fr.endStart), fr.endStart)) ? src.slice(lineStartOf(src, fr.endStart), fr.endStart) : '';
  const frameIndent = indentOfLine(src, fr.start);
  const endLine = src.slice(fr.endStart, fr.end);

  let firstBody = first;
  if (!firstBody.trim()) firstBody = eol + endIndent;
  else if (!/\n[ \t]*$/.test(firstBody)) firstBody += eol + endIndent;
  let secondBody = second;
  if (splitAt === fr.bodyStart) {
    // nothing above the caret's line: the first frame is empty
  }
  if (!secondBody.trim()) secondBody = eol + endIndent;
  else if (/^[ \t]/.test(secondBody)) secondBody = eol + secondBody;
  else if (!/^\s*\n/.test(secondBody)) secondBody = eol + frameIndent + '  ' + secondBody;
  else if (/^[^\S\n]*\n/.test(secondBody)) secondBody = secondBody.replace(/^[^\S\n]*\n/, '');
  if (secondBody.trim() && !/\n[ \t]*$/.test(secondBody)) secondBody += eol + endIndent;

  const head1 = headerText(src, fr);
  const head2 = fr.title ? headerText(src, fr, fr.title.inner.replace(/\s+$/, '') + ' (cont.)') : headerText(src, fr);
  const t = head1 + firstBody + endLine + eol + frameIndent + head2 + secondBody + endLine;
  const s = fr.start;
  const e = fr.end;
  // caret: at the start of its line in the second frame
  const secondStart = s + (head1 + firstBody + endLine + eol + frameIndent + head2).length;
  const lead = secondBody.length - secondBody.replace(/^[ \t\r\n]*/, '').length;
  const caretOut = secondStart + lead;
  return { edits: [{ s, e, t }], caret: caretOut, hadTitle: !!fr.title };
}

// ---- 3. Toggle [fragile] -----------------------------------------------------------------------

function splitOptions(inner) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') { if (depth > 0) depth--; }
    else if (ch === ',' && depth === 0) { parts.push(inner.slice(start, i)); start = i + 1; }
  }
  parts.push(inner.slice(start));
  return parts;
}

export function toggleBeamerFragileEdit(src, caret) {
  const fr = enclosingFrame(src, caret);
  if (!fr) return { error: 'no-frame' };
  if (!fr.opts) {
    return { edits: [{ s: fr.afterBegin, e: fr.afterBegin, t: '[fragile]' }], action: 'add', caret };
  }
  const parts = splitOptions(fr.opts.inner);
  const isFragile = (p) => /^fragile\s*(=.*)?$/s.test(p.trim());
  const idx = parts.findIndex(isFragile);
  let next;
  let action;
  if (idx >= 0) {
    const kept = parts.filter((_, i) => i !== idx).map((p) => p.trim()).filter((p) => p.length);
    action = 'remove';
    if (!kept.length) return { edits: [{ s: fr.opts.s, e: fr.opts.e, t: '' }], action, caret: adjustFor(caret, fr.opts.s, fr.opts.e, '') };
    next = kept.join(',');
  } else {
    const kept = parts.map((p) => p.trim()).filter((p) => p.length);
    next = kept.length ? kept.join(',') + ',fragile' : 'fragile';
    action = 'add';
  }
  const edit = { s: fr.opts.s + 1, e: fr.opts.e - 1, t: next };
  return { edits: [edit], action, caret: adjustFor(caret, edit.s, edit.e, edit.t) };
}

function adjustFor(pos, s, e, t) {
  if (pos <= s) return pos;
  if (pos >= e) return pos + t.length - (e - s);
  return s + t.length;
}
