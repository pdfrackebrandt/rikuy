// Power-user UI/UX wave 27: Matrix & Delimiter Sizing Ergonomics.
//   - Transpose Enclosing Matrix (rectangular & ragged matrices, preserves environment)
//   - Cycle Matrix Bracket Type (pmatrix -> bmatrix -> Bmatrix -> vmatrix -> Vmatrix -> matrix -> pmatrix)
//   - Cycle Delimiter Size at Caret (plain -> \big -> \Big -> \bigg -> \Bigg -> \left/\right -> plain)

import { maskIgnoredExtended } from './mathclean.js';

export const MATRIX_ENVS = new Set([
  'pmatrix', 'bmatrix', 'Bmatrix', 'vmatrix', 'Vmatrix', 'matrix', 'smallmatrix',
]);

export const MATRIX_CYCLE = ['pmatrix', 'bmatrix', 'Bmatrix', 'vmatrix', 'Vmatrix', 'matrix'];

function skipOptionalBracket(masked, pos) {
  let i = pos;
  while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
  if (masked[i] !== '[') return pos;
  let depth = 0;
  let braceDepth = 0;
  for (let j = i; j < masked.length; j++) {
    const ch = masked[j];
    if (ch === '\\') { j++; continue; }
    if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (braceDepth === 0) {
      if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) return j + 1;
      }
    }
  }
  return pos;
}

