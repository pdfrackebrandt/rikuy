// Power-user UI/UX wave 66: Vector, norm & inner-product notation ergonomics (Tell Me only).
//   - Cycle Vector Font Style at Caret
//   - Insert or Cycle Norm / Inner Product
//   - Audit Vector & Blackboard Notation (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { braceArg } from './urlergo60.js';
import { findEnvironments, inMath } from './eqalign60.js';

const VEC_STYLES = ['mathbf', 'boldsymbol', 'vec'];

function isEscaped(s, i) {
  let k = 0;
  for (let j = i - 1; j >= 0 && s[j] === '\\'; j--) k++;
  return (k & 1) === 1;
}

// ---- 1. Cycle Vector Font Style at Caret --------------------------------------------------------

const IDENT_RE = /^(?:\\[A-Za-z]+|[A-Za-z]|\\[A-Za-z]+)$/;

function enclosingStyle(src, masked, a, b) {
  // \cmd{ ... } whose argument exactly spans [a, b] (allowing spaces just inside braces)
  for (const cmd of VEC_STYLES) {
    const re = new RegExp('\\\\' + cmd + '\\s*(?=\\{)', 'g');
    for (let m; (m = re.exec(masked));) {
      const g = braceArg(src, m.index + m[0].length);
      if (!g) continue;
      const inner = src.slice(g.open + 1, g.close - 1);
      const lead = inner.length - inner.trimStart().length;
      const trail = inner.length - inner.trimEnd().length;
      if (a >= g.open + 1 && b <= g.close - 1 && a <= g.open + 1 + lead + (inner.trim() ? 0 : 0) && b >= g.close - 1 - trail) {
        if (a === b ? (a >= g.open + 1 && a <= g.close - 1) : true) {
          return { cmd, start: m.index, open: g.open, close: g.close, inner: inner.trim(), innerStart: g.open + 1 + lead };
        }
      }
    }
  }
  return null;
}

function styleAtCaret(src, masked, pos) {
  for (const cmd of VEC_STYLES) {
    const re = new RegExp('\\\\' + cmd + '\\s*(?=\\{)', 'g');
    for (let m; (m = re.exec(masked));) {
      const g = braceArg(src, m.index + m[0].length);
      if (!g) continue;
      if (pos >= m.index && pos <= g.close) return { cmd, start: m.index, open: g.open, close: g.close, inner: src.slice(g.open + 1, g.close - 1).trim() };
    }
  }
  return null;
}

function identifierAt(src, pos) {
  // macro \name touching pos, else a single letter
  let i = pos;
  if (i < src.length && /[A-Za-z]/.test(src[i])) {
    let s = i, e = i + 1;
    while (s > 0 && /[A-Za-z]/.test(src[s - 1])) s--;
    if (s > 0 && src[s - 1] === '\\' && !isEscaped(src, s - 1)) return { s: s - 1, e: s + (src.slice(s).match(/^[A-Za-z]+/) || [''])[0].length };
    while (e < src.length && /[A-Za-z]/.test(src[e])) e++;
    if (e - s === 1) return { s, e };
    return null;
  }
  if (i > 0 && /[A-Za-z]/.test(src[i - 1])) {
    let s = i - 1;
    while (s > 0 && /[A-Za-z]/.test(src[s - 1])) s--;
    if (s > 0 && src[s - 1] === '\\' && !isEscaped(src, s - 1)) {
      let e = s;
      while (e < src.length && /[A-Za-z]/.test(src[e])) e++;
      return { s: s - 1, e };
    }
    if (i - s === 1 && !(i < src.length && /[A-Za-z]/.test(src[i]))) return { s, e: i };
    return null;
  }
  if (src[i] === '\\') {
    const m = /^\\[A-Za-z]+/.exec(src.slice(i));
    if (m) return { s: i, e: i + m[0].length };
  }
  return null;
}

