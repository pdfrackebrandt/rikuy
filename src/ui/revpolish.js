// Power-user UI/UX wave 29: Revise-and-Resubmit Polish.
//   - Insert Reviewer Comment & Response Block
//   - Toggle Revision Highlight (\textcolor{blue}{...})
//   - Accept All Revision Highlights (\textcolor{blue}{...} -> plain)

import { maskIgnored } from './refinspector.js';
import { eolOf } from '../preamble.js';

function balancedEnd(s, open) {
  if (s[open] !== '{') return -1;
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === '{') depth++;
    else if (s[i] === '}') { depth--; if (depth === 0) return i + 1; }
  }
  return -1;
}

function bodyBounds(masked) {
  const b = /\\begin\s*\{document\}/.exec(masked);
  const start = b ? b.index + b[0].length : 0;
  const e = /\\end\s*\{document\}/.exec(masked);
  const end = e && e.index >= start ? e.index : masked.length;
  return { start, end };
}

// ---- Insert Reviewer Comment & Response Block --------------------------------------------------

export function reviewerBlockEdit(src, caret) {
  const eol = eolOf(src);
  const ls = src.lastIndexOf('\n', Math.max(0, caret - 1)) + 1;
  let le = src.indexOf('\n', caret);
  if (le < 0) le = src.length;
  const indent = (src.slice(ls, caret).match(/^[ \t]*/) || [''])[0];
  const atLineStart = /^[ \t]*$/.test(src.slice(ls, caret));
  const atLineEnd = /^[ \t\r]*$/.test(src.slice(caret, le));
  const comment = 'Reviewer comment';
  const lines = [
    '\\paragraph{Reviewer Comment.} ' + comment + '% rikuy: placeholder {' + comment + '}',
    '',
    '\\paragraph{Response.} Response% rikuy: placeholder {Response}',
    '\\begin{quote}',
    'Quoted text% rikuy: placeholder {Quoted text}',
    '\\end{quote}',
  ];
  const block = lines.map((l) => (l ? indent + l : '')).join(eol);
  let s = caret, e = caret, t = block;
  if (atLineStart && atLineEnd) {
    // an empty line: replace it
    s = ls; e = le;
  } else if (atLineStart) {
    t = block + eol;
  } else if (atLineEnd) {
    t = eol + block;
    s = e = caret;
  } else {
    t = eol + block + eol;
  }
  const phS = s + t.indexOf(comment);
  return { edit: { s, e, t }, sel: { a: phS, b: phS + comment.length } };
}

// ---- Toggle Revision Highlight -----------------------------------------------------------------

export function findTextcolors(src) {
  const masked = maskIgnored(src);
  const out = [];
  const re = /\\textcolor\s*(?:\[[^\]]*\]\s*)?\{([^{}]*)\}\s*\{/g;
  for (let m; (m = re.exec(masked));) {
    const open = m.index + m[0].length - 1;
    const end = balancedEnd(masked, open);
    if (end < 0) continue;
    out.push({ s: m.index, color: m[1].trim(), open, innerS: open + 1, innerE: end - 1, e: end, blue: /^blue$/i.test(m[1].trim()) && !m[0].includes('[') });
  }
  return out;
}

export function toggleRevisionHighlightEdit(src, a, b) {
  const spans = findTextcolors(src);
  const probe = a;
  const inside = spans.filter((sp) => sp.s <= probe && probe <= sp.e && (b <= sp.e || b === a))
    .sort((x, y) => (x.e - x.s) - (y.e - y.s));
  // a selection that is exactly the whole \textcolor{..}{..} also unwraps
  const whole = b > a ? spans.find((sp) => sp.s === a && sp.e === b) : null;
  const hit = whole || inside.find((sp) => b <= sp.e) || (b > a ? null : inside[0]);
  if (hit) {
    const inner = src.slice(hit.innerS, hit.innerE);
    const edits = [{ s: hit.s, e: hit.innerS, t: '' }, { s: hit.innerE, e: hit.e, t: '' }];
    const shift = hit.innerS - hit.s;
    const map = (p) => Math.max(hit.s, Math.min(p - shift, hit.s + inner.length));
    return { edits, action: 'unwrap', sel: b > a ? { a: map(a), b: map(b) } : null, caret: map(a) };
  }
  if (b <= a || !src.slice(a, b).trim()) return { error: 'no-selection' };
  let s = a, e = b;
  while (s < e && /\s/.test(src[s])) s++;
  while (e > s && /\s/.test(src[e - 1])) e--;
  const open = '\\textcolor{blue}{';
  return { edits: [{ s, e, t: open + src.slice(s, e) + '}' }], action: 'wrap', sel: { a: s + open.length, b: e + open.length } };
}

// ---- Accept All Revision Highlights ------------------------------------------------------------

export function acceptRevisionHighlightsEdits(src) {
  const masked = maskIgnored(src);
  const { start, end } = bodyBounds(masked);
  const marks = findTextcolors(src).filter((m) => m.blue && m.s >= start && m.s < end);
  const edits = [];
  for (const m of marks) {
    edits.push({ s: m.s, e: m.innerS, t: '' });
    edits.push({ s: m.innerE, e: m.e, t: '' });
  }
  return { edits, count: marks.length };
}
