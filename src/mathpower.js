// Smart Math Transforms & Matrix/Cases Builder (power-user wave 19). Pure source scanners and
// edit builders, % comments left alone:
//   - findMathSpanAt(src, pos): the innermost math span (inline $..$ / \(..\), display $$..$$ /
//     \[..\] / equation, align, gather, multline ...) around the caret
//   - inlineDisplayEdits(src, span, to): inline <-> display, keeping the math content
//   - fractionToggleAt(src, a, b): a/b <-> \frac{a}{b} at the caret or over the selection
//   - matrixText(env, rows, cols), findMatrixAt(src, pos), matrixResizeEdits(...)

import { maskComments } from './mathdelims.js';

const isEsc = (s, i) => { let n = 0; for (let k = i - 1; k >= 0 && s[k] === '\\'; k--) n++; return (n & 1) === 1; };

export const DISPLAY_ENVS = new Set([
  'equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*',
  'eqnarray', 'eqnarray*', 'displaymath', 'flalign', 'flalign*', 'alignat', 'alignat*',
]);
const INLINE_ENVS = new Set(['math']);

// All math spans [{ kind: 'inline'|'display', form, s, e, is, ie, name }] (s..e outer, is..ie inner)
export function scanMathSpans(src) {
  const m = maskComments(src);
  const out = [];
  const n = m.length;
  const re = /\\(begin|end)\s*\{([A-Za-z]+\*?)\}/g;
  const stack = [];
  for (let x; (x = re.exec(m));) {
    if (isEsc(m, x.index)) continue;
    const name = x[2];
    if (x[1] === 'begin') stack.push({ name, s: x.index, is: x.index + x[0].length });
    else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          const o = stack[k];
          stack.splice(k, 1);
          if (DISPLAY_ENVS.has(name) || INLINE_ENVS.has(name)) {
            out.push({ kind: INLINE_ENVS.has(name) ? 'inline' : 'display', form: 'env', name, s: o.s, is: o.is, ie: x.index, e: x.index + x[0].length });
          }
          break;
        }
      }
    }
  }
  let i = 0;
  while (i < n) {
    const c = m[i];
    if (c === '\\') {
      const d = m[i + 1];
      if (d === '(' || d === '[') {
        const want = d === '(' ? ')' : ']';
        let k = i + 2, found = -1;
        while (k < n) {
          if (m[k] === '\\') { if (m[k + 1] === want) { found = k; break; } k += 2; continue; }
          k++;
        }
        if (found >= 0) {
          out.push({ kind: d === '(' ? 'inline' : 'display', form: d === '(' ? '\\(' : '\\[', s: i, is: i + 2, ie: found, e: found + 2 });
          i = found + 2;
          continue;
        }
      }
      i += 2;
      continue;
    }
    if (c === '$') {
      const dbl = m[i + 1] === '$';
      const s = i;
      let k = i + (dbl ? 2 : 1), found = -1;
      while (k < n) {
        if (m[k] === '\\') { k += 2; continue; }
        if (m[k] === '$' && (dbl ? m[k + 1] === '$' : m[k + 1] !== '$' || true)) {
          if (!dbl && m[k - 1] === '$') { k++; continue; }
          found = k; break;
        }
        if (!dbl && m[k] === '\n' && /^[ \t]*\n/.test(m.slice(k + 1, k + 40))) break;
        k++;
      }
      if (found >= 0) {
        const e = found + (dbl ? 2 : 1);
        out.push({ kind: dbl ? 'display' : 'inline', form: dbl ? '$$' : '$', s, is: s + (dbl ? 2 : 1), ie: found, e });
        i = e;
        continue;
      }
      i += dbl ? 2 : 1;
      continue;
    }
    i++;
  }
  return out;
}

export function findMathSpanAt(src, pos, selEnd = pos) {
  const spans = scanMathSpans(src).filter((sp) => sp.s <= pos && selEnd <= sp.e);
  if (!spans.length) {
    // a caret right after the closing delimiter still counts
    const after = scanMathSpans(src).filter((sp) => sp.e === pos);
    return after.length ? after[after.length - 1] : null;
  }
  spans.sort((a, b) => (a.e - a.s) - (b.e - b.s));
  return spans[0];
}

