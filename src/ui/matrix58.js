// Power-user UI/UX wave 58: Matrix, Vector & Linear-Algebra Ergonomics (Tell Me only).
//   - Insert 2x2 bmatrix Scaffold (auto-wraps in \[ ... \] outside math mode)
//   - Cycle Matrix Bracket Delimiters (bmatrix -> pmatrix -> vmatrix -> Bmatrix -> Vmatrix -> matrix)
//   - Transpose Matrix Rows and Columns at Caret (matrix/pmatrix/bmatrix/vmatrix/Bmatrix/Vmatrix/smallmatrix)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { groupEnd } from '../preamble.js';

export const MATRIX_CYCLE = ['bmatrix', 'pmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'matrix'];
export const TRANSPOSE_ENVS = new Set(['matrix', 'pmatrix', 'bmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'smallmatrix']);

const MATH_ENVS = new Set([
  'equation', 'equation*', 'align', 'align*', 'gather', 'gather*',
  'multline', 'multline*', 'flalign', 'flalign*', 'alignat', 'alignat*',
  'eqnarray', 'eqnarray*', 'math', 'displaymath',
  'matrix', 'pmatrix', 'bmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'smallmatrix',
  'array', 'cases', 'dcases', 'rcases', 'split', 'aligned', 'gathered',
]);

// Detect whether offset pos in masked source is inside math mode.
export function isInsideMath(masked, pos) {
  const envRe = /\\(begin|end)\{([A-Za-z*]+)\}/g;
  const stack = [];
  let m;
  while ((m = envRe.exec(masked)) && m.index < pos) {
    const kind = m[1], name = m[2];
    if (kind === 'begin') stack.push(name);
    else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k] === name) { stack.splice(k, 1); break; }
      }
    }
  }
  for (const name of stack) if (MATH_ENVS.has(name)) return true;

  let inDollar = false;
  let inDDollar = false;
  let inParen = false;
  let inBracket = false;
  for (let i = 0; i < pos; i++) {
    const ch = masked[i];
    if (ch === '\\') {
      const next = masked[i + 1];
      if (next === '(' && !inDollar && !inDDollar && !inBracket) { inParen = true; i++; continue; }
      if (next === ')' && inParen) { inParen = false; i++; continue; }
      if (next === '[' && !inDollar && !inDDollar && !inParen) { inBracket = true; i++; continue; }
      if (next === ']' && inBracket) { inBracket = false; i++; continue; }
      i++;
      continue;
    }
    if (ch === '$' && !inParen && !inBracket) {
      if (masked[i + 1] === '$') {
        if (!inDollar) { inDDollar = !inDDollar; i++; }
      } else if (!inDDollar) {
        inDollar = !inDollar;
      }
    }
  }
  return inDollar || inDDollar || inParen || inBracket;
}

// Find all matching matrix environments of allowed set in masked source.
export function findMatrixEnvs(masked, allowedSet) {
  const re = /\\(begin|end)\{([A-Za-z*]+)\}/g;
  const stack = [];
  const out = [];
  let m;
  while ((m = re.exec(masked))) {
    const kind = m[1], env = m[2];
    if (kind === 'begin') {
      const nameStart = m.index + '\\begin{'.length;
      const nameEnd = nameStart + env.length;
      const beginEnd = m.index + m[0].length;
      let bodyStart = beginEnd;
      let j = beginEnd;
      while (j < masked.length && (masked[j] === ' ' || masked[j] === '\t')) j++;
      if (masked[j] === '[') {
        const g = groupEnd(masked, j);
        if (g > 0) bodyStart = g;
      }
      stack.push({ env, beginStart: m.index, beginNameStart: nameStart, beginNameEnd: nameEnd, beginEnd, bodyStart });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].env === env) {
          const open = stack.splice(k, 1)[0];
          if (allowedSet.has(env)) {
            const endNameStart = m.index + '\\end{'.length;
            const endNameEnd = endNameStart + env.length;
            out.push({
              ...open,
              endStart: m.index,
              endNameStart,
              endNameEnd,
              endEnd: m.index + m[0].length,
            });
          }
          break;
        }
      }
    }
  }
  return out;
}

export function enclosingMatrixEnv(masked, a, b, allowedSet) {
  const envs = findMatrixEnvs(masked, allowedSet);
  let best = null;
  for (const e of envs) {
    if (e.beginStart <= a && b <= e.endEnd) {
      if (!best || e.beginStart > best.beginStart) best = e;
    }
  }
  return best;
}

// ---- 1. Insert 2x2 bmatrix Scaffold -------------------------------------------------------------

export function insertBmatrixScaffoldEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const inMath = isInsideMath(masked, a);
  const mat = [
    '\\begin{bmatrix}',
    '  a & b \\\\',
    '  c & d',
    '\\end{bmatrix}',
  ].join('\n');
  const text = inMath ? mat : ['\\[', mat, '\\]'].join('\n');
  const firstCellOffset = text.indexOf('  a & b') + 2;
  return {
    edits: [{ s: a, e: b, t: text }],
    inMath,
    sel: { a: a + firstCellOffset, b: a + firstCellOffset + 1 },
  };
}

// ---- 2. Cycle Matrix Bracket Delimiters ---------------------------------------------------------

