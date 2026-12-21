// Power-user UI/UX wave 34: Table & Column Precision (Tell Me only).
//   - Duplicate Current LaTeX Table Row
//   - Delete Current LaTeX Table Column at Caret
//   - Insert Blank LaTeX Table Column to the Right
// Supports tabular, tabular*, tabularx, longtable, and array environments.

import { maskIgnored } from './refinspector.js';
import { scanEnvironments } from '../mathdelims.js';

const TABLE_ENVS = new Set(['tabular', 'tabular*', 'tabularx', 'longtable', 'array']);
const WIDTH_ARG_ENVS = new Set(['tabular*', 'tabularx']);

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

// Find innermost enclosing table environment around caret, plus its column spec range and body bounds.
export function findEnclosingTableEnv(src, caret) {
  const masked = maskIgnored(src);
  const envs = scanEnvironments(src).filter((e) => TABLE_ENVS.has(e.name));
  let best = null;
  for (const e of envs) {
    if (e.beginStart <= caret && caret <= e.endEnd) {
      if (!best || (e.endEnd - e.beginStart) < (best.endEnd - best.beginStart)) best = e;
    }
  }
  if (!best) return null;

  let i = best.beginRawEnd;
  const ws = () => { while (i < best.endStart && /\s/.test(masked[i])) i++; };
  ws();
  if (WIDTH_ARG_ENVS.has(best.name)) {
    if (masked[i] === '{') {
      const n = groupEnd(masked, i, '{', '}');
      if (n > 0) i = n;
    }
    ws();
  }
  if (masked[i] === '[') {
    const n = groupEnd(masked, i, '[', ']');
    if (n > 0) i = n;
  }
  ws();
  let specStart = -1;
  let specEnd = -1;
  let bodyStart = i;
  if (masked[i] === '{') {
    const n = groupEnd(masked, i, '{', '}');
    if (n > 0) {
      specStart = i + 1;
      specEnd = n - 1;
      bodyStart = n;
    }
  }
  return {
    name: best.name,
    beginStart: best.beginStart,
    endStart: best.endStart,
    endEnd: best.endEnd,
    specStart,
    specEnd,
    spec: specStart >= 0 ? src.slice(specStart, specEnd) : null,
    bodyStart,
    bodyEnd: best.endStart,
  };
}

// Expand *{N}{sub} in a column spec so every column has an explicit token.
function expandStarSpec(spec) {
  let out = '';
  for (let i = 0; i < spec.length; i++) {
    if (spec[i] === '*') {
      let j = i + 1;
      while (j < spec.length && /\s/.test(spec[j])) j++;
      if (spec[j] === '{') {
        const nEnd = groupEnd(spec, j, '{', '}');
        if (nEnd > 0) {
          const count = parseInt(spec.slice(j + 1, nEnd - 1).trim(), 10);
          let k = nEnd;
          while (k < spec.length && /\s/.test(spec[k])) k++;
          if (spec[k] === '{' && Number.isFinite(count) && count >= 0 && count <= 200) {
            const subEnd = groupEnd(spec, k, '{', '}');
            if (subEnd > 0) {
              const sub = expandStarSpec(spec.slice(k + 1, subEnd - 1));
              out += sub.repeat(count);
              i = subEnd - 1;
              continue;
            }
          }
        }
      }
    }
    out += spec[i];
  }
  return out;
}