// to: 'display' | 'inline' | undefined (toggle). style: 'bracket' (\[ \]) | 'equation'
export function inlineDisplayEdits(src, sp, to, style = 'bracket') {
  const want = to || (sp.kind === 'inline' ? 'display' : 'inline');
  if (want === sp.kind) return { why: want === 'display' ? 'This is already a display equation.' : 'This is already inline math.' };
  const inner = src.slice(sp.is, sp.ie);
  if (want === 'display') {
    const body = inner.trim();
    const t = style === 'equation' ? '\\begin{equation}\n' + body + '\n\\end{equation}' : '\\[' + body + '\\]';
    return { edits: [{ s: sp.s, e: sp.e, t }], kind: 'display', caret: sp.s + t.length };
  }
  // display -> inline, on one line
  const body = inner.trim().replace(/\s*\n\s*/g, ' ');
  const t = '$' + body + '$';
  return { edits: [{ s: sp.s, e: sp.e, t }], kind: 'inline', caret: sp.s + t.length };
}

// ---- fractions ----------------------------------------------------------------------------------
const SIMPLE = /^(\\[A-Za-z]+\*?|[A-Za-z0-9.]+|(\\[A-Za-z]+|[A-Za-z0-9])((_|)\^?|[_^])?\{?[A-Za-z0-9]+\}?([_^]\{?[A-Za-z0-9]+\}?)?)$/;

function groupFwd(m, start) {
  let k = start;
  while (k < m.length && /[ \t]/.test(m[k])) k++;
  if (k >= m.length) return -1;
  const c = m[k];
  if (c === '{' || c === '(') {
    const close = c === '{' ? '}' : ')';
    let depth = 0;
    for (let j = k; j < m.length; j++) {
      if (isEsc(m, j)) continue;
      if (m[j] === c) depth++;
      else if (m[j] === close) { depth--; if (depth === 0) return scripts(m, j + 1); }
    }
    return -1;
  }
  if (c === '[') return -1;
  if (c === '\\') {
    const cm = /^\\[A-Za-z]+\*?/.exec(m.slice(k));
    if (!cm) return -1;
    let e = k + cm[0].length;
    if (/^\\[dt]?frac$/.test(cm[0]) || cm[0] === '\\sqrt' || cm[0] === '\\binom') {
      if (cm[0] === '\\sqrt' && m[e] === '[') { const q = m.indexOf(']', e); if (q > 0) e = q + 1; }
      const a1 = groupFwd(m, e);
      if (a1 < 0) return scripts(m, e);
      e = a1;
      if (/^\\[dt]?frac$/.test(cm[0]) || cm[0] === '\\binom') { const a2 = groupFwd(m, e); if (a2 > 0) e = a2; }
    }
    return scripts(m, e);
  }
  if (!/[A-Za-z0-9.]/.test(c)) return -1;
  while (k < m.length && /[A-Za-z0-9.]/.test(m[k])) k++;
  return scripts(m, k);
}
function scripts(m, k) {
  for (;;) {
    if (k < m.length && (m[k] === '_' || m[k] === '^')) {
      const j = k + 1;
      if (m[j] === '{') {
        let depth = 0, e = -1;
        for (let q = j; q < m.length; q++) { if (isEsc(m, q)) continue; if (m[q] === '{') depth++; else if (m[q] === '}') { depth--; if (!depth) { e = q + 1; break; } } }
        if (e < 0) return k;
        k = e;
      } else if (j < m.length) {
        if (m[j] === '\\') { const cm = /^\\[A-Za-z]+/.exec(m.slice(j)); k = cm ? j + cm[0].length : j + 1; }
        else k = j + 1;
      } else return k;
    } else return k;
  }
}