export function findEnclosingMatrix(src, caret) {
  if (!src || caret == null) return null;
  const masked = maskIgnoredExtended(src);
  const re = /\\(begin|end)\s*\{([^{}]+)\}/g;
  const stack = [];
  let best = null;

  for (let m; (m = re.exec(masked));) {
    const kind = m[1];
    const env = m[2].trim();
    const s = m.index;
    const e = s + m[0].length;
    const nameS = s + m[0].indexOf('{') + 1;
    const nameE = s + m[0].lastIndexOf('}');
    if (kind === 'begin') {
      stack.push({ env, openS: s, openE: e, openNameS: nameS, openNameE: nameE });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].env === env) {
          const open = stack.splice(k, 1)[0];
          if (MATRIX_ENVS.has(env) && open.openS <= caret && caret <= e) {
            const span = e - open.openS;
            if (!best || span < best.span) {
              const bodyS = skipOptionalBracket(masked, open.openE);
              best = {
                env,
                openS: open.openS,
                openE: open.openE,
                openNameS: open.openNameS,
                openNameE: open.openNameE,
                bodyS,
                closeS: s,
                closeE: e,
                closeNameS: nameS,
                closeNameE: nameE,
                span,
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

function splitTopLevelRows(body) {
  const masked = maskIgnoredExtended(body);
  const rows = [];
  let braceDepth = 0;
  let envDepth = 0;
  let start = 0;

  let i = 0;
  while (i < masked.length) {
    if (masked[i] === '\\') {
      const next = masked[i + 1];
      if (next === '\\') {
        if (braceDepth === 0 && envDepth === 0) {
          rows.push(body.slice(start, i));
          let j = i + 2;
          if (masked[j] === '*') j++;
          j = skipOptionalBracket(masked, j);
          start = j;
          i = j;
          continue;
        }
        i += 2;
        continue;
      }
      if (masked.startsWith('\\begin{', i)) {
        envDepth++;
        i += 7;
        continue;
      }
      if (masked.startsWith('\\end{', i)) {
        envDepth = Math.max(0, envDepth - 1);
        i += 5;
        continue;
      }
      i += 2;
      continue;
    }
    if (masked[i] === '{') braceDepth++;
    else if (masked[i] === '}') braceDepth = Math.max(0, braceDepth - 1);
    i++;
  }
  rows.push(body.slice(start));

  // Drop trailing empty row if there was a trailing \\ before \end{...}
  while (rows.length > 1 && rows[rows.length - 1].trim() === '') {
    rows.pop();
  }
  return rows;
}

function splitTopLevelCells(row) {
  const masked = maskIgnoredExtended(row);
  const cells = [];
  let braceDepth = 0;
  let envDepth = 0;
  let start = 0;

  let i = 0;
  while (i < masked.length) {
    if (masked[i] === '\\') {
      if (masked.startsWith('\\begin{', i)) {
        envDepth++;
        i += 7;
        continue;
      }
      if (masked.startsWith('\\end{', i)) {
        envDepth = Math.max(0, envDepth - 1);
        i += 5;
        continue;
      }
      i += 2;
      continue;
    }
    if (masked[i] === '{') braceDepth++;
    else if (masked[i] === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (masked[i] === '&' && braceDepth === 0 && envDepth === 0) {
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
  const m = src.slice(ls, pos).match(/^[ \t]*/);
  return m ? m[0] : '';
}

export function transposeMatrixEdit(src, caret) {
  const mat = findEnclosingMatrix(src, caret);
  if (!mat) return { error: 'no-matrix' };

  const body = src.slice(mat.bodyS, mat.closeS);
  const rawRows = splitTopLevelRows(body);
  const grid = rawRows.map((r) => splitTopLevelCells(r));
  const numRows = grid.length;
  const numCols = Math.max(1, ...grid.map((r) => r.length));

  const transposed = [];
  for (let c = 0; c < numCols; c++) {
    const newRow = [];
    for (let r = 0; r < numRows; r++) {
      newRow.push(grid[r][c] != null ? grid[r][c] : '');
    }
    transposed.push(newRow);
  }

  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const isMultiline = body.includes('\n');
  let newBody;
  if (isMultiline) {
    const lines = body.split(/\r?\n/);
    let rowIndent = null;
    for (const ln of lines) {
      if (ln.trim()) {
        const m = ln.match(/^[ \t]*/);
        rowIndent = m ? m[0] : '';
        break;
      }
    }
    const baseIndent = lineIndentAt(src, mat.openS);
    if (rowIndent == null) rowIndent = baseIndent + '  ';
    const closeIndent = lineIndentAt(src, mat.closeS);
    const formattedRows = transposed.map((r) => rowIndent + r.join(' & '));
    newBody = eol + formattedRows.join(' \\\\' + eol) + eol + closeIndent;
  } else {
    const leadSpace = /^\s/.test(body) ? ' ' : '';
    const trailSpace = /\s$/.test(body) ? ' ' : '';
    newBody = leadSpace + transposed.map((r) => r.join(' & ')).join(' \\\\ ') + trailSpace;
  }

  return {
    edit: { s: mat.bodyS, e: mat.closeS, t: newBody },
    env: mat.env,
    oldRows: numRows,
    oldCols: numCols,
    newRows: numCols,
    newCols: numRows,
  };
}

export function cycleMatrixTypeEdit(src, caret) {
  const mat = findEnclosingMatrix(src, caret);
  if (!mat) return { error: 'no-matrix' };

  const idx = MATRIX_CYCLE.indexOf(mat.env);
  const nextEnv = MATRIX_CYCLE[(idx + 1) % MATRIX_CYCLE.length];
  const edits = [
    { s: mat.openNameS, e: mat.openNameE, t: nextEnv },
    { s: mat.closeNameS, e: mat.closeNameE, t: nextEnv },
  ];
  return {
    edits,
    prevEnv: mat.env,
    nextEnv,
  };
}

// ---- Cycle Delimiter Size at Caret -------------------------------------------------------------

const SIZE_STAGES = [
  { key: 'plain', open: '', close: '', label: 'plain' },
  { key: 'big', open: '\\bigl', close: '\\bigr', label: '\\big' },
  { key: 'Big', open: '\\Bigl', close: '\\Bigr', label: '\\Big' },
  { key: 'bigg', open: '\\biggl', close: '\\biggr', label: '\\bigg' },
  { key: 'Bigg', open: '\\Biggl', close: '\\Biggr', label: '\\Bigg' },
  { key: 'lr', open: '\\left', close: '\\right', label: '\\left/\\right' },
];

function prefixToStage(prefix) {
  if (!prefix) return 0;
  if (prefix === 'big' || prefix === 'bigl' || prefix === 'bigr') return 1;
  if (prefix === 'Big' || prefix === 'Bigl' || prefix === 'Bigr') return 2;
  if (prefix === 'bigg' || prefix === 'biggl' || prefix === 'biggr') return 3;
  if (prefix === 'Bigg' || prefix === 'Biggl' || prefix === 'Biggr') return 4;
  if (prefix === 'left' || prefix === 'right') return 5;
  return 0;
}

function prefixRole(prefix) {
  if (prefix === 'left' || prefix === 'bigl' || prefix === 'Bigl' || prefix === 'biggl' || prefix === 'Biggl') return 'open';
  if (prefix === 'right' || prefix === 'bigr' || prefix === 'Bigr' || prefix === 'biggr' || prefix === 'Biggr') return 'close';
  return 'sym';
}

const PREFIX_RE = /^\\(left|right|Biggl|Biggr|Bigg|biggl|biggr|bigg|Bigl|Bigr|Big|bigl|bigr|big)(?![A-Za-z])[ \t]*/;

function matchGlyphAt(s, pos) {
  if (s.startsWith('\\langle', pos) && !/[A-Za-z]/.test(s[pos + 7] || '')) {
    return { glyph: '\\langle', kind: 'angle', role: 'open', len: 7 };
  }
  if (s.startsWith('\\rangle', pos) && !/[A-Za-z]/.test(s[pos + 7] || '')) {
    return { glyph: '\\rangle', kind: 'angle', role: 'close', len: 7 };
  }
  if (s.startsWith('\\{', pos)) return { glyph: '\\{', kind: 'brace', role: 'open', len: 2 };
  if (s.startsWith('\\}', pos)) return { glyph: '\\}', kind: 'brace', role: 'close', len: 2 };
  if (s.startsWith('\\|', pos)) return { glyph: '\\|', kind: 'norm', role: 'sym', len: 2 };
  const ch = s[pos];
  if (ch === '(') return { glyph: '(', kind: 'paren', role: 'open', len: 1 };
  if (ch === ')') return { glyph: ')', kind: 'paren', role: 'close', len: 1 };
  if (ch === '[') return { glyph: '[', kind: 'bracket', role: 'open', len: 1 };
  if (ch === ']') return { glyph: ']', kind: 'bracket', role: 'close', len: 1 };
  if (ch === '|') return { glyph: '|', kind: 'bar', role: 'sym', len: 1 };
  return null;
}

function tokenizeDelimiters(masked) {
  const tokens = [];
  let i = 0;
  while (i < masked.length) {
    if (masked[i] === '\\') {
      const pm = PREFIX_RE.exec(masked.slice(i));
      if (pm) {
        const afterPrefix = i + pm[0].length;
        const g = matchGlyphAt(masked, afterPrefix);
        if (g) {
          const pRole = prefixRole(pm[1]);
          const role = g.role === 'sym' ? pRole : g.role;
          tokens.push({
            s: i,
            e: afterPrefix + g.len,
            prefix: pm[1],
            stage: prefixToStage(pm[1]),
            glyph: g.glyph,
            kind: g.kind,
            role,
          });
          i = afterPrefix + g.len;
          continue;
        }
      }
      const g = matchGlyphAt(masked, i);
      if (g) {
        tokens.push({
          s: i,
          e: i + g.len,
          prefix: '',
          stage: 0,
          glyph: g.glyph,
          kind: g.kind,
          role: g.role,
        });
        i += g.len;
        continue;
      }
      // Skip any other escaped 2-char sequence (e.g. \(, \), \[, \], \\)
      i += 2;
      continue;
    }
    const g = matchGlyphAt(masked, i);
    if (g) {
      tokens.push({
        s: i,
        e: i + g.len,
        prefix: '',
        stage: 0,
        glyph: g.glyph,
        kind: g.kind,
        role: g.role,
      });
      i += g.len;
      continue;
    }
    i++;
  }
  return tokens;
}

export function findEnclosingDelimiterPair(src, caret) {
  if (!src || caret == null) return null;
  const masked = maskIgnoredExtended(src);
  const tokens = tokenizeDelimiters(masked);
  const stack = [];
  let best = null;

  const consider = (open, close) => {
    if (open.s <= caret && caret <= close.e) {
      const span = close.e - open.s;
      if (!best || span < best.span) {
        best = { open, close, span };
      }
    }
  };

  for (const tok of tokens) {
    if (tok.role === 'open') {
      stack.push(tok);
    } else if (tok.role === 'close') {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].kind === tok.kind) {
          const open = stack.splice(k, 1)[0];
          consider(open, tok);
          break;
        }
      }
    } else {
      // Symmetric delimiter (| or \|)
      let matched = false;
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].kind === tok.kind) {
          // Do not pair symmetric delimiters across a blank line
          if (!/\r?\n[ \t]*\r?\n/.test(masked.slice(stack[k].e, tok.s))) {
            const open = stack.splice(k, 1)[0];
            consider(open, tok);
            matched = true;
          }
          break;
        }
        // Stop searching past an enclosing asymmetric opener
        if (stack[k].role === 'open' && stack[k].kind !== tok.kind) break;
      }
      if (!matched) stack.push(tok);
    }
  }
  return best;
}

export function cycleDelimiterSizeEdit(src, caret) {
  const pair = findEnclosingDelimiterPair(src, caret);
  if (!pair) return { error: 'no-delimiter' };

  const curStage = pair.open.stage;
  const nextStage = (curStage + 1) % SIZE_STAGES.length;
  const spec = SIZE_STAGES[nextStage];

  const newOpen = spec.open + pair.open.glyph;
  const newClose = spec.close + pair.close.glyph;

  return {
    edits: [
      { s: pair.open.s, e: pair.open.e, t: newOpen },
      { s: pair.close.s, e: pair.close.e, t: newClose },
    ],
    prevStage: SIZE_STAGES[curStage].label,
    nextStage: spec.label,
    stageIndex: nextStage,
  };
}