export function cycleVectorStyleEdits(src, a, b) {
  src = String(src || '');
  a = Math.max(0, Math.min(a, src.length));
  b = Math.max(a, Math.min(b, src.length));
  const masked = maskIgnoredExtended(src);
  const wrap = (cmd, text) => '\\' + cmd + '{' + text + '}';

  if (b > a) {
    const sel = src.slice(a, b).trim();
    const lead = src.slice(a, b).length - src.slice(a, b).trimStart().length;
    const st = enclosingStyle(src, masked, a + lead, a + lead + sel.length);
    if (st && st.inner === sel || (st && /^\s*$/.test(src.slice(st.open + 1, a + lead)) === false && false)) {
      // selection is the whole argument of a style
    }
    const m = /^\\(mathbf|boldsymbol|vec)\s*\{([\s\S]*)\}$/.exec(sel);
    if (m && braceArg(sel, sel.indexOf('{')) && braceArg(sel, sel.indexOf('{')).close === sel.length) {
      return restyle(a + lead, a + lead + sel.length, m[1], m[2].trim(), a, b, src);
    }
    if (st && src.slice(st.open + 1, st.close - 1).trim() === sel) {
      return restyle(st.start, st.close, st.cmd, st.inner, a, b, src);
    }
    if (!IDENT_RE.test(sel) && !/^[^\\{}\s]+$/.test(sel)) return { error: 'nosel' };
    if (!inMath(src, a + lead) && !/^\$/.test(sel)) return { error: 'nomath' };
    const t = wrap('mathbf', sel);
    return { edits: [{ s: a + lead, e: a + lead + sel.length, t }], sel: { a: a + lead, b: a + lead + t.length }, style: 'mathbf' };
  }

  const st = styleAtCaret(src, masked, a);
  if (st) return restyle(st.start, st.close, st.cmd, st.inner, a, b, src);
  if (!inMath(src, a)) return { error: 'nomath' };
  const id = identifierAt(src, a);
  if (!id) return { error: 'noident' };
  const text = src.slice(id.s, id.e);
  if (/^\\(mathbf|boldsymbol|vec|left|right|frac|begin|end)$/.test(text)) return { error: 'noident' };
  const t = wrap('mathbf', text);
  return { edits: [{ s: id.s, e: id.e, t }], sel: { a: id.s, b: id.s + t.length }, style: 'mathbf' };
}

function restyle(s, e, cmd, inner, a, b, src) {
  const idx = VEC_STYLES.indexOf(cmd);
  const next = idx + 1 < VEC_STYLES.length ? VEC_STYLES[idx + 1] : null;
  const t = next ? '\\' + next + '{' + inner + '}' : inner;
  let sel;
  if (b > a) sel = { a: s, b: s + t.length };
  const pos = Math.min(s + t.length, s + Math.max(0, a - s) + (t.length - (e - s) > 0 ? 0 : 0));
  return { edits: [{ s, e, t }], sel, pos: b > a ? null : Math.max(s, Math.min(s + t.length, a + (t.length - (e - s)))), style: next || 'plain' };
}

// ---- 2. Insert or Cycle Norm / Inner Product ----------------------------------------------------

function skipSp(s, i) { while (i < s.length && /\s/.test(s[i])) i++; return i; }

// Find norm / inner product / abs constructs: { kind, start, end, openEnd, closeStart, body }
export function findNormLike(src) {
  const masked = maskIgnoredExtended(src);
  const out = [];
  const re = /\\left\s*(\\\||\\langle|\||\\lvert|\\vert)/g;
  for (let m; (m = re.exec(masked));) {
    const openTok = m[1];
    let i = m.index + m[0].length;
    // find matching \right at same left depth
    const scan = /\\(left|right)\s*(\\\||\\rangle|\||\\rvert|\\vert|\\langle)?/g;
    scan.lastIndex = i;
    let depth = 0, close = null;
    for (let k; (k = scan.exec(masked));) {
      if (k[1] === 'left') depth++;
      else if (depth > 0) depth--;
      else { close = k; break; }
    }
    if (!close) continue;
    const closeTok = close[2] || '';
    const closeEnd = close.index + close[0].length;
    let kind = null, end = closeEnd;
    if (openTok === '\\|' && closeTok === '\\|') {
      kind = 'norm';
      let j = skipSp(masked, closeEnd);
      if (masked[j] === '_') {
        j++;
        if (masked[j] === '{') { const g = braceArg(masked, j); j = g ? g.close : j + 1; } else j++;
        end = j;
      }
    } else if (openTok === '\\langle' && closeTok === '\\rangle') kind = 'inner';
    else if ((openTok === '|' || openTok === '\\lvert' || openTok === '\\vert') && (closeTok === '|' || closeTok === '\\rvert' || closeTok === '\\vert')) kind = 'abs';
    if (!kind) continue;
    out.push({ kind, start: m.index, end, bodyStart: i, bodyEnd: close.index, body: src.slice(i, close.index).trim() });
  }
  return out;
}

function splitTopComma(body) {
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === ',' && depth === 0) return [body.slice(0, i).trim(), body.slice(i + 1).trim()];
  }
  return null;
}

function render(kind, body) {
  if (kind === 'norm') return '\\left\\| ' + body + ' \\right\\|_2';
  if (kind === 'inner') {
    const parts = splitTopComma(body);
    const inner = parts ? parts[0] + ', ' + parts[1] : body + ', y';
    return '\\left\\langle ' + inner + ' \\right\\rangle';
  }
  const parts = splitTopComma(body);
  return '\\left| ' + (parts ? parts[0] : body) + ' \\right|';
}

const NEXT = { norm: 'inner', inner: 'abs', abs: 'norm' };