// Tokenize a tabular column spec into { leadingSep, cols: [{ token, afterSep }] }.
export function parseColSpec(rawSpec) {
  const spec = expandStarSpec(rawSpec || '');
  let i = 0;
  const n = spec.length;
  const readSep = () => {
    let sep = '';
    while (i < n) {
      const ch = spec[i];
      if (ch === '|' || /\s/.test(ch)) { sep += ch; i++; continue; }
      if ((ch === '@' || ch === '!') && spec[i + 1] === '{') {
        const end = groupEnd(spec, i + 1, '{', '}');
        if (end > 0) { sep += spec.slice(i, end); i = end; continue; }
      }
      break;
    }
    return sep;
  };

  const leadingSep = readSep();
  const cols = [];
  while (i < n) {
    let token = '';
    // Optional >{...} before column
    while (i < n && spec[i] === '>' && spec[i + 1] === '{') {
      const end = groupEnd(spec, i + 1, '{', '}');
      if (end > 0) { token += spec.slice(i, end); i = end; }
      else break;
      while (i < n && /\s/.test(spec[i])) { token += spec[i]; i++; }
    }
    if (i >= n) {
      if (token && cols.length) cols[cols.length - 1].afterSep += token;
      break;
    }
    const ch = spec[i];
    if (/[pbm]/.test(ch) && spec[i + 1] === '{') {
      const end = groupEnd(spec, i + 1, '{', '}');
      token += end > 0 ? spec.slice(i, end) : ch;
      i = end > 0 ? end : i + 1;
    } else if (/[wW]/.test(ch) && spec[i + 1] === '{') {
      const e1 = groupEnd(spec, i + 1, '{', '}');
      const e2 = e1 > 0 && spec[e1] === '{' ? groupEnd(spec, e1, '{', '}') : -1;
      const end = e2 > 0 ? e2 : e1;
      token += end > 0 ? spec.slice(i, end) : ch;
      i = end > 0 ? end : i + 1;
    } else if (ch === 'D' && spec[i + 1] === '{') {
      let cur = i + 1;
      for (let g = 0; g < 3 && spec[cur] === '{'; g++) {
        const e = groupEnd(spec, cur, '{', '}');
        if (e < 0) break;
        cur = e;
      }
      token += spec.slice(i, cur);
      i = cur;
    } else if (ch === 'S' && spec[i + 1] === '[') {
      const end = groupEnd(spec, i + 1, '[', ']');
      token += end > 0 ? spec.slice(i, end) : ch;
      i = end > 0 ? end : i + 1;
    } else {
      token += ch;
      i++;
    }
    // Optional <{...} after column
    while (i < n && spec[i] === '<' && spec[i + 1] === '{') {
      const end = groupEnd(spec, i + 1, '{', '}');
      if (end > 0) { token += spec.slice(i, end); i = end; }
      else break;
    }
    const afterSep = readSep();
    cols.push({ token, afterSep });
  }
  return { leadingSep, cols };
}

function serializeColSpec(parsed) {
  return parsed.leadingSep + parsed.cols.map((c) => c.token + c.afterSep).join('');
}

// Rule / structural commands that may precede or follow a row without being data cells.
const LEADING_RULE_RE = /^\s*(?:%[^\n]*\n?|(?:\\(?:hline|toprule|midrule|bottomrule|hdashline|endfirsthead|endhead|endfoot|endlastfoot)(?![A-Za-z@])(?:\s*\[[^\]]*\])?|\\(?:cline|cmidrule|specialrule|addlinespace|morecmidrules|rowcolor)(?![A-Za-z@])(?:\s*\([^)]*\))?(?:\s*\[[^\]]*\])?(?:\s*\{[^{}]*\})*))/;

// Split table body into physical rows separated by top-level \\ (with optional * and [spacing]) or \tabularnewline.
function splitTableRows(body, maskedBody) {
  const rows = [];
  let start = 0;
  let depth = 0;
  for (let i = 0; i < maskedBody.length; i++) {
    const ch = maskedBody[i];
    if (ch === '{') depth++;
    else if (ch === '}') { if (depth > 0) depth--; }
    else if (ch === '\\' && depth === 0) {
      if (maskedBody[i + 1] === '\\') {
        let j = i + 2;
        if (maskedBody[j] === '*') j++;
        let k = j;
        while (k < maskedBody.length && (maskedBody[k] === ' ' || maskedBody[k] === '\t')) k++;
        if (maskedBody[k] === '[') {
          const end = groupEnd(maskedBody, k, '[', ']');
          if (end > 0) j = end;
        }
        rows.push({ start, contentEnd: i, sepStart: i, sepEnd: j, sep: body.slice(i, j) });
        i = j - 1;
        start = j;
      } else if (maskedBody.startsWith('\\tabularnewline', i) && !/[A-Za-z@]/.test(maskedBody[i + 15] || '')) {
        let j = i + 15;
        let k = j;
        while (k < maskedBody.length && (maskedBody[k] === ' ' || maskedBody[k] === '\t')) k++;
        if (maskedBody[k] === '[') {
          const end = groupEnd(maskedBody, k, '[', ']');
          if (end > 0) j = end;
        }
        rows.push({ start, contentEnd: i, sepStart: i, sepEnd: j, sep: body.slice(i, j) });
        i = j - 1;
        start = j;
      } else {
        i++;
      }
    }
  }
  rows.push({ start, contentEnd: body.length, sepStart: body.length, sepEnd: body.length, sep: '' });
  return rows;
}

