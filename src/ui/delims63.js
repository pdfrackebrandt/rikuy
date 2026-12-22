// Power-user UI/UX wave 63: Math delimiters, \left/\right sizing & bracket balance ergonomics (Tell Me only).
//   - Upgrade Parens to \left \right Sizing (toggle)
//   - Cycle Big Delimiter Size at Caret
//   - Audit Unmatched Math Delimiters (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { findEnvironments, inMath } from './eqalign60.js';

const MATH_ENVS = ['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*', 'displaymath', 'math', 'aligned', 'split', 'flalign', 'flalign*', 'alignat', 'alignat*', 'cases', 'array', 'pmatrix', 'bmatrix', 'vmatrix', 'Vmatrix', 'Bmatrix', 'matrix', 'smallmatrix'];
const SIZE_OPEN = { bigl: 1, Bigl: 2, biggl: 3, Biggl: 4 };
const SIZE_CLOSE = { bigr: 1, Bigr: 2, biggr: 3, Biggr: 4 };
const CYCLE = [
  { o: '', c: '' },
  { o: '\\bigl', c: '\\bigr' },
  { o: '\\Bigl', c: '\\Bigr' },
  { o: '\\biggl', c: '\\biggr' },
  { o: '\\Biggl', c: '\\Biggr' },
];

// All math regions [{ s, e, env }] (s/e bound the math body).
export function mathRegions(src) {
  const masked = maskIgnoredExtended(src);
  const out = [];
  for (const e of findEnvironments(src, MATH_ENVS)) {
    if (['array', 'cases', 'aligned', 'split', 'pmatrix', 'bmatrix', 'vmatrix', 'Vmatrix', 'Bmatrix', 'matrix', 'smallmatrix'].includes(e.name)) continue; // inside outer math
    out.push({ s: e.bodyStart, e: e.bodyEnd, env: e.name });
  }
  const covered = (i) => out.some((r) => i >= r.s && i < r.e);
  let i = 0;
  const n = masked.length;
  while (i < n) {
    const c = masked[i];
    if (c === '\\') {
      const nx = masked[i + 1];
      if (nx === '(' || nx === '[') {
        const close = nx === '(' ? '\\)' : '\\]';
        const e = masked.indexOf(close, i + 2);
        if (e < 0) { i += 2; continue; }
        out.push({ s: i + 2, e, env: nx === '(' ? 'inline' : 'display' });
        i = e + 2;
        continue;
      }
      i += 2;
      continue;
    }
    if (c === '$') {
      if (covered(i)) { i++; continue; }
      const dbl = masked[i + 1] === '$';
      const open = dbl ? '$$' : '$';
      let j = i + open.length;
      let e = -1;
      while (j < n) {
        if (masked[j] === '\\') { j += 2; continue; }
        if (masked[j] === '$') { e = j; break; }
        j++;
      }
      if (e < 0) break;
      out.push({ s: i + open.length, e, env: dbl ? 'display' : 'inline' });
      i = e + (dbl && masked[e + 1] === '$' ? 2 : 1);
      continue;
    }
    i++;
  }
  return out.sort((a, b) => a.s - b.s);
}

