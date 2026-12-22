// Power-user UI/UX wave 48: Matrices & Linear Algebra (Tell Me only).
//   - Insert Matrix Scaffold (3x3 bmatrix or convert selected rows into bmatrix, adding amsmath)
//   - Cycle Matrix Bracket Style (bmatrix -> pmatrix -> vmatrix -> Bmatrix -> Vmatrix -> matrix -> smallmatrix -> bmatrix)
//   - Transpose Enclosing Matrix (preserves alignment/indentation and \\ breaks)
// Every document mutation is one atomic Undo step.

import { stripComments, eolOf, usePackages } from '../preamble.js';

export const MATRIX_ENVS = ['bmatrix', 'pmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'matrix', 'smallmatrix'];
const MATRIX_SET = new Set(MATRIX_ENVS);

function lineIndentAt(src, pos) {
  const ls = src.lastIndexOf('\n', pos - 1) + 1;
  let i = ls;
  while (i < src.length && (src[i] === ' ' || src[i] === '\t')) i++;
  return src.slice(ls, i);
}

// Find the innermost enclosing matrix environment around pos (ignoring comments).
export function findEnclosingMatrix(src, pos) {
  const masked = stripComments(src);
  const re = /\\(begin|end)\s*\{([A-Za-z*]+)\}/g;
  const stack = [];
  let best = null;
  let m;
  while ((m = re.exec(masked))) {
    const kind = m[1], env = m[2];
    if (!MATRIX_SET.has(env)) continue;
    const nameStart = m.index + m[0].lastIndexOf('{') + 1;
    const nameEnd = nameStart + env.length;
    if (kind === 'begin') {
      stack.push({
        env,
        openStart: m.index,
        openEnd: m.index + m[0].length,
        envNameStart: nameStart,
        envNameEnd: nameEnd,
      });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].env === env) {
          const open = stack.splice(k, 1)[0];
          const closeStart = m.index;
          const closeEnd = m.index + m[0].length;
          if (open.openStart <= pos && pos <= closeEnd) {
            if (!best || (closeEnd - open.openStart) < (best.closeEnd - best.openStart)) {
              best = {
                ...open,
                bodyStart: open.openEnd,
                bodyEnd: closeStart,
                closeStart,
                closeEnd,
                closeNameStart: nameStart,
                closeNameEnd: nameEnd,
              };
            }
          }
          break;
        }
      }
    }
  }
  return best;
}

function splitSelectionRows(sel) {
  const rawLines = sel.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  if (!rawLines.length) return null;
  const multiLine = rawLines.length > 1;
  const hasDelim = rawLines.some((l) => /[&,\t]/.test(l) || /\s+/.test(l));
  if (!multiLine && !hasDelim) return null;
  return rawLines.map((line) => {
    // Strip trailing \\ if user selected existing LaTeX rows
    const clean = line.replace(/\\\\(?:\s*\[[^\]]*\])?\s*$/, '').trim();
    if (clean.includes('&')) return clean.split('&').map((c) => c.trim());
    if (clean.includes('\t')) return clean.split(/\t+/).map((c) => c.trim());
    if (clean.includes(',')) return clean.split(',').map((c) => c.trim());
    return clean.split(/\s+/).map((c) => c.trim());
  });
}

export function insertMatrixScaffoldEdit(src, selA, selB, mainSrc) {
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);
  const eol = eolOf(src);
  const indent = lineIndentAt(src, a);
  const rowIndent = indent + '  ';

  let rows;
  let converted = false;
  if (b > a) {
    const parsed = splitSelectionRows(src.slice(a, b));
    if (parsed && parsed.length) {
      rows = parsed;
      converted = true;
    }
  }
  if (!rows) {
    rows = [
      ['a_{11}', 'a_{12}', 'a_{13}'],
      ['a_{21}', 'a_{22}', 'a_{23}'],
      ['a_{31}', 'a_{32}', 'a_{33}'],
    ];
  }

  const maxCols = Math.max(...rows.map((r) => r.length));
  const padded = rows.map((r) => {
    const out = r.slice();
    while (out.length < maxCols) out.push('');
    return out;
  });

  const body = padded.map((r) => rowIndent + r.join(' & ')).join(' \\\\' + eol);
  const block = '\\begin{bmatrix}' + eol + body + eol + indent + '\\end{bmatrix}';

  const edits = [{ s: a, e: b, t: block }];
  const pkgSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const pkgEdits = usePackages(pkgSrc, ['amsmath']);
  for (const pe of pkgEdits) edits.push({ ...pe, main: true });

  return {
    edits,
    converted,
    rows: padded.length,
    cols: maxCols,
    addedPkg: pkgEdits.length > 0,
  };
}