export function insertOrCycleNormEdits(src, a, b) {
  src = String(src || '');
  a = Math.max(0, Math.min(a, src.length));
  b = Math.max(a, Math.min(b, src.length));
  const pos = a;
  const found = findNormLike(src).filter((x) => (b > a ? x.start <= a && x.end >= b : pos >= x.start && pos <= x.end));
  found.sort((x, y) => (x.end - x.start) - (y.end - y.start));
  const hit = found[0];
  if (hit) {
    const next = NEXT[hit.kind];
    let body = hit.body;
    const t = render(next, body || 'x');
    return { edits: [{ s: hit.start, e: hit.end, t }], sel: b > a ? { a: hit.start, b: hit.start + t.length } : null, pos: hit.start + t.length, mode: next };
  }
  const sel = b > a ? src.slice(a, b).trim() : '';
  const body = sel || 'x';
  const core = render('norm', body);
  const math = inMath(src, a) || (b > a && /^\$.*\$$/s.test(sel));
  const t = math ? core : '$' + core + '$';
  const k = a + t.indexOf(body);
  return { edits: [{ s: a, e: b, t }], sel: { a: k, b: k + body.length }, mode: 'norm', wrapped: !math };
}

// ---- 3. Audit Vector & Blackboard Notation (read-only) ------------------------------------------

const MATH_ENVS = ['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*', 'displaymath', 'math', 'aligned', 'split', 'flalign', 'flalign*', 'alignat', 'alignat*', 'cases', 'array'];

function mathRanges(src, masked) {
  const ranges = [];
  for (const e of findEnvironments(src, MATH_ENVS)) ranges.push([e.bodyStart, e.bodyEnd]);
  const opens = [];
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') {
      const n = masked[i + 1];
      if (n === '(' || n === '[') opens.push({ kind: n, at: i + 2 });
      else if (n === ')' || n === ']') {
        for (let k = opens.length - 1; k >= 0; k--) {
          if ((n === ')' && opens[k].kind === '(') || (n === ']' && opens[k].kind === '[')) { ranges.push([opens[k].at, i]); opens.length = k; break; }
        }
      }
      i++;
      continue;
    }
    if (c === '$') {
      const dd = masked[i + 1] === '$';
      const kind = dd ? '$$' : '$';
      const top = opens.length ? opens[opens.length - 1] : null;
      if (top && top.kind === kind) { ranges.push([top.at, i]); opens.pop(); }
      else opens.push({ kind, at: i + (dd ? 2 : 1) });
      if (dd) i++;
    }
  }
  return ranges;
}

function loadsPackage(maskedMain, names) {
  const re = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
  for (let m; (m = re.exec(maskedMain));) {
    const list = m[1].split(',').map((x) => x.trim());
    if (names.some((n) => list.includes(n))) return true;
  }
  return false;
}

export function auditVectorNotation(mainSrc, src) {
  mainSrc = String(mainSrc || '');
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const maskedMain = maskIgnoredExtended(mainSrc);
  const rows = [];
  const add = (kind, title, detail, pos) => rows.push({ kind, title, detail, pos, line: lineOf(src, pos) });
  const ranges = mathRanges(src, masked);
  const inM = (p) => ranges.some(([s, e]) => p >= s && p < e);

  for (const m of masked.matchAll(/\\(bf|rm|it|tt)(?![A-Za-z@])/g)) {
    if (!inM(m.index)) continue;
    const map = { bf: '\\mathbf{...} or \\boldsymbol{...}', rm: '\\mathrm{...}', it: '\\mathit{...}', tt: '\\mathtt{...}' };
    add('obsolete', 'Obsolete math font switch \\' + m[1], 'Line ' + lineOf(src, m.index) + ': \\' + m[1] + ' is an obsolete TeX font switch inside math; use ' + map[m[1]] + '.', m.index);
  }

  const bb = [...masked.matchAll(/\\mathbb(?![A-Za-z@])/g)];
  if (bb.length && !loadsPackage(maskedMain + '\n' + masked, ['amssymb', 'amsfonts', 'unicode-math', 'mathabx', 'bbm'])) {
    add('mathbb', '\\mathbb without amssymb / amsfonts', 'Line ' + lineOf(src, bb[0].index) + ': \\mathbb needs \\usepackage{amssymb} (or amsfonts) in the preamble.', bb[0].index);
  }
  const bs = [...masked.matchAll(/\\boldsymbol(?![A-Za-z@])/g)];
  if (bs.length && !loadsPackage(maskedMain + '\n' + masked, ['amsmath', 'bm', 'unicode-math', 'mathtools'])) {
    add('boldsymbol', '\\boldsymbol without amsmath / bm', 'Line ' + lineOf(src, bs[0].index) + ': \\boldsymbol needs \\usepackage{amsmath} (or bm) in the preamble.', bs[0].index);
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { rows };
}

export function openVectorNotationAudit(app, f, mainSrc, src) {
  const res = auditVectorNotation(mainSrc, src);
  const n = res.rows.length;
  const summary = n + ' vector / blackboard notation ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-vecnot66', 'Vector & Blackboard Notation Audit', summary, res.rows, 'Vector and blackboard notation looks clean in ' + f + '.');
}