// Delimiter tokens inside [s, e): [{ kind: 'open'|'close'|'mid', pos, len, delim, size, sizePos, sizeLen }]
// size is the sizing macro preceding the delimiter ('left','right','bigl',...) or ''.
export function delimTokens(src, masked, s, e) {
  const out = [];
  let i = s;
  while (i < e) {
    const c = masked[i];
    if (c === '\\') {
      const m = /^\\([A-Za-z]+)\*?/.exec(masked.slice(i, i + 20));
      if (!m) {
        const nx = masked[i + 1];
        if (nx === '{' || nx === '}') out.push({ kind: nx === '{' ? 'open' : 'close', pos: i, len: 2, delim: '\\' + nx, size: '', sizePos: i, sizeLen: 0 });
        else if (nx === '|') out.push({ kind: 'mid', pos: i, len: 2, delim: '\\|', size: '', sizePos: i, sizeLen: 0 });
        i += 2;
        continue;
      }
      const name = m[1];
      let j = i + m[0].length;
      const isSize = name === 'left' || name === 'right' || name in SIZE_OPEN || name in SIZE_CLOSE || /^(big|Big|bigg|Bigg)[lm]?$/.test(name);
      if (isSize) {
        while (j < e && (masked[j] === ' ' || masked[j] === '\t')) j++;
        const d = delimAt(masked, j);
        if (d) {
          const kind = name === 'left' ? 'open' : name === 'right' ? 'close'
            : name in SIZE_OPEN || /l$/.test(name) ? 'open'
            : name in SIZE_CLOSE || /r$/.test(name) ? 'close'
            : (d.kind === 'mid' ? 'mid' : d.kind);
          out.push({ kind, pos: d.pos, len: d.len, delim: d.delim, size: name, sizePos: i, sizeLen: j - i });
          i = d.pos + d.len;
          continue;
        }
        i = j;
        continue;
      }
      if (name === 'langle' || name === 'lfloor' || name === 'lceil' || name === 'lvert' || name === 'lVert') { out.push({ kind: 'open', pos: i, len: m[0].length, delim: '\\' + name, size: '', sizePos: i, sizeLen: 0 }); i += m[0].length; continue; }
      if (name === 'rangle' || name === 'rfloor' || name === 'rceil' || name === 'rvert' || name === 'rVert') { out.push({ kind: 'close', pos: i, len: m[0].length, delim: '\\' + name, size: '', sizePos: i, sizeLen: 0 }); i += m[0].length; continue; }
      i += m[0].length;
      continue;
    }
    if (c === '(' || c === '[') out.push({ kind: 'open', pos: i, len: 1, delim: c, size: '', sizePos: i, sizeLen: 0 });
    else if (c === ')' || c === ']') out.push({ kind: 'close', pos: i, len: 1, delim: c, size: '', sizePos: i, sizeLen: 0 });
    else if (c === '|') out.push({ kind: 'mid', pos: i, len: 1, delim: '|', size: '', sizePos: i, sizeLen: 0 });
    i++;
  }
  return out;
}

function delimAt(masked, j) {
  const c = masked[j];
  if (c === '(' || c === '[') return { kind: 'open', pos: j, len: 1, delim: c };
  if (c === ')' || c === ']') return { kind: 'close', pos: j, len: 1, delim: c };
  if (c === '|') return { kind: 'mid', pos: j, len: 1, delim: '|' };
  if (c === '.') return { kind: 'mid', pos: j, len: 1, delim: '.' };
  if (c === '\\') {
    if (masked[j + 1] === '{' || masked[j + 1] === '}') return { kind: masked[j + 1] === '{' ? 'open' : 'close', pos: j, len: 2, delim: '\\' + masked[j + 1] };
    if (masked[j + 1] === '|') return { kind: 'mid', pos: j, len: 2, delim: '\\|' };
    const m = /^\\(langle|rangle|lfloor|rfloor|lceil|rceil|lvert|rvert|lVert|rVert|vert|Vert)(?![A-Za-z])/.exec(masked.slice(j, j + 10));
    if (m) return { kind: /^[lr]/.test(m[1]) && m[1] !== 'vert' && m[1] !== 'Vert' ? (m[1][0] === 'l' ? 'open' : 'close') : 'mid', pos: j, len: m[0].length, delim: m[0] };
  }
  return null;
}

const PAIRS = { '(': ')', '[': ']', '\\{': '\\}', '\\langle': '\\rangle', '\\lfloor': '\\rfloor', '\\lceil': '\\rceil', '\\lvert': '\\rvert', '\\lVert': '\\rVert', '|': '|', '\\|': '\\|', '.': '.' };

function matches(openTok, closeTok) {
  if (openTok.delim === '.' || closeTok.delim === '.') return true;
  return PAIRS[openTok.delim] === closeTok.delim;
}

// Pair up delimiter tokens: [{ open, close }]
export function pairDelims(tokens) {
  const stack = [];
  const pairs = [];
  for (const t of tokens) {
    if (t.kind === 'open') stack.push(t);
    else if (t.kind === 'close') {
      // find nearest matching opener
      for (let k = stack.length - 1; k >= 0; k--) {
        if (matches(stack[k], t)) {
          pairs.push({ open: stack[k], close: t });
          stack.length = k;
          break;
        }
      }
    } else if (t.kind === 'mid' && (t.delim === '|' || t.delim === '\\|')) {
      // bars: pair with a previous unmatched bar of the same kind
      const k = stack.findLastIndex ? stack.findLastIndex((x) => x.kind === 'mid' && x.delim === t.delim) : -1;
      if (k >= 0) { pairs.push({ open: stack[k], close: t }); stack.length = k; }
      else stack.push(t);
    }
  }
  return pairs;
}

