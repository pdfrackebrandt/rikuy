// Power-user UI/UX wave 30: Float, Caption & Placement Ergonomics (Tell Me only).
//   - Cycle Enclosing Float Placement: [htbp] -> [t] -> [b] -> [H] -> [p] -> [htbp]
//   - Toggle Single-Column / Two-Column Float (*)
//   - Swap Caption Above / Below Enclosing Float Body
// Every result is a list of edits on the file's source, committed as one Undo step.

import { scanEnvironments } from '../mathdelims.js';
import { maskIgnoredExtended } from './mathclean.js';

const FLOATS = new Set(['figure', 'figure*', 'table', 'table*']);
export const PLACEMENT_CYCLE = ['htbp', 't', 'b', 'H', 'p'];

function balanced(s, i, o = '{', c = '}') {
  if (s[i] !== o) return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === o) d++;
    else if (s[k] === c && --d === 0) return k + 1;
    else if (o === '[' && s[k] === '{') { const e = balanced(s, k); if (e < 0) return -1; k = e - 1; }
  }
  return -1;
}

// Innermost float (figure/figure*/table/table*) containing the caret or selection.
export function enclosingFloat(src, a, b = a) {
  const envs = scanEnvironments(src).filter((e) => FLOATS.has(e.name));
  const pick = (pos) => {
    let best = null;
    for (const e of envs) {
      if (e.beginStart <= pos && pos <= e.endEnd && (!best || e.endEnd - e.beginStart < best.endEnd - best.beginStart)) best = e;
    }
    return best;
  };
  let env = pick(a) || (b > a ? pick(b) : null);
  if (!env && b > a) env = envs.filter((e) => e.beginStart >= a && e.endEnd <= b).sort((x, y) => x.beginStart - y.beginStart)[0] || null;
  return env;
}

function placementOf(masked, env) {
  let i = env.beginRawEnd;
  while (masked[i] === ' ' || masked[i] === '\t') i++;
  if (masked[i] !== '[') return null;
  const e = balanced(masked, i, '[', ']');
  if (e < 0) return null;
  return { s: i, e, spec: masked.slice(i + 1, e - 1).replace(/\s+/g, '') };
}

export function cycleFloatPlacementEdits(src, a, b = a) {
  const env = enclosingFloat(src, a, b);
  if (!env) return { error: 'nofloat' };
  const masked = maskIgnoredExtended(src);
  const p = placementOf(masked, env);
  let next, edit;
  if (!p) {
    next = 'htbp';
    edit = { s: env.beginRawEnd, e: env.beginRawEnd, t: '[htbp]' };
  } else {
    const k = PLACEMENT_CYCLE.indexOf(p.spec);
    next = k < 0 ? 'htbp' : PLACEMENT_CYCLE[(k + 1) % PLACEMENT_CYCLE.length];
    edit = { s: p.s, e: p.e, t: '[' + next + ']' };
  }
  return { edits: [edit], next, name: env.name, had: !!p };
}

export function toggleFloatStarEdits(src, a, b = a) {
  const env = enclosingFloat(src, a, b);
  if (!env) return { error: 'nofloat' };
  const starred = env.name.endsWith('*');
  const next = starred ? env.name.slice(0, -1) : env.name + '*';
  return {
    edits: [
      { s: env.nameStart, e: env.nameEnd, t: next },
      { s: env.endNameStart, e: env.endNameEnd, t: next },
    ],
    from: env.name, to: next, starred,
  };
}

const lineStart = (src, p) => src.lastIndexOf('\n', Math.max(0, p - 1)) + 1;
function lineEnd(src, p) { const i = src.indexOf('\n', p); return i < 0 ? src.length : i; }
const indentOf = (line) => (/^[ \t]*/.exec(line) || [''])[0];

// \caption, \caption*, with optional [..] and the braced text: { s, e }
function findCaption(masked, from, to) {
  const re = /\\caption\*?(?![A-Za-z@])/g;
  re.lastIndex = from;
  for (let m; (m = re.exec(masked)) && m.index < to;) {
    let i = m.index + m[0].length;
    while (i < to && (masked[i] === ' ' || masked[i] === '\t')) i++;
    if (masked[i] === '[') { const n = balanced(masked, i, '[', ']'); if (n < 0) continue; i = n; while (i < to && /\s/.test(masked[i])) i++; }
    if (masked[i] !== '{') continue;
    const n = balanced(masked, i);
    if (n < 0 || n > to) continue;
    return { s: m.index, e: n };
  }
  return null;
}