// Peel leading rules / comments / whitespace from a physical row slice.
function analyzeRow(body, maskedBody, row) {
  const raw = body.slice(row.start, row.contentEnd);
  const masked = maskedBody.slice(row.start, row.contentEnd);
  let offset = 0;
  for (;;) {
    const m = LEADING_RULE_RE.exec(masked.slice(offset));
    if (!m || !m[0].length) break;
    offset += m[0].length;
  }
  // Skip remaining leading spaces/newlines to locate data start
  while (offset < masked.length && /\s/.test(masked[offset])) offset++;
  const dataStartRel = offset;
  // Also strip trailing whitespace/comments only for checking emptiness
  const dataRaw = raw.slice(dataStartRel);
  const dataMasked = masked.slice(dataStartRel);
  // Check if data is a longtable caption{...} or multicolumn-free blank
  const trimmedMasked = dataMasked.trim();
  const isCaption = /^\\caption\*?(?![A-Za-z@])/.test(trimmedMasked);
  const hasData = !!trimmedMasked && !isCaption;

  // Compute indentation of the line where data begins
  const absDataStart = row.start + dataStartRel;
  const lineStart = body.lastIndexOf('\n', absDataStart - 1) + 1;
  const linePrefix = body.slice(lineStart, absDataStart);
  const indent = /^[ \t]*$/.test(linePrefix) ? linePrefix : '';

  return {
    ...row,
    prefix: raw.slice(0, dataStartRel),
    dataStart: row.start + dataStartRel,
    dataEnd: row.contentEnd,
    dataRaw,
    dataMasked,
    hasData,
    indent,
  };
}

// Split a row's data region on top-level unescaped &
function splitRowCells(dataRaw, dataMasked) {
  const cells = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < dataMasked.length; i++) {
    const ch = dataMasked[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { if (depth > 0) depth--; }
    else if (ch === '&' && depth === 0) {
      cells.push({ raw: dataRaw.slice(start, i), masked: dataMasked.slice(start, i), relStart: start, relEnd: i });
      start = i + 1;
    }
  }
  cells.push({ raw: dataRaw.slice(start), masked: dataMasked.slice(start), relStart: start, relEnd: dataRaw.length });
  return cells;
}

// Detect \multicolumn{N}{...}{...} in a cell; returns { span, spanStart, spanEnd } or null.
function multicolumnInfo(cellMasked) {
  const m = /\\multicolumn\s*\{\s*(\d+)\s*\}/.exec(cellMasked);
  if (!m) return null;
  const span = parseInt(m[1], 10);
  if (!Number.isFinite(span) || span < 1) return null;
  const numIdx = cellMasked.indexOf(m[1], m.index);
  return { span, spanStart: numIdx, spanEnd: numIdx + m[1].length };
}

function findRowAndColAtCaret(analyzedRows, bodyStart, caret) {
  const rel = caret - bodyStart;
  for (let rIdx = 0; rIdx < analyzedRows.length; rIdx++) {
    const r = analyzedRows[rIdx];
    if (rel >= r.start && rel <= r.sepEnd) {
      if (!r.hasData) return { rowIdx: rIdx, row: r, colIdx: -1 };
      const cells = splitRowCells(r.dataRaw, r.dataMasked);
      const posInData = Math.max(0, Math.min(r.dataRaw.length, rel - r.dataStart));
      let logicalCol = 0;
      for (let ci = 0; ci < cells.length; ci++) {
        const cell = cells[ci];
        if (posInData <= cell.relEnd || ci === cells.length - 1) {
          return { rowIdx: rIdx, row: r, colIdx: logicalCol, cellIdx: ci, cells };
        }
        const mc = multicolumnInfo(cell.masked);
        logicalCol += mc ? mc.span : 1;
      }
      return { rowIdx: rIdx, row: r, colIdx: logicalCol, cellIdx: cells.length - 1, cells };
    }
  }
  return null;
}