export function cycleMatrixBracketEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const allowed = new Set(MATRIX_CYCLE);
  const env = enclosingMatrixEnv(masked, a, b, allowed);
  if (!env) return { edits: [], error: 'nomatrix' };
  const idx = MATRIX_CYCLE.indexOf(env.env);
  const next = MATRIX_CYCLE[(idx + 1) % MATRIX_CYCLE.length];
  return {
    edits: [
      { s: env.beginNameStart, e: env.beginNameEnd, t: next },
      { s: env.endNameStart, e: env.endNameEnd, t: next },
    ],
    from: env.env,
    to: next,
  };
}

// ---- 3. Transpose Enclosing Matrix --------------------------------------------------------------

function splitMatrixRows(body) {
  const rows = [];
  let brace = 0;
  let envDepth = 0;
  let start = 0;
  let lastBreakEnd = -1;
  const n = body.length;

  for (let i = 0; i < n; i++) {
    const ch = body[i];
    if (ch === '\\') {
      if (body.startsWith('\\begin{', i)) { envDepth++; i += 6; continue; }
      if (body.startsWith('\\end{', i)) { envDepth = Math.max(0, envDepth - 1); i += 4; continue; }
      if (body[i + 1] === '\\' && brace === 0 && envDepth === 0) {
        rows.push(body.slice(start, i));
        let j = i + 2;
        if (body[j] === '*') j++;
        while (j < n && (body[j] === ' ' || body[j] === '\t')) j++;
        if (body[j] === '[') {
          const g = groupEnd(body, j);
          if (g > 0) j = g;
        }
        start = j;
        lastBreakEnd = j;
        i = j - 1;
        continue;
      }
      i++;
      continue;
    }
    if (ch === '{') brace++;
    else if (ch === '}') brace = Math.max(0, brace - 1);
  }

  const tail = body.slice(start);
  let hasTrailingBreak = false;
  if (tail.trim().length > 0) {
    rows.push(tail);
  } else if (lastBreakEnd >= 0 && rows.length > 0) {
    hasTrailingBreak = true;
  }
  return { rows, hasTrailingBreak };
}

function splitMatrixCells(row) {
  const cells = [];
  let brace = 0;
  let envDepth = 0;
  let start = 0;
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '\\') {
      if (row.startsWith('\\begin{', i)) { envDepth++; i += 6; continue; }
      if (row.startsWith('\\end{', i)) { envDepth = Math.max(0, envDepth - 1); i += 4; continue; }
      i++;
      continue;
    }
    if (ch === '{') brace++;
    else if (ch === '}') brace = Math.max(0, brace - 1);
    else if (ch === '&' && brace === 0 && envDepth === 0) {
      cells.push(row.slice(start, i).trim());
      start = i + 1;
    }
  }
  cells.push(row.slice(start).trim());
  return cells;
}

export function transposeEnclosingMatrixEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const env = enclosingMatrixEnv(masked, a, b, TRANSPOSE_ENVS);
  if (!env) return { edits: [], error: 'nomatrix' };

  const body = src.slice(env.bodyStart, env.endStart);
  const { rows: rawRows, hasTrailingBreak } = splitMatrixRows(body);
  const grid = rawRows.map(splitMatrixCells);
  if (!grid.length) return { edits: [], error: 'empty' };

  const oldRows = grid.length;
  const oldCols = Math.max(...grid.map((r) => r.length));
  if (oldCols === 0) return { edits: [], error: 'empty' };

  const transposed = [];
  for (let c = 0; c < oldCols; c++) {
    const newRow = [];
    for (let r = 0; r < oldRows; r++) {
      newRow.push(grid[r][c] != null ? grid[r][c] : '');
    }
    transposed.push(newRow);
  }

  const isMultiline = body.includes('\n');
  let newBody;
  if (!isMultiline) {
    const leadWs = /^\s*/.exec(body)[0];
    const trailWs = /\s*$/.exec(body)[0];
    const joined = transposed.map((r) => r.join(' & ')).join(' \\\\ ');
    newBody = leadWs + joined + (hasTrailingBreak ? ' \\\\' : '') + trailWs;
  } else {
    let indent = '  ';
    const lines = body.split('\n');
    for (const ln of lines) {
      if (ln.trim().length > 0) {
        const m = /^([ \t]*)/.exec(ln);
        if (m) indent = m[1];
        break;
      }
    }
    const lastLine = lines[lines.length - 1];
    const endIndent = /^[ \t]*$/.test(lastLine) ? lastLine : '';
    const formattedRows = transposed.map((r, idx) => {
      const suffix = idx < transposed.length - 1 || hasTrailingBreak ? ' \\\\' : '';
      return indent + r.join(' & ') + suffix;
    });
    newBody = '\n' + formattedRows.join('\n') + '\n' + endIndent;
  }

  if (newBody === body) {
    return {
      edits: [{ s: env.bodyStart, e: env.endStart, t: newBody }],
      unchanged: true,
      env: env.env,
      oldRows,
      oldCols,
      newRows: oldCols,
      newCols: oldRows,
    };
  }

  return {
    edits: [{ s: env.bodyStart, e: env.endStart, t: newBody }],
    unchanged: false,
    env: env.env,
    oldRows,
    oldCols,
    newRows: oldCols,
    newCols: oldRows,
    caret: env.bodyStart + (isMultiline ? 1 : 0),
  };
}