// a \label{...} right after the caption on the same line or the next line
function followingLabel(masked, from, to) {
  let i = from;
  let nl = 0;
  while (i < to && /[ \t\n]/.test(masked[i])) { if (masked[i] === '\n' && ++nl > 1) return null; i++; }
  if (i >= to || !masked.startsWith('\\label', i)) return null;
  let j = i + 6;
  while (j < to && (masked[j] === ' ' || masked[j] === '\t')) j++;
  if (masked[j] !== '{') return null;
  const n = balanced(masked, j);
  if (n < 0 || n > to) return null;
  return { s: i, e: n };
}

export function toggleCaptionPositionEdits(src, a, b = a) {
  const env = enclosingFloat(src, a, b);
  if (!env) return { error: 'nofloat' };
  const masked = maskIgnoredExtended(src);
  const bodyS = env.beginEnd, bodyE = env.endStart;
  const cap = findCaption(masked, bodyS, bodyE);
  if (!cap) return { error: 'nocaption' };
  const lab = followingLabel(masked, cap.e, bodyE);
  const blockE = lab ? lab.e : cap.e;
  const block = src.slice(cap.s, blockE);

  // removal range: the block's whole lines when only whitespace surrounds it on its lines
  const ls = lineStart(src, cap.s), le = lineEnd(src, blockE);
  const ownLines = !masked.slice(ls, cap.s).trim() && !masked.slice(blockE, le).trim();
  let rs, re_;
  if (ownLines) {
    rs = ls;
    re_ = le < bodyE ? le + 1 : le;
    if (le >= bodyE) { // last line of the body without newline: also drop the newline before it
      rs = ls > bodyS && src[ls - 1] === '\n' ? ls - 1 : ls;
    }
  } else {
    rs = cap.s;
    re_ = blockE;
    while (rs > bodyS && (src[rs - 1] === ' ' || src[rs - 1] === '\t')) rs--;
    if (rs > bodyS && src[rs - 1] === '\n' && !masked.slice(blockE, lineEnd(src, blockE)).trim()) {
      re_ = lineEnd(src, blockE);
    }
  }

  // where is the caption now? at the top when only \centering-like commands and whitespace precede it
  const before = masked.slice(bodyS, cap.s)
    .replace(/\\(centering|Centering|captionsetup(?![A-Za-z@])\s*(\[[^\]]*\])?\s*\{[^{}]*\}|ContinuedFloat|small|footnotesize|normalsize)(?![A-Za-z@])?/g, ' ');
  const atTop = !before.trim();

  // keep the caption's own indentation when it sat on its own line(s); else the float's indent + 2
  const indent = ownLines ? indentOf(src.slice(ls, cap.s)) : indentOf(src.slice(lineStart(src, env.beginStart), env.beginStart)) + '  ';
  const edits = [{ s: rs, e: re_, t: '' }];
  let where;
  if (atTop) {
    // move to the bottom: right before \end{...}
    where = 'below';
    const endLs = lineStart(src, env.endStart);
    if (endLs > bodyS && !masked.slice(endLs, env.endStart).trim()) {
      edits.push({ s: endLs, e: endLs, t: indent + block + '\n' });
    } else {
      edits.push({ s: env.endStart, e: env.endStart, t: '\n' + indent + block + '\n' });
    }
  } else {
    // move to the top: after \begin{...}[..] and a leading \centering if present
    where = 'above';
    let i = bodyS;
    while (i < bodyE && /[ \t\n]/.test(masked[i])) i++;
    let anchorLineEnd;
    const cm = /^\\(centering|Centering)(?![A-Za-z@])/.exec(masked.slice(i, bodyE));
    if (cm) {
      anchorLineEnd = lineEnd(src, i + cm[0].length);
      const rest = masked.slice(i + cm[0].length, anchorLineEnd);
      if (rest.trim()) {
        // \centering shares its line with content: insert after \centering on that line
        edits.push({ s: i + cm[0].length, e: i + cm[0].length, t: ' ' + block });
        return { edits, where, name: env.name };
      }
    } else {
      anchorLineEnd = lineEnd(src, env.beginRawEnd);
      // content on the \begin line itself
      const afterHdr = masked.slice(bodyS, anchorLineEnd);
      if (afterHdr.trim()) {
        edits.push({ s: bodyS, e: bodyS, t: '\n' + indent + block });
        return { edits, where, name: env.name };
      }
    }
    if (anchorLineEnd < bodyE) edits.push({ s: anchorLineEnd + 1, e: anchorLineEnd + 1, t: indent + block + '\n' });
    else edits.push({ s: anchorLineEnd, e: anchorLineEnd, t: '\n' + indent + block });
  }
  return { edits, where, name: env.name };
}