function regionFor(src, a, b) {
  const regs = mathRegions(src);
  return regs.find((r) => a >= r.s && b <= r.e) || null;
}

// Choose the pair: one exactly spanning the selection, else the innermost enclosing the caret.
function pickPair(pairs, a, b) {
  if (b > a) {
    const exact = pairs.find((p) => (p.open.sizePos === a || p.open.pos === a) && p.close.pos + p.close.len === b);
    if (exact) return exact;
    const inside = pairs.filter((p) => p.open.pos >= a && p.close.pos + p.close.len <= b).sort((x, y) => x.open.pos - y.open.pos);
    if (inside.length) return inside[0];
  }
  const enc = pairs.filter((p) => a > p.open.pos + p.open.len - 1 && a <= p.close.pos + (a === p.close.pos ? 0 : 0) || (a >= p.open.sizePos && a <= p.close.pos + p.close.len && a > p.open.pos - 1 && a >= p.open.sizePos))
    .filter((p) => a >= p.open.sizePos && a <= p.close.pos + p.close.len);
  enc.sort((x, y) => y.open.pos - x.open.pos);
  return enc[0] || null;
}

function contextPairs(src, a, b) {
  const masked = maskIgnoredExtended(src);
  const reg = regionFor(src, a, b);
  if (!reg) return null;
  const tokens = delimTokens(src, masked, reg.s, reg.e);
  return { reg, pairs: pairDelims(tokens) };
}

// ---- 1. Upgrade Parens to \left \right Sizing (toggle) ------------------------------------------

export function toggleLeftRightEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  if (!inMath(src, a)) return { error: 'nomath' };
  const cp = contextPairs(src, a, b);
  if (!cp) return { error: 'nomath' };
  const pair = pickPair(cp.pairs, a, b);
  if (!pair) return { error: 'nopair' };
  const { open, close } = pair;
  const sized = open.size === 'left' || close.size === 'right';
  const edits = [];
  if (sized) {
    if (open.size === 'left') edits.push({ s: open.sizePos, e: open.pos, t: '' });
    if (close.size === 'right') edits.push({ s: close.sizePos, e: close.pos, t: '' });
    return { edits, mode: 'plain', pos: Math.max(open.pos, a - (open.size === 'left' && a > open.sizePos ? open.pos - open.sizePos : 0)) };
  }
  // refuse to add \left in front of another size (cycle command handles those)
  if (open.size || close.size) return { error: 'sized' };
  edits.push({ s: open.pos, e: open.pos, t: '\\left' });
  edits.push({ s: close.pos, e: close.pos, t: '\\right' });
  return { edits, mode: 'left', pos: a + (a > open.pos ? 5 : 0) + (a > close.pos ? 6 : 0) };
}

// ---- 2. Cycle Big Delimiter Size at Caret -------------------------------------------------------

export function cycleBigDelimEdits(src, pos) {
  src = String(src || '');
  if (!inMath(src, pos)) return { error: 'nomath' };
  const cp = contextPairs(src, pos, pos);
  if (!cp) return { error: 'nomath' };
  const pair = pickPair(cp.pairs, pos, pos);
  if (!pair) return { error: 'nopair' };
  const { open, close } = pair;
  const lvl = (t, map) => {
    if (!t.size) return 0;
    if (t.size in map) return map[t.size];
    const m = /^(big|Big|bigg|Bigg)[lm]?$/.exec(t.size);
    if (m) return { big: 1, Big: 2, bigg: 3, Bigg: 4 }[m[1]];
    return -1; // \left / \right
  };
  let cur = lvl(open, SIZE_OPEN);
  if (cur < 0) cur = 0; // \left -> treat as sized; next goes to plain? handled below
  const isLeft = open.size === 'left' || close.size === 'right';
  const next = isLeft ? 0 : (cur + 1) % CYCLE.length;
  const edits = [];
  const so = CYCLE[next].o, sc = CYCLE[next].c;
  const openFrom = open.size ? open.sizePos : open.pos;
  const closeFrom = close.size ? close.sizePos : close.pos;
  edits.push({ s: openFrom, e: open.pos, t: so });
  edits.push({ s: closeFrom, e: close.pos, t: sc });
  const oldOpenLen = open.pos - openFrom;
  let np = pos;
  if (pos > openFrom) np += so.length - oldOpenLen;
  if (pos > closeFrom) np += sc.length - (close.pos - closeFrom);
  return { edits, pos: np, size: so || 'plain' };
}