// 1. Duplicate Current LaTeX Table Row
export function duplicateTableRowEdit(src, caret) {
  const env = findEnclosingTableEnv(src, caret);
  if (!env) return { error: 'Place the caret inside a tabular, tabular*, tabularx, longtable, or array environment.' };
  const body = src.slice(env.bodyStart, env.bodyEnd);
  const maskedBody = maskIgnored(src).slice(env.bodyStart, env.bodyEnd);
  const rows = splitTableRows(body, maskedBody).map((r) => analyzeRow(body, maskedBody, r));
  const loc = findRowAndColAtCaret(rows, env.bodyStart, caret);
  if (!loc || !loc.row.hasData) return { error: 'Place the caret on a table data row to duplicate.' };

  const r = loc.row;
  const rowContent = r.sep ? r.dataRaw : r.dataRaw.replace(/[ \t\r\n]+$/, '');
  const dupLine = r.indent + rowContent + (r.sep ? r.sep : '');

  if (r.sep) {
    const insertAt = env.bodyStart + r.sepEnd;
    const text = '\n' + dupLine;
    return {
      edits: [{ s: insertAt, e: insertAt, t: text }],
      caret: insertAt + 1 + r.indent.length,
    };
  }
  // Last row without trailing \\: add \\ to original row, then insert duplicated row below
  const rowEndAbs = env.bodyStart + r.dataEnd;
  const trimmedTail = r.dataRaw.length - r.dataRaw.replace(/[ \t\r\n]+$/, '').length;
  const insertAt = rowEndAbs - trimmedTail;
  const text = ' \\\\' + '\n' + r.indent + rowContent.trimStart();
  return {
    edits: [{ s: insertAt, e: insertAt, t: text }],
    caret: insertAt + 4 + r.indent.length,
  };
}

// 2. Delete Current LaTeX Table Column at Caret
export function deleteTableColumnEdit(src, caret) {
  const env = findEnclosingTableEnv(src, caret);
  if (!env) return { error: 'Place the caret inside a tabular, tabular*, tabularx, longtable, or array environment.' };
  const body = src.slice(env.bodyStart, env.bodyEnd);
  const maskedBody = maskIgnored(src).slice(env.bodyStart, env.bodyEnd);
  const rows = splitTableRows(body, maskedBody).map((r) => analyzeRow(body, maskedBody, r));
  const loc = findRowAndColAtCaret(rows, env.bodyStart, caret);
  if (!loc || !loc.row.hasData || loc.colIdx < 0) {
    return { error: 'Place the caret inside a table cell to delete its column.' };
  }

  const colIdx = loc.colIdx;
  const parsedSpec = env.spec != null ? parseColSpec(env.spec) : null;
  const dataRows = rows.filter((r) => r.hasData);
  const maxCells = Math.max(...dataRows.map((r) => splitRowCells(r.dataRaw, r.dataMasked).length), 0);
  const totalCols = parsedSpec ? parsedSpec.cols.length : maxCells;

  if (totalCols <= 1 || maxCells <= 1) {
    return { error: 'Cannot delete the only column in the table.' };
  }

  // Check for \multicolumn spanning across colIdx
  for (const r of dataRows) {
    const cells = splitRowCells(r.dataRaw, r.dataMasked);
    let logical = 0;
    for (const cell of cells) {
      const mc = multicolumnInfo(cell.masked);
      const span = mc ? mc.span : 1;
      if (mc && span > 1 && logical <= colIdx && colIdx < logical + span) {
        return { error: 'Cannot delete column ' + (colIdx + 1) + ': a \\multicolumn spans across it.' };
      }
      logical += span;
    }
  }

  // Rebuild body with colIdx removed from each data row
  let newBody = '';
  let nextCaretOffsetInBody = null;
  for (let ri = 0; ri < rows.length; ri++) {
    const r = rows[ri];
    if (!r.hasData) {
      newBody += body.slice(r.start, r.sepEnd);
      continue;
    }
    const cells = splitRowCells(r.dataRaw, r.dataMasked);
    const kept = [];
    let logical = 0;
    for (const cell of cells) {
      const mc = multicolumnInfo(cell.masked);
      const span = mc ? mc.span : 1;
      if (logical !== colIdx) kept.push(cell.raw.trim());
      logical += span;
    }
    const trailSpace = r.sep ? ' ' : (/[ \t\r\n]+$/.exec(r.dataRaw)?.[0] || '');
    const rowStartInNew = newBody.length + r.prefix.length;
    if (ri === loc.rowIdx) nextCaretOffsetInBody = rowStartInNew;
    newBody += r.prefix + kept.join(' & ') + trailSpace + r.sep;
  }

  const edits = [];
  let specDelta = 0;
  if (parsedSpec && colIdx < parsedSpec.cols.length) {
    const nextCols = parsedSpec.cols.filter((_, idx) => idx !== colIdx);
    const newSpec = serializeColSpec({ leadingSep: parsedSpec.leadingSep, cols: nextCols });
    edits.push({ s: env.specStart, e: env.specEnd, t: newSpec });
    specDelta = newSpec.length - (env.specEnd - env.specStart);
  }
  edits.push({ s: env.bodyStart, e: env.bodyEnd, t: newBody });

  const caretPos = nextCaretOffsetInBody != null ? env.bodyStart + specDelta + nextCaretOffsetInBody : caret;
  return { edits, colIdx, caret: caretPos };
}