export function cycleMatrixBracketStyleEdit(src, pos) {
  const m = findEnclosingMatrix(src, pos);
  if (!m) return { error: 'not-in-matrix' };
  const idx = MATRIX_ENVS.indexOf(m.env);
  const nextEnv = MATRIX_ENVS[(idx + 1) % MATRIX_ENVS.length];
  return {
    edits: [
      { s: m.envNameStart, e: m.envNameEnd, t: nextEnv },
      { s: m.closeNameStart, e: m.closeNameEnd, t: nextEnv },
    ],
    from: m.env,
    to: nextEnv,
  };
}

// Brace-aware split of matrix body into rows (by unescaped \\) and cells (by unescaped &).
function parseMatrixBody(body) {
  const masked = stripComments(body);
  const rowSlices = [];
  let start = 0;
  let brace = 0;
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') {
      if (masked[i + 1] === '\\' && brace === 0) {
        rowSlices.push(body.slice(start, i));
        i += 2;
        if (masked[i] === '*') i++;
        while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
        if (masked[i] === '[') {
          const close = masked.indexOf(']', i + 1);
          if (close >= 0) i = close + 1;
        }
        start = i;
        i--;
        continue;
      }
      i++;
      continue;
    }
    if (c === '{') brace++;
    else if (c === '}' && brace > 0) brace--;
  }
  rowSlices.push(body.slice(start));

  // Drop empty trailing row after trailing \\
  while (rowSlices.length && !stripComments(rowSlices[rowSlices.length - 1]).trim()) {
    rowSlices.pop();
  }
  if (!rowSlices.length) return [];

  const grid = [];
  for (const rs of rowSlices) {
    const rMasked = stripComments(rs);
    if (!rMasked.trim()) continue;
    const cells = [];
    let cs = 0;
    let b = 0;
    for (let i = 0; i < rMasked.length; i++) {
      const c = rMasked[i];
      if (c === '\\') { i++; continue; }
      if (c === '{') b++;
      else if (c === '}' && b > 0) b--;
      else if (c === '&' && b === 0) {
        cells.push(rs.slice(cs, i).trim());
        cs = i + 1;
      }
    }
    cells.push(rs.slice(cs).trim());
    grid.push(cells);
  }
  return grid;
}

export function transposeEnclosingMatrixEdit(src, pos) {
  const m = findEnclosingMatrix(src, pos);
  if (!m) return { error: 'not-in-matrix' };
  const rawBody = src.slice(m.bodyStart, m.bodyEnd);
  const grid = parseMatrixBody(rawBody);
  if (!grid.length || grid.every((r) => r.every((c) => !c))) {
    return { error: 'empty-matrix', env: m.env };
  }

  const oldRows = grid.length;
  const oldCols = Math.max(...grid.map((r) => r.length));
  const tGrid = [];
  for (let c = 0; c < oldCols; c++) {
    const row = [];
    for (let r = 0; r < oldRows; r++) row.push(grid[r][c] ?? '');
    tGrid.push(row);
  }

  const eol = eolOf(src);
  const singleLine = !rawBody.includes('\n');
  let newBody;
  if (singleLine) {
    const pad = rawBody.startsWith(' ') ? ' ' : '';
    const tail = rawBody.endsWith(' ') ? ' ' : '';
    newBody = pad + tGrid.map((r) => r.join(' & ')).join(' \\\\ ') + tail;
  } else {
    const beginIndent = lineIndentAt(src, m.openStart);
    // Preserve first non-empty body line's indentation if present
    let rowIndent = beginIndent + '  ';
    for (const ln of rawBody.split(/\r?\n/)) {
      if (ln.trim()) {
        const ind = ln.match(/^[ \t]*/);
        if (ind && ind[0].length > 0) rowIndent = ind[0];
        break;
      }
    }
    const closeIndent = lineIndentAt(src, m.closeStart);
    newBody = eol + tGrid.map((r) => rowIndent + r.join(' & ')).join(' \\\\' + eol) + eol + closeIndent;
  }

  return {
    edits: [{ s: m.bodyStart, e: m.bodyEnd, t: newBody }],
    env: m.env,
    oldRows,
    oldCols,
  };
}