// ---- 3. Audit Unmatched Math Delimiters (read-only) ---------------------------------------------

export function auditMathDelimiters(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  const add = (kind, title, detail, pos) => rows.push({ kind, title, detail, pos, line: lineOf(src, pos) });
  const regs = mathRegions(src);

  for (const r of regs) {
    const body = masked.slice(r.s, r.e);
    // \left / \right balance
    const lr = [];
    for (const m of body.matchAll(/\\(left|right)(?![A-Za-z@])/g)) lr.push({ k: m[1], p: r.s + m.index });
    const st = [];
    for (const x of lr) {
      if (x.k === 'left') st.push(x);
      else if (st.length) st.pop();
      else add('right-without-left', '\\right without \\left', 'Line ' + lineOf(src, x.p) + ': \\right has no matching \\left.', x.p);
    }
    for (const x of st) add('left-without-right', '\\left without \\right', 'Line ' + lineOf(src, x.p) + ': \\left has no matching \\right.', x.p);

    // \bigl/\bigr size pairs
    const toks = delimTokens(src, masked, r.s, r.e).filter((t) => t.kind !== 'mid' || t.size);
    const stack = [];
    for (const t of toks) {
      if (t.kind === 'open') stack.push(t);
      else if (t.kind === 'close') {
        let k = -1;
        for (let q = stack.length - 1; q >= 0; q--) if (matches(stack[q], t)) { k = q; break; }
        if (k < 0 && stack.length) k = stack.length - 1; // e.g. \bigl( ... \bigr]
        if (k < 0) continue;
        const o = stack[k];
        stack.length = k;
        const lo = o.size in SIZE_OPEN ? SIZE_OPEN[o.size] : 0;
        const lc = t.size in SIZE_CLOSE ? SIZE_CLOSE[t.size] : 0;
        const oSized = o.size in SIZE_OPEN, cSized = t.size in SIZE_CLOSE;
        if (!matches(o, t) && o.delim !== '.' && t.delim !== '.' && PAIRS[o.delim] !== undefined) {
          add('delim-mismatch', 'Mismatched delimiters', 'Line ' + lineOf(src, o.pos) + ': ' + o.delim + ' is closed by ' + t.delim + '.', o.pos);
        }
        if ((oSized || cSized) && lo !== lc) {
          add('size-mismatch', 'Mismatched delimiter sizes', 'Line ' + lineOf(src, o.sizePos) + ': ' + (o.size ? '\\' + o.size : 'plain') + o.delim + ' is closed by ' + (t.size ? '\\' + t.size : 'plain') + t.delim + '.', o.sizePos);
        }
      }
    }

    // \left...\right spanning \\ in align / multline / gather
    if (/^(align|multline|gather|flalign|alignat|eqnarray)/.test(r.env)) {
      const pairs = pairDelims(delimTokens(src, masked, r.s, r.e));
      for (const p of pairs) {
        if (p.open.size !== 'left') continue;
        const inner = body.slice(p.open.pos + p.open.len - r.s, p.close.pos - r.s);
        const br = /(^|[^\\])\\\\/.exec(inner);
        if (br) add('left-right-across-break', '\\left...\\right spans a \\\\ line break', 'Line ' + lineOf(src, p.open.pos) + ': \\left' + p.open.delim + ' ... \\right' + p.close.delim + ' crosses a \\\\ row break in ' + r.env + '; close it before the break.', p.open.pos);
      }
    }

    // unbalanced { }
    let depth = 0, firstOpen = -1;
    for (let i = r.s; i < r.e; i++) {
      const c = masked[i];
      if (c === '\\') { i++; continue; } // \{ \} are delimiters, not groups
      if (c === '{') { if (depth === 0) firstOpen = i; depth++; }
      else if (c === '}') { depth--; if (depth < 0) { add('extra-close-brace', 'Unmatched } in math', 'Line ' + lineOf(src, i) + ': } has no matching { in this math block.', i); depth = 0; } }
    }
    if (depth > 0) add('unclosed-brace', 'Unclosed { in math', 'Line ' + lineOf(src, firstOpen) + ': ' + depth + ' unclosed { in this math block.', firstOpen);
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { rows, regions: regs.length };
}

export function openMathDelimitersAudit(app, f, src) {
  const res = auditMathDelimiters(src);
  const n = res.rows.length;
  const summary = n + ' math delimiter ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-delims63', 'Unmatched Math Delimiters Audit', summary, res.rows, 'Math delimiters are balanced in ' + f + '.');
}
