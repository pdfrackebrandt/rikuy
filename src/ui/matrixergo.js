// Power-user UI/UX wave 37: Matrix Power (Tell Me only).
//   - Insert LaTeX Matrix Template (rows x cols, bracket type) via a lightweight modal
//   - Cycle Matrix Bracket Type (pmatrix -> bmatrix -> vmatrix -> Bmatrix -> Vmatrix -> matrix -> pmatrix)
//   - Transpose Enclosing LaTeX Matrix (rows <-> columns, keeps a trailing \\)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { findEnclosingMatrix } from './mathergo.js';
import { mk } from './dom.js';

export const MATRIX_BRACKET_CYCLE = ['pmatrix', 'bmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'matrix'];
export const MATRIX_BRACKET_CHOICES = ['pmatrix', 'bmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'matrix'];

const DISPLAY_MATH_ENVS = new Set([
  'equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*',
  'eqnarray', 'eqnarray*', 'displaymath', 'math', 'flalign', 'flalign*', 'alignat', 'alignat*',
  'pmatrix', 'bmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'matrix', 'smallmatrix', 'cases', 'dcases',
  'aligned', 'gathered', 'split', 'array',
]);

function isEscaped(s, idx) {
  let bs = 0;
  for (let k = idx - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

// True when pos lies inside inline ($...$, \(...\)) or display math (\[...\], $$...$$, math environments).
export function inMathAt(src, pos) {
  const masked = maskIgnoredExtended(src);
  const re = /\\(begin|end)\s*\{([^{}]+)\}/g;
  const stack = [];
  for (let m; (m = re.exec(masked));) {
    if (m.index >= pos) break;
    const env = m[2].trim();
    if (m[1] === 'begin') stack.push(env);
    else for (let k = stack.length - 1; k >= 0; k--) if (stack[k] === env) { stack.splice(k, 1); break; }
  }
  if (stack.some((e) => DISPLAY_MATH_ENVS.has(e))) return true;
  // scan delimiters from the start of the document body up to pos
  const bd = /\\begin\s*\{document\}/.exec(masked);
  let i = bd ? bd.index + bd[0].length : 0;
  let dollar = false, dd = false, paren = false, brack = false;
  while (i < pos && i < masked.length) {
    if (masked[i] === '\\') {
      const n = masked[i + 1];
      if (n === '(') paren = true;
      else if (n === ')') paren = false;
      else if (n === '[') brack = true;
      else if (n === ']') brack = false;
      i += 2;
      continue;
    }
    if (masked[i] === '$') {
      if (masked[i + 1] === '$') { dd = !dd; i += 2; continue; }
      if (!dd) dollar = !dollar;
      i++;
      continue;
    }
    i++;
  }
  return dollar || dd || paren || brack;
}

function preambleEnd(masked) {
  const bd = /\\begin\s*\{document\}/.exec(masked);
  return bd ? bd.index : masked.length;
}

export function hasAmsmath(src) {
  const masked = maskIgnoredExtended(src);
  const pre = masked.slice(0, preambleEnd(masked));
  const re = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
  for (let m; (m = re.exec(pre));) {
    if (m[1].split(',').map((s) => s.trim()).some((p) => p === 'amsmath' || p === 'mathtools')) return true;
  }
  return /\\documentclass\s*(?:\[[^\]]*\])?\s*\{(?:amsart|amsbook|amsproc)\}/.test(pre);
}

// Edit adding \usepackage{amsmath} after \documentclass (or at the top), or null if present.
export function amsmathEdit(src) {
  if (hasAmsmath(src)) return null;
  const masked = maskIgnoredExtended(src);
  const dc = /\\documentclass\s*(?:\[[^\]]*\])?\s*\{[^{}]*\}/.exec(masked);
  if (!dc) {
    if (!/\\begin\s*\{document\}/.test(masked) && !/\\documentclass/.test(masked)) return null; // fragment / included file
    return { s: 0, e: 0, t: '\\usepackage{amsmath}\n' };
  }
  let at = dc.index + dc[0].length;
  if (masked[at] === '\n') at += 1;
  const t = at > 0 && src[at - 1] !== '\n' ? '\n\\usepackage{amsmath}\n' : '\\usepackage{amsmath}\n';
  return { s: at, e: at, t };
}

function clampInt(v, lo, hi, dflt) {
  const n = parseInt(String(v), 10);
  if (!Number.isFinite(n)) return dflt;
  return Math.max(lo, Math.min(hi, n));
}

export function matrixTemplateText(rows, cols, env) {
  const r = clampInt(rows, 1, 20, 2);
  const c = clampInt(cols, 1, 20, 2);
  const name = MATRIX_BRACKET_CHOICES.includes(env) ? env : 'pmatrix';
  const lines = ['\\begin{' + name + '}'];
  for (let i = 0; i < r; i++) {
    lines.push('  ' + Array(c).fill('').join(' & ') + (i < r - 1 ? ' \\\\' : ''));
  }
  lines.push('\\end{' + name + '}');
  return lines.join('\n');
}

// Insert a matrix template at [a,b] (replacing a selection). Returns { edits, caret, inMath, addedAmsmath }.
export function insertMatrixTemplateEdit(src, a, b, opts = {}) {
  const rows = clampInt(opts.rows, 1, 20, 2);
  const cols = clampInt(opts.cols, 1, 20, 2);
  const env = MATRIX_BRACKET_CHOICES.includes(opts.env) ? opts.env : 'pmatrix';
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const masked = maskIgnoredExtended(src);
  const bd = /\\begin\s*\{document\}/.exec(masked);
  if (bd && lo < bd.index + bd[0].length) return { error: 'Place the caret in the document body to insert a matrix.' };
  const inside = inMathAt(src, lo);
  const tpl = matrixTemplateText(rows, cols, env);
  let text = tpl;
  let caretOff;
  if (!inside) {
    text = '\\begin{equation}\n' + tpl + '\n\\end{equation}';
    caretOff = '\\begin{equation}\n'.length + ('\\begin{' + env + '}\n  ').length;
  } else {
    caretOff = ('\\begin{' + env + '}\n  ').length;
  }
  const edits = [{ s: lo, e: hi, t: text }];
  const ams = amsmathEdit(src);
  if (ams && ams.s <= lo) edits.push(ams);
  return { edits, caret: lo + caretOff, inMath: inside, addedAmsmath: !!(ams && ams.s <= lo), env, rows, cols };
}

export function cycleMatrixBracketEdit(src, caret) {
  const mat = findEnclosingMatrix(src, caret);
  if (!mat || !MATRIX_BRACKET_CYCLE.includes(mat.env)) {
    return { error: 'Place the caret inside a matrix environment (pmatrix, bmatrix, vmatrix, Bmatrix, Vmatrix or matrix) first.' };
  }
  const idx = MATRIX_BRACKET_CYCLE.indexOf(mat.env);
  const nextEnv = MATRIX_BRACKET_CYCLE[(idx + 1) % MATRIX_BRACKET_CYCLE.length];
  return {
    edits: [
      { s: mat.openNameS, e: mat.openNameE, t: nextEnv },
      { s: mat.closeNameS, e: mat.closeNameE, t: nextEnv },
    ],
    oldEnv: mat.env,
    nextEnv,
  };
}

function skipOpt(masked, j) {
  let k = j;
  while (k < masked.length && (masked[k] === ' ' || masked[k] === '\t')) k++;
  if (masked[k] !== '[') return j;
  let depth = 0, brace = 0;
  for (let p = k; p < masked.length; p++) {
    const ch = masked[p];
    if (ch === '\\') { p++; continue; }
    if (ch === '{') brace++;
    else if (ch === '}') brace = Math.max(0, brace - 1);
    else if (brace === 0 && ch === '[') depth++;
    else if (brace === 0 && ch === ']') { depth--; if (depth === 0) return p + 1; }
  }
  return j;
}

// Split a matrix body into rows at top-level \\ (nested braces/environments respected).
// Returns { rows: [text], trailing: text of a trailing row break (with its optional [..]) or '' }.
function splitRows(body) {
  const masked = maskIgnoredExtended(body);
  const rows = [];
  let brace = 0, env = 0, start = 0, lastBreak = null;
  let i = 0;
  while (i < masked.length) {
    if (masked[i] === '\\') {
      if (masked[i + 1] === '\\') {
        if (brace === 0 && env === 0) {
          rows.push(body.slice(start, i));
          let j = i + 2;
          if (masked[j] === '*') j++;
          j = skipOpt(masked, j);
          lastBreak = body.slice(i, j);
          start = j;
          i = j;
          continue;
        }
        i += 2;
        continue;
      }
      if (/^\\begin\s*\{/.test(masked.slice(i, i + 12))) env++;
      else if (/^\\end\s*\{/.test(masked.slice(i, i + 10))) env = Math.max(0, env - 1);
      i += 2;
      continue;
    }
    if (masked[i] === '{') brace++;
    else if (masked[i] === '}') brace = Math.max(0, brace - 1);
    i++;
  }
  const tail = body.slice(start);
  let trailing = '';
  if (lastBreak != null && tail.trim() === '') trailing = lastBreak;
  else rows.push(tail);
  return { rows, trailing };
}

function splitCells(row) {
  const masked = maskIgnoredExtended(row);
  const cells = [];
  let brace = 0, env = 0, start = 0;
  let i = 0;
  while (i < masked.length) {
    if (masked[i] === '\\') {
      if (/^\\begin\s*\{/.test(masked.slice(i, i + 12))) env++;
      else if (/^\\end\s*\{/.test(masked.slice(i, i + 10))) env = Math.max(0, env - 1);
      i += 2;
      continue;
    }
    if (masked[i] === '{') brace++;
    else if (masked[i] === '}') brace = Math.max(0, brace - 1);
    else if (masked[i] === '&' && brace === 0 && env === 0 && !isEscaped(masked, i)) {
      cells.push(row.slice(start, i).trim());
      start = i + 1;
    }
    i++;
  }
  cells.push(row.slice(start).trim());
  return cells;
}

function lineIndentAt(src, pos) {
  const ls = src.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
  const m = /^[ \t]*/.exec(src.slice(ls, pos));
  return m ? m[0] : '';
}

export function transposeLatexMatrixEdit(src, caret) {
  const mat = findEnclosingMatrix(src, caret);
  if (!mat) return { error: 'Place the caret inside a matrix environment first.' };
  const body = src.slice(mat.bodyS, mat.closeS);
  const { rows, trailing } = splitRows(body);
  const grid = rows.map(splitCells);
  const nR = grid.length;
  const nC = Math.max(1, ...grid.map((r) => r.length));
  if (nR === 1 && nC === 1) return { error: 'This matrix has only one cell; there is nothing to transpose.' };
  const out = [];
  for (let c = 0; c < nC; c++) {
    const nr = [];
    for (let r = 0; r < nR; r++) nr.push(grid[r][c] != null ? grid[r][c] : '');
    out.push(nr);
  }
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  let newBody;
  if (body.includes('\n')) {
    let rowIndent = null;
    for (const ln of body.split(/\r?\n/)) {
      if (ln.trim()) { rowIndent = /^[ \t]*/.exec(ln)[0]; break; }
    }
    if (rowIndent == null) rowIndent = lineIndentAt(src, mat.openS) + '  ';
    const closeIndent = /\n[ \t]*$/.test(body) ? lineIndentAt(src, mat.closeS) : '';
    newBody = eol + out.map((r) => rowIndent + r.join(' & ')).join(' \\\\' + eol)
      + (trailing ? ' ' + trailing : '') + eol + closeIndent;
  } else {
    const lead = /^\s/.test(body) ? ' ' : '';
    const trail = /\s$/.test(body) ? ' ' : '';
    newBody = lead + out.map((r) => r.join(' & ')).join(' \\\\ ') + (trailing ? ' ' + trailing : '') + trail;
  }
  if (newBody === body) return { error: 'Transposing leaves this matrix unchanged.' };
  return { edits: [{ s: mat.bodyS, e: mat.closeS, t: newBody }], env: mat.env, oldRows: nR, oldCols: nC };
}

// ---- Insert Matrix Template modal ----------------------------------------------------------------

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
}

export function openMatrixTemplateModal(app, cur, onInsert) {
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-dlg pop-matrix-template', 'Insert LaTeX Matrix Template');
  if (!p) return false;
  const W = Math.min(420, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 72, bottom: 72, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const form = mk('div', 'mtx-tpl-form');
  form.style.display = 'grid';
  form.style.gridTemplateColumns = 'auto 1fr';
  form.style.gap = '8px 12px';
  form.style.alignItems = 'center';
  form.style.padding = '8px 4px';

  const mkNum = (id, label, val) => {
    const l = mk('label', '', label);
    l.htmlFor = id;
    const inp = mk('input');
    inp.type = 'number';
    inp.id = id;
    inp.min = '1';
    inp.max = '20';
    inp.value = String(val);
    inp.setAttribute('aria-label', label);
    form.append(l, inp);
    return inp;
  };
  const rowsIn = mkNum('mtx-tpl-rows', 'Rows', 2);
  const colsIn = mkNum('mtx-tpl-cols', 'Columns', 2);
  const lab = mk('label', '', 'Bracket type');
  lab.htmlFor = 'mtx-tpl-env';
  const sel = mk('select');
  sel.id = 'mtx-tpl-env';
  sel.setAttribute('aria-label', 'Bracket type');
  for (const e of MATRIX_BRACKET_CHOICES) {
    const o = mk('option', '', e);
    o.value = e;
    sel.append(o);
  }
  sel.value = 'pmatrix';
  form.append(lab, sel);
  p.append(form);

  const preview = mk('pre', 'mtx-tpl-preview');
  preview.id = 'mtx-tpl-preview';
  preview.style.margin = '4px';
  preview.style.whiteSpace = 'pre';
  const refresh = () => { preview.textContent = matrixTemplateText(rowsIn.value, colsIn.value, sel.value); };
  for (const el of [rowsIn, colsIn, sel]) el.addEventListener('input', refresh);
  sel.addEventListener('change', refresh);
  refresh();
  p.append(preview);

  const foot = mk('div', 'dlg-foot');
  foot.style.display = 'flex';
  foot.style.justifyContent = 'flex-end';
  foot.style.gap = '8px';
  const cancel = mk('button', 'btn ghost sm', 'Cancel');
  cancel.type = 'button';
  const ok = mk('button', 'btn primary sm', 'Insert');
  ok.type = 'button';
  ok.id = 'mtx-tpl-insert';
  const doInsert = () => {
    const opts = { rows: rowsIn.value, cols: colsIn.value, env: sel.value };
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    onInsert(cur, opts);
  };
  cancel.addEventListener('click', () => app.closePop());
  ok.addEventListener('click', doInsert);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target !== cancel) { e.preventDefault(); doInsert(); }
  });
  foot.append(cancel, ok);
  p.append(foot);
  app.positionPop();
  requestAnimationFrame(() => { rowsIn.focus({ preventScroll: true }); rowsIn.select(); });
  return true;
}