function groupBack(m, end) {
  let k = end;
  while (k > 0 && /[ \t]/.test(m[k - 1])) k--;
  if (k === 0) return -1;
  // scripts belong to the token before them: handled by scanning the token start then scripts
  const c = m[k - 1];
  let s = -1;
  if (c === '}' || c === ')') {
    const open = c === '}' ? '{' : '(';
    let depth = 0;
    for (let j = k - 1; j >= 0; j--) {
      if (isEsc(m, j)) continue;
      if (m[j] === c) depth++;
      else if (m[j] === open) {
        depth--;
        if (depth === 0) {
          s = j;
          // a subscript or superscript group belongs to its base: x_{1}, lpha^{2}
          while (s > 0 && (m[s - 1] === '_' || m[s - 1] === '^')) {
            const base = groupBack(m, s - 1);
            if (base < 0) break;
            s = base;
          }
          const cm = /\\[A-Za-z]+\*?$/.exec(m.slice(0, s));
          if (cm && c === '}') {
            s = cm.index;
            // \frac{a}{b}: the first argument comes before
            if (/^\\[dt]?frac$|^\\binom$/.test(cm[0])) { const prev = groupBack(m, s); if (prev >= 0) s = prev; }
          }
          break;
        }
      }
    }
    return s;
  }
  let j = k;
  while (j > 0 && /[A-Za-z0-9.]/.test(m[j - 1])) j--;
  if (j > 0 && m[j - 1] === '\\') return j - 1;
  if (j === k) return -1;
  return j;
}

function braceArg(m, k) {
  while (k < m.length && /\s/.test(m[k])) k++;
  if (m[k] !== '{') {
    if (m[k] === '\\') { const cm = /^\\[A-Za-z]+/.exec(m.slice(k)); return cm ? { s: k, is: k, ie: k + cm[0].length, e: k + cm[0].length } : null; }
    return k < m.length ? { s: k, is: k, ie: k + 1, e: k + 1 } : null;
  }
  let depth = 0;
  for (let q = k; q < m.length; q++) { if (isEsc(m, q)) continue; if (m[q] === '{') depth++; else if (m[q] === '}') { depth--; if (!depth) return { s: k, is: k + 1, ie: q, e: q + 1 }; } }
  return null;
}