// 3. Insert Blank LaTeX Table Column to the Right
export function insertTableColumnRightEdit(src, caret) {
  const env = findEnclosingTableEnv(src, caret);
  if (!env) return { error: 'Place the caret inside a tabular, tabular*, tabularx, longtable, or array environment.' };
  const body = src.slice(env.bodyStart, env.bodyEnd);
  const maskedBody = maskIgnored(src).slice(env.bodyStart, env.bodyEnd);
  const rows = splitTableRows(body, maskedBody).map((r) => analyzeRow(body, maskedBody, r));
  const loc = findRowAndColAtCaret(rows, env.bodyStart, caret);
  if (!loc || !loc.row.hasData || loc.colIdx < 0) {
    return { error: 'Place the caret inside a table cell to insert a column to its right.' };
  }

  const colIdx = loc.colIdx;
  const parsedSpec = env.spec != null ? parseColSpec(env.spec) : null;

  let newBody = '';
  let nextCaretOffsetInBody = null;
  for (let ri = 0; ri < rows.length; ri++) {
    const r = rows[ri];
    if (!r.hasData) {
      newBody += body.slice(r.start, r.sepEnd);
      continue;
    }
    const cells = splitRowCells(r.dataRaw, r.dataMasked);
    const outCells = [];
    let logical = 0;
    let inserted = false;
    let insertedAtOutIdx = -1;
    for (const cell of cells) {
      const mc = multicolumnInfo(cell.masked);
      const span = mc ? mc.span : 1;
      if (mc && span > 1 && logical <= colIdx && colIdx + 1 < logical + span) {
        // Spans strictly across the insertion boundary: increment span
        const updated = cell.raw.slice(0, mc.spanStart) + String(span + 1) + cell.raw.slice(mc.spanEnd);
        outCells.push(updated.trim());
        inserted = true;
      } else {
        outCells.push(cell.raw.trim());
        if (!inserted && logical + span - 1 === colIdx) {
          insertedAtOutIdx = outCells.length;
          outCells.push('');
          inserted = true;
        }
      }
      logical += span;
    }
    if (!inserted) {
      insertedAtOutIdx = outCells.length;
      outCells.push('');
    }
    const joined = outCells.join(' & ');
    const trailSpace = r.sep ? ' ' : (/[ \t\r\n]+$/.exec(r.dataRaw)?.[0] || '');
    const rowStartInNew = newBody.length + r.prefix.length;
    if (ri === loc.rowIdx && insertedAtOutIdx >= 0) {
      const beforeNewCell = outCells.slice(0, insertedAtOutIdx).join(' & ');
      nextCaretOffsetInBody = rowStartInNew + beforeNewCell.length + 3; // after ' & '
    }
    newBody += r.prefix + joined + trailSpace + r.sep;
  }

  const edits = [];
  let specDelta = 0;
  if (parsedSpec) {
    const insertIdx = Math.min(colIdx + 1, parsedSpec.cols.length);
    const prevCol = parsedSpec.cols[Math.min(colIdx, parsedSpec.cols.length - 1)];
    const border = prevCol && prevCol.afterSep.includes('|') ? '|' : '';
    const nextCols = parsedSpec.cols.slice();
    nextCols.splice(insertIdx, 0, { token: 'l', afterSep: border });
    const newSpec = serializeColSpec({ leadingSep: parsedSpec.leadingSep, cols: nextCols });
    edits.push({ s: env.specStart, e: env.specEnd, t: newSpec });
    specDelta = newSpec.length - (env.specEnd - env.specStart);
  }
  edits.push({ s: env.bodyStart, e: env.bodyEnd, t: newBody });

  const caretPos = nextCaretOffsetInBody != null ? env.bodyStart + specDelta + nextCaretOffsetInBody : caret;
  return { edits, colIdx, caret: caretPos };
}