function unwrapGroup(t) {
  const v = t.trim();
  if (v.length >= 2 && ((v[0] === '(' && v[v.length - 1] === ')') || (v[0] === '{' && v[v.length - 1] === '}'))) {
    const close = v[0] === '(' ? ')' : '}';
    let depth = 0;
    for (let j = 0; j < v.length; j++) {
      if (isEsc(v, j)) continue;
      if (v[j] === v[0]) depth++;
      else if (v[j] === close) { depth--; if (depth === 0) return j === v.length - 1 ? v.slice(1, -1).trim() : v; }
    }
  }
  return v;
}
const isSimple = (t) => {
  const v = t.trim();
  if (/^(\\(left)?[\(\[\{|]|[\(\[])/.test(v)) return false;
  return !/[+\-=<>]|\\(pm|mp|cdot|times)\b|\s\S/.test(v.replace(/\\[A-Za-z]+/g, 'x')) || /^\\[A-Za-z]+(\{[^}]*\})?$/.test(v);
};
const parenIfNeeded = (t) => (isSimple(t) ? t.trim() : '(' + t.trim() + ')');

function topSlash(sel) {
  let d = 0;
  for (let j = 0; j < sel.length; j++) {
    if (isEsc(sel, j)) continue;
    const c = sel[j];
    if (c === '{' || c === '(' || c === '[') d++;
    else if (c === '}' || c === ')' || c === ']') d--;
    else if (c === '/' && d === 0) return j;
  }
  return -1;
}

export function fractionToggleAt(src, a, b = a) {
  const m = maskComments(src);
  if (b > a) {
    const raw = src.slice(a, b);
    const sel = raw.trim();
    const off = a + raw.indexOf(sel);
    const fm = /^\\[dt]?frac\s*/.exec(sel);
    if (fm) {
      const n1 = braceArg(sel, fm[0].length);
      const n2 = n1 && braceArg(sel, n1.e);
      if (n1 && n2 && !sel.slice(n2.e).trim()) {
        const t = parenIfNeeded(sel.slice(n1.is, n1.ie)) + '/' + parenIfNeeded(sel.slice(n2.is, n2.ie));
        return { edits: [{ s: off, e: off + sel.length, t }], action: 'slash', caret: off + t.length };
      }
    }
    const sl = topSlash(sel);
    if (sl >= 0) {
      const L = unwrapGroup(sel.slice(0, sl)), R = unwrapGroup(sel.slice(sl + 1));
      if (L && R) { const t = '\\frac{' + L + '}{' + R + '}'; return { edits: [{ s: off, e: off + sel.length, t }], action: 'frac', caret: off + t.length }; }
    }
    return { why: 'Select a fraction like a/b or \\frac{a}{b} first.' };
  }
  const sp = findMathSpanAt(src, a);
  if (!sp) return { why: 'Put the caret in a math expression first.' };
  // a slash fraction whose numerator or denominator holds the caret (or beside the slash)
  let slash = -1, bestD = Infinity;
  for (let k = sp.s + 1; k < sp.ie; k++) {
    if (m[k] !== '/' || isEsc(m, k)) continue;
    const ls = groupBack(m, k), rs = groupFwd(m, k + 1);
    if (ls < 0 || rs <= k + 1) continue;
    if (a >= ls && a <= rs) {
      const d = Math.abs(a - k);
      if (d < bestD) { bestD = d; slash = k; }
    }
  }
  if (slash >= 0) {
    const ls = groupBack(m, slash);
    const rs = groupFwd(m, slash + 1);
    if (ls >= 0 && rs > slash + 1) {
      const L = unwrapGroup(src.slice(ls, slash)), R = unwrapGroup(src.slice(slash + 1, rs));
      if (L && R) {
        const t = '\\frac{' + L + '}{' + R + '}';
        return { edits: [{ s: ls, e: rs, t }], action: 'frac', caret: ls + t.length };
      }
    }
  }
  const fr = /\\[dt]?frac(?![A-Za-z])/g;
  let best = null;
  for (let x; (x = fr.exec(m));) {
    if (x.index < sp.s || x.index >= sp.e) continue;
    const n1 = braceArg(m, x.index + x[0].length);
    const n2 = n1 && braceArg(m, n1.e);
    if (!n1 || !n2) continue;
    if (x.index <= a && a <= n2.e && (!best || x.index > best.s)) best = { s: x.index, n1, n2, e: n2.e };
  }
  if (best) {
    const L = src.slice(best.n1.is, best.n1.ie), R = src.slice(best.n2.is, best.n2.ie);
    const t = parenIfNeeded(L) + '/' + parenIfNeeded(R);
    return { edits: [{ s: best.s, e: best.e, t }], action: 'slash', caret: best.s + t.length };
  }
  return { why: 'No fraction (a/b or \\frac{a}{b}) at the caret.' };
}

// ---- matrices -----------------------------------------------------------------------------------
export const MATRIX_ENVS = ['pmatrix', 'bmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'matrix', 'cases', 'aligned'];
const GRID_ENVS = new Set([...MATRIX_ENVS, 'smallmatrix', 'array', 'split', 'align', 'align*', 'gathered', 'cases*']);

export function matrixText(env, rows, cols) {
  const r = Math.max(1, Math.min(20, rows | 0)), c = Math.max(1, Math.min(20, cols | 0));
  const row = Array(c).fill('').join(' & ');
  const lines = [];
  for (let k = 0; k < r; k++) lines.push('  ' + row + (k < r - 1 ? ' \\\\' : ''));
  return '\\begin{' + env + '}\n' + lines.join('\n') + '\n\\end{' + env + '}';
}

export function findMatrixAt(src, pos) {
  const m = maskComments(src);
  const re = /\\(begin|end)\s*\{([A-Za-z]+\*?)\}/g;
  const stack = [], envs = [];
  for (let x; (x = re.exec(m));) {
    if (isEsc(m, x.index)) continue;
    if (x[1] === 'begin') stack.push({ name: x[2], s: x.index, is: x.index + x[0].length });
    else for (let k = stack.length - 1; k >= 0; k--) if (stack[k].name === x[2]) { const o = stack.splice(k, 1)[0]; envs.push({ ...o, ie: x.index, e: x.index + x[0].length }); break; }
  }
  const hit = envs.filter((e) => GRID_ENVS.has(e.name) && e.s <= pos && pos <= e.e).sort((a, b) => (a.e - a.s) - (b.e - b.s));
  if (!hit.length) return null;
  const env = hit[0];
  let bs = env.is;
  if (/^(array|.*\*)$/.test(env.name)) {
    let k = bs;
    while (/\s/.test(m[k])) k++;
    if (m[k] === '[') { const e = m.indexOf(']', k); if (e > 0) k = e + 1; while (/\s/.test(m[k])) k++; }
    if (m[k] === '{') { const g = braceArg(m, k); if (g) bs = g.e; }
  }
  return { ...env, bodyStart: bs, bodyEnd: env.ie };
}

export function matrixGrid(src, mx) {
  const m = maskComments(src);
  const rows = [];
  let envDepth = 0, depth = 0;
  let rowStart = mx.bodyStart, cellStart = mx.bodyStart, cells = [];
  let i = mx.bodyStart;
  while (i < mx.bodyEnd) {
    const c = m[i];
    if (c === '\\') {
      if (m[i + 1] === '\\' && depth === 0 && envDepth === 0) {
        let k = i + 2;
        if (m[k] === '*') k++;
        while (m[k] === ' ' || m[k] === '\t') k++;
        if (m[k] === '[') { const e = m.indexOf(']', k); if (e > 0 && e < mx.bodyEnd) k = e + 1; }
        cells.push({ s: cellStart, e: i });
        rows.push({ s: rowStart, e: i, sepStart: i, sepEnd: k, cells });
        cells = [];
        rowStart = k; cellStart = k;
        i = k;
        continue;
      }
      if (m.startsWith('\\begin{', i)) envDepth++;
      else if (m.startsWith('\\end{', i)) envDepth--;
      i += 2;
      continue;
    }
    if (envDepth === 0) {
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '&' && depth === 0) { cells.push({ s: cellStart, e: i }); cellStart = i + 1; }
    }
    i++;
  }
  cells.push({ s: cellStart, e: mx.bodyEnd });
  rows.push({ s: rowStart, e: mx.bodyEnd, sepStart: mx.bodyEnd, sepEnd: mx.bodyEnd, cells, last: true });
  if (rows.length > 1) {
    const last = rows[rows.length - 1];
    if (!src.slice(last.s, last.e).trim() && last.cells.length === 1) { rows.pop(); rows[rows.length - 1].last = true; rows[rows.length - 1].trailingSep = true; }
  }
  return rows;
}

function rowColAt(rows, pos) {
  let r = rows.findIndex((row) => pos <= row.sepEnd);
  if (r < 0) r = rows.length - 1;
  const row = rows[r];
  let c = row.cells.findIndex((cell) => pos <= cell.e);
  if (c < 0) c = row.cells.length - 1;
  return { r, c };
}

// op: 'add-row' | 'remove-row' | 'add-col' | 'remove-col'. The body is written back as one edit,
// one row per line, cells joined by " & " and rows ended by " \\" (a \\[len] stays with its row).
export function matrixResizeEdits(src, mx, pos, op) {
  const rows = matrixGrid(src, mx);
  const { r, c } = rowColAt(rows, pos);
  const grid = rows.map((row) => ({
    cells: row.cells.map((x) => src.slice(x.s, x.e).trim()),
    sep: row.last && !row.trailingSep ? null : src.slice(row.sepStart, row.sepEnd).trim(),
  }));
  const ncol = Math.max(...grid.map((x) => x.cells.length));
  const eol = /\r\n/.test(src) ? '\r\n' : '\n';
  if (op === 'add-row') {
    const n = Math.max(grid[r].cells.length, 1);
    const blank = { cells: Array(n).fill(''), sep: '\\\\' };
    if (grid[r].sep == null) { grid[r].sep = '\\\\'; blank.sep = null; }
    grid.splice(r + 1, 0, blank);
  } else if (op === 'remove-row') {
    if (grid.length <= 1) return { why: 'This ' + mx.name + ' has only one row.' };
    const wasLast = grid[r].sep == null;
    grid.splice(r, 1);
    if (wasLast) grid[grid.length - 1].sep = null;
  } else if (op === 'add-col') {
    for (const row of grid) {
      while (row.cells.length <= c) row.cells.push('');
      row.cells.splice(c + 1, 0, '');
    }
  } else if (op === 'remove-col') {
    if (ncol <= 1) return { why: 'This ' + mx.name + ' has only one column.' };
    for (const row of grid) {
      if (row.cells.length <= 1) continue;
      row.cells.splice(Math.min(c, row.cells.length - 1), 1);
    }
  } else return { why: 'Unknown matrix operation.' };
  const ind = '  ';
  const lines = grid.map((row) => ind + row.cells.join(' & ') + (row.sep != null ? ' ' + row.sep : ''));
  const t = eol + lines.join(eol) + eol;
  return { edits: [{ s: mx.bodyStart, e: mx.bodyEnd, t }], rows: grid.length, cols: Math.max(...grid.map((x) => x.cells.length)) };
}
