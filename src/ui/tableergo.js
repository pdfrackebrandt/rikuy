// Power-user UI/UX wave 28: Table Ergonomics (Tell Me only).
//   - Transpose Enclosing LaTeX Table
//   - Sort Table Rows by Current Column (numeric-aware)
//   - Convert Enclosing Table to Booktabs Rules
// Pure source scanners & edit builders; comments (%...) are masked for scanning but kept in output.

import { findEnclosingTabular } from './tableio.js';
import { maskIgnoredExtended } from './mathclean.js';

const TAB = 'tabular, tabular*, or tabularx';

// ---- Low-level scanning ------------------------------------------------------------------------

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

// Column spec range of a tabular environment: { s, e, spec } (inside the braces)
function specRange(src, env) {
  const masked = maskIgnoredExtended(src);
  let i = env.afterBegin != null ? env.afterBegin : -1;
  if (i < 0) {
    const m = /^\\begin\{(tabular\*?|tabularx)\}/.exec(masked.slice(env.start));
    i = env.start + (m ? m[0].length : 0);
  }
  const ws = () => { while (i < env.bodyStart && /\s/.test(masked[i])) i++; };
  ws();
  if (env.name !== 'tabular') {
    if (masked[i] === '{') { const n = groupEnd(masked, i, '{', '}'); if (n > 0) i = n; }
    ws();
  }
  if (masked[i] === '[') { const n = groupEnd(masked, i, '[', ']'); if (n > 0) i = n; }
  ws();
  if (masked[i] === '{') {
    const n = groupEnd(masked, i, '{', '}');
    if (n > 0) return { s: i + 1, e: n - 1, spec: src.slice(i + 1, n - 1) };
  }
  return null;
}

function enclosing(src, caret) {
  const env = findEnclosingTabular(src, caret);
  if (!env) return null;
  const m = /^\\begin\{(tabular\*?|tabularx)\}/.exec(src.slice(env.start));
  env.afterBegin = env.start + (m ? m[0].length : 0);
  return env;
}

const RULE_RE = /\\(toprule|midrule|bottomrule|hline|hdashline)(?![A-Za-z@])(?:\s*\[[^\]]*\])?/y;
const PARTIAL_RE = /\\(cmidrule|cline|specialrule|addlinespace|morecmidrules)(?![A-Za-z@])/y;

// Split a table body into physical rows, each { raw, sep } where sep is the row terminator
// ('\\', '\\\\[2pt]', '\\*' ...) or '' for the last piece.
function splitPhysicalRows(body, maskedBody) {
  const rows = [];
  let start = 0;
  let depth = 0;
  for (let i = 0; i < maskedBody.length; i++) {
    const ch = maskedBody[i];
    if (ch === '{') depth++;
    else if (ch === '}') { if (depth > 0) depth--; }
    else if (ch === '\\' && maskedBody[i + 1] === '\\' && depth === 0) {
      const raw = body.slice(start, i);
      let j = i + 2;
      if (maskedBody[j] === '*') j++;
      let k = j;
      while (k < maskedBody.length && (maskedBody[k] === ' ' || maskedBody[k] === '\t')) k++;
      if (maskedBody[k] === '[') { const n = groupEnd(maskedBody, k, '[', ']'); if (n > 0) j = n; }
      rows.push({ raw, sep: body.slice(i, j) });
      i = j - 1;
      start = j;
    } else if (ch === '\\') {
      i++;
    }
  }
  rows.push({ raw: body.slice(start), sep: '' });
  return rows;
}

const isBlankish = (s) => !s.replace(/%[^\n]*/g, '').trim();

// Classify what a physical row contains: leading rules, cells, trailing rules.
function parsePhysicalRow(raw, maskedRaw) {
  const lead = [];
  const trail = [];
  let partial = false;
  let i = 0;
  const skipSpace = (k) => { while (k < maskedRaw.length && /\s/.test(maskedRaw[k])) k++; return k; };
  i = skipSpace(0);
  // leading rules / comments
  for (;;) {
    if (maskedRaw[i] === '%') { while (i < maskedRaw.length && maskedRaw[i] !== '\n') i++; i = skipSpace(i); continue; }
    RULE_RE.lastIndex = i;
    const m = RULE_RE.exec(maskedRaw);
    if (m) { lead.push({ kind: m[1], text: raw.slice(i, i + m[0].length).trim() }); i = skipSpace(i + m[0].length); continue; }
    PARTIAL_RE.lastIndex = i;
    if (PARTIAL_RE.exec(maskedRaw)) {
      partial = true;
      const n = maskedRaw.indexOf('\n', i);
      i = n < 0 ? maskedRaw.length : skipSpace(n);
      continue;
    }
    break;
  }
  const contentStart = i;
  // find trailing rules: scan from end
  let end = maskedRaw.length;
  // trim trailing whitespace
  const tailRules = [];
  for (;;) {
    let k = end;
    while (k > contentStart && /\s/.test(maskedRaw[k - 1])) k--;
    // rule ending at k
    let found = null;
    const re = /\\(toprule|midrule|bottomrule|hline|hdashline)(?![A-Za-z@])(?:\s*\[[^\]]*\])?/g;
    for (let m; (m = re.exec(maskedRaw.slice(contentStart, k)));) {
      if (contentStart + m.index + m[0].length === k) found = { kind: m[1], s: contentStart + m.index, text: raw.slice(contentStart + m.index, k).trim() };
    }
    if (found) { tailRules.unshift({ kind: found.kind, text: found.text }); end = found.s; continue; }
    break;
  }
  const content = raw.slice(contentStart, end);
  const maskedContent = maskedRaw.slice(contentStart, end);
  trail.push(...tailRules);
  return { lead, content, maskedContent, contentStart, trail, partial, hasContent: !isBlankish(maskedContent) };
}

// Split cell text at top-level &
function splitCellsRaw(content, maskedContent) {
  const cells = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < maskedContent.length; i++) {
    const ch = maskedContent[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { if (depth > 0) depth--; }
    else if (ch === '&' && depth === 0) { cells.push(content.slice(start, i)); start = i + 1; }
  }
  cells.push(content.slice(start));
  return cells;
}

// Parse an enclosing table into logical rows.
// Returns { rows: [{ cells, maskedCells, lead, trail, indent }], spans, spec }
function parseTable(src, env) {
  const body = src.slice(env.bodyStart, env.bodyEnd);
  const maskedBody = maskIgnoredExtended(src).slice(env.bodyStart, env.bodyEnd);
  const phys = splitPhysicalRows(body, maskedBody);
  const rows = [];
  let pendingLead = [];
  let spans = false;
  let offset = 0;
  const physInfo = [];
  for (const p of phys) {
    const maskedRaw = maskedBody.slice(offset, offset + p.raw.length);
    const info = parsePhysicalRow(p.raw, maskedRaw);
    physInfo.push({ p, info, offset });
    offset += p.raw.length + p.sep.length;
  }
  physInfo.forEach(({ p, info, offset: off }, idx) => {
    pendingLead.push(...info.lead);
    if (/\\(multicolumn|multirow)(?![A-Za-z@])/.test(info.maskedContent)) spans = true;
    if (info.hasContent) {
      const indentM = /(^|\n)([ \t]*)[^\s]/.exec(info.content);
      rows.push({
        cells: splitCellsRaw(info.content, info.maskedContent),
        maskedCells: splitCellsRaw(info.maskedContent, info.maskedContent),
        lead: pendingLead,
        trail: [],
        sep: p.sep,
        indent: indentM ? indentM[2] : '',
        start: env.bodyStart + off + info.contentStart,
        end: env.bodyStart + off + info.contentStart + info.content.length,
      });
      pendingLead = [];
      rows[rows.length - 1].trail.push(...info.trail);
    } else if (rows.length) {
      rows[rows.length - 1].trail.push(...pendingLead, ...info.trail);
      pendingLead = [];
    } else {
      pendingLead.push(...info.trail);
    }
    if (idx === physInfo.length - 1 && !p.sep) { /* tail */ }
  });
  const tail = pendingLead;
  return { rows, tail, spans, body };
}

function bodyIndent(parsed) {
  for (const r of parsed.rows) if (r.indent) return r.indent;
  return '  ';
}

function detectEol(src) {
  return src.includes('\r\n') ? '\r\n' : '\n';
}

// ---- Column spec helpers -----------------------------------------------------------------------

// Split a column spec into column tokens (each with its preceding decorations) and a trailing decoration.
function specColumns(spec) {
  const cols = [];
  let deco = '';
  let i = 0;
  const readGroup = (k, open, close) => { const n = groupEnd(spec, k, open, close); return n > 0 ? n : spec.length; };
  while (i < spec.length) {
    const ch = spec[i];
    if (/\s/.test(ch)) { deco += ch; i++; continue; }
    if (ch === '|' ) { deco += ch; i++; continue; }
    if (ch === '@' || ch === '!' || ch === '>') {
      let k = i + 1;
      while (k < spec.length && /\s/.test(spec[k])) k++;
      const n = spec[k] === '{' ? readGroup(k, '{', '}') : k + 1;
      deco += spec.slice(i, n); i = n; continue;
    }
    if (ch === '<') {
      let k = i + 1;
      while (k < spec.length && /\s/.test(spec[k])) k++;
      const n = spec[k] === '{' ? readGroup(k, '{', '}') : k + 1;
      if (cols.length) cols[cols.length - 1] += spec.slice(i, n); else deco += spec.slice(i, n);
      i = n; continue;
    }
    if (ch === '*') {
      // *{n}{spec}: expand
      let k = i + 1;
      while (k < spec.length && /\s/.test(spec[k])) k++;
      const n1 = spec[k] === '{' ? readGroup(k, '{', '}') : -1;
      let k2 = n1;
      while (n1 > 0 && k2 < spec.length && /\s/.test(spec[k2])) k2++;
      const n2 = n1 > 0 && spec[k2] === '{' ? readGroup(k2, '{', '}') : -1;
      if (n2 > 0) {
        const count = parseInt(spec.slice(k + 1, n1 - 1), 10);
        const inner = specColumns(spec.slice(k2 + 1, n2 - 1));
        const times = Number.isFinite(count) && count > 0 && count < 200 ? count : 1;
        for (let t = 0; t < times; t++) {
          inner.cols.forEach((c, ci) => cols.push((t === 0 && ci === 0 ? deco : '') + c));
          if (t === 0) deco = '';
        }
        deco += inner.trail;
        i = n2; continue;
      }
    }
    if ('lcrpmbXSs'.includes(ch)) {
      let tok = ch;
      let k = i + 1;
      if ('pmbS'.includes(ch)) {
        while (k < spec.length && /\s/.test(spec[k])) k++;
        if (spec[k] === '[') { const n = readGroup(k, '[', ']'); tok += spec.slice(k, n); k = n; while (k < spec.length && /\s/.test(spec[k])) k++; }
        if (spec[k] === '{') { const n = readGroup(k, '{', '}'); tok += spec.slice(i + 1, n); k = n; }
      }
      cols.push(deco + tok);
      deco = '';
      i = k; continue;
    }
    // unknown char: treat as decoration
    deco += ch; i++;
  }
  return { cols, trail: deco };
}

function alignLetter(colTok) {
  const m = /[lcrpmbXS](?![^{}]*\})/.exec(colTok.replace(/^[|@!<>{}\s\d.]*/, '')) || /[lcrpmbXS]/.exec(colTok);
  return m ? m[0] : 'l';
}

// ---- 1. Transpose ------------------------------------------------------------------------------

export function transposeTableEdit(src, caret) {
  const env = enclosing(src, caret);
  if (!env) return { error: 'no-table' };
  const parsed = parseTable(src, env);
  if (parsed.spans) return { error: 'spans' };
  const rows = parsed.rows;
  if (!rows.length) return { error: 'empty' };
  const nRows = rows.length;
  const nCols = Math.max(...rows.map((r) => r.cells.length));
  if (nRows < 2 && nCols < 2) return { error: 'too-small' };

  const grid = rows.map((r) => {
    const c = r.cells.map((x) => x.trim());
    while (c.length < nCols) c.push('');
    return c;
  });

  // Framing
  const topRules = rows[0].lead;
  const headerRules = nRows > 1 ? [...rows[0].trail, ...rows[1].lead] : [];
  const bottomRules = [...rows[nRows - 1].trail, ...parsed.tail];

  const eol = detectEol(src);
  const indent = bodyIndent(parsed);
  const lines = [];
  for (const r of topRules) lines.push(indent + r.text);
  for (let c = 0; c < nCols; c++) {
    const cells = [];
    for (let r = 0; r < nRows; r++) cells.push(grid[r][c]);
    lines.push(indent + cells.join(' & ') + ' \\\\');
    if (c === 0 && nCols > 1) for (const r of headerRules) lines.push(indent + r.text);
  }
  for (const r of bottomRules) lines.push(indent + r.text);

  // remove the last row terminator's nothing: keep a trailing newline before \end if body had one
  const bodyEndsNl = /\n[ \t]*$/.test(parsed.body) || !/\n/.test(parsed.body.trim());
  const endIndentM = /(?:^|\n)([ \t]*)$/.exec(parsed.body);
  const newBody = eol + lines.join(eol) + (bodyEndsNl ? eol + (endIndentM ? endIndentM[1] : '') : '');

  const edits = [{ s: env.bodyStart, e: env.bodyEnd, t: newBody }];

  // Column spec: new count = old row count
  const sr = specRange(src, env);
  if (sr) {
    const { cols, trail } = specColumns(sr.spec);
    const out = [];
    for (let i = 0; i < nRows; i++) {
      if (i < cols.length) out.push(cols[i]);
      else {
        const last = cols[cols.length - 1] || 'l';
        const deco = /^[|\s]*/.exec(last)[0];
        out.push(deco + alignLetter(last));
      }
    }
    const newSpec = out.join('') + trail;
    if (newSpec !== sr.spec) edits.unshift({ s: sr.s, e: sr.e, t: newSpec });
  }
  return { edits, oldRows: nRows, oldCols: nCols, name: env.name };
}

// ---- 2. Sort rows by current column ------------------------------------------------------------

function numericValue(cell) {
  let s = String(cell || '');
  s = s.replace(/(^|[^\\])%.*$/, '$1');
  for (let k = 0; k < 6; k++) {
    s = s.replace(/\\(textbf|mathrm|mathbf|textit|emph|text|textrm|mathit|mathsf)\s*\{([^{}]*)\}/g, '$2');
  }
  s = s.replace(/\$/g, '').replace(/,/g, '').replace(/\\,/g, '').replace(/%|\\%/g, '').replace(/~/g, '').trim();
  s = s.replace(/^\{(.*)\}$/, '$1').trim();
  if (!/^[-+−]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(s)) return null;
  return parseFloat(s.replace('−', '-'));
}

function sortKeyText(cell) {
  let s = String(cell || '').replace(/(^|[^\\])%.*$/, '$1');
  for (let k = 0; k < 6; k++) {
    s = s.replace(/\\(textbf|mathrm|mathbf|textit|emph|text|textrm|mathit|mathsf)\s*\{([^{}]*)\}/g, '$2');
  }
  return s.replace(/[{}$]/g, '').trim().toLowerCase();
}

export function sortTableByColumnEdit(src, caret) {
  const env = enclosing(src, caret);
  if (!env) return { error: 'no-table' };
  const parsed = parseTable(src, env);
  if (parsed.spans) return { error: 'spans' };
  const rows = parsed.rows;
  if (!rows.length) return { error: 'empty' };

  // current row & column
  let ri = rows.findIndex((r) => caret >= r.start && caret <= r.end + (r.sep ? r.sep.length : 0));
  if (ri < 0) {
    // caret on a rule or before first row / after last: choose nearest row
    ri = caret < rows[0].start ? 0 : rows.length - 1;
    for (let k = 0; k < rows.length - 1; k++) if (caret > rows[k].end && caret < rows[k + 1].start) ri = k + 1;
  }
  const row = rows[ri];
  const masked = maskIgnoredExtended(src);
  let col = 0;
  let depth = 0;
  const from = Math.min(Math.max(caret, row.start), row.end);
  for (let i = row.start; i < from; i++) {
    const ch = masked[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { if (depth > 0) depth--; }
    else if (ch === '&' && depth === 0) col++;
  }

  // header detection: a rule between row 0 and row 1
  const hasHeader = rows.length > 1 && (rows[0].trail.length > 0 || rows[1].lead.length > 0);
  const first = hasHeader ? 1 : 0;
  const data = rows.slice(first);
  if (data.length < 2) return { error: 'too-few', col };

  const cellOf = (r) => (col < r.maskedCells.length ? r.maskedCells[col] : '');
  const nonEmpty = data.map(cellOf).filter((c) => sortKeyText(c) !== '');
  const numeric = nonEmpty.length > 0 && nonEmpty.every((c) => numericValue(c) !== null);

  const decorated = data.map((r, i) => ({ r, i }));
  decorated.sort((a, b) => {
    const ca = cellOf(a.r);
    const cb = cellOf(b.r);
    let d;
    if (numeric) {
      const va = numericValue(ca);
      const vb = numericValue(cb);
      if (va === null && vb === null) d = 0;
      else if (va === null) d = 1;
      else if (vb === null) d = -1;
      else d = va - vb;
    } else {
      const ta = sortKeyText(ca);
      const tb = sortKeyText(cb);
      d = ta < tb ? -1 : ta > tb ? 1 : 0;
    }
    return d !== 0 ? d : a.i - b.i;
  });
  if (decorated.every((x, i) => x.i === i)) return { error: 'already-sorted', col, numeric };

  // Rebuild the body: keep every rule in its slot, swap row contents.
  const eol = detectEol(src);
  const indent = bodyIndent(parsed);
  const lines = [];
  const emitRules = (rs) => { for (const r of rs) lines.push(indent + r.text); };
  const emitRow = (r) => {
    const txt = r.cells.map((c) => c.trim()).join(' & ');
    lines.push(indent + txt + (r.sep ? ' \\\\' + r.sep.slice(2) : ' \\\\'));
  };
  rows.forEach((r, k) => {
    emitRules(r.lead);
    const src2 = k >= first ? decorated[k - first].r : r;
    // keep the row's own separator style
    const txt = src2.cells.map((c) => c.trim()).join(' & ');
    lines.push(indent + txt + (r.sep ? ' \\\\' + r.sep.slice(2) : (k === rows.length - 1 && !r.sep ? ' \\\\' : '')));
    emitRules(r.trail);
  });
  emitRules(parsed.tail);
  void emitRow;
  const bodyEndsNl = /\n[ \t]*$/.test(parsed.body) || !/\n/.test(parsed.body.trim());
  const endIndentM = /(?:^|\n)([ \t]*)$/.exec(parsed.body);
  const newBody = eol + lines.join(eol) + (bodyEndsNl ? eol + (endIndentM ? endIndentM[1] : '') : '');
  return { edit: { s: env.bodyStart, e: env.bodyEnd, t: newBody }, col, numeric, count: data.length };
}

// ---- 3. Convert to booktabs --------------------------------------------------------------------

export function convertTableToBooktabsEdits(src, caret) {
  const env = enclosing(src, caret);
  if (!env) return { error: 'no-table' };
  const masked = maskIgnoredExtended(src);
  const edits = [];
  // rules in the body
  const rules = [];
  const body = masked.slice(env.bodyStart, env.bodyEnd);
  const re = /\\(hline|toprule|midrule|bottomrule)(?![A-Za-z@])/g;
  let depth = 0;
  for (let m; (m = re.exec(body));) {
    rules.push({ kind: m[1], s: env.bodyStart + m.index, e: env.bodyStart + m.index + m[0].length });
  }
  void depth;
  const hlines = rules.filter((r) => r.kind === 'hline');
  const allH = rules.length > 0 && rules.every((r) => r.kind === 'hline');
  rules.forEach((r, idx) => {
    if (r.kind !== 'hline') return;
    let t;
    if (idx === 0 && rules.length > 1) t = '\\toprule';
    else if (idx === rules.length - 1 && !/[^\s]/.test(masked.slice(r.e, env.bodyEnd))) t = '\\bottomrule';
    else if (idx === 0) t = '\\toprule';
    else t = '\\midrule';
    void allH;
    edits.push({ s: r.s, e: r.e, t });
  });
  // vertical bars in spec
  const sr = specRange(src, env);
  let bars = 0;
  if (sr && sr.spec.includes('|')) {
    let out = '';
    let i = 0;
    const spec = sr.spec;
    while (i < spec.length) {
      const ch = spec[i];
      if (ch === '@' || ch === '!' || ch === '>' || ch === '<') {
        let k = i + 1;
        while (k < spec.length && /\s/.test(spec[k])) k++;
        if (spec[k] === '{') { const n = groupEnd(spec, k, '{', '}'); const e = n > 0 ? n : spec.length; out += spec.slice(i, e); i = e; continue; }
      }
      if (ch === '|') { bars++; i++; continue; }
      out += ch; i++;
    }
    if (bars) edits.push({ s: sr.s, e: sr.e, t: out });
  }
  if (!hlines.length && !bars) return { error: 'already', name: env.name };
  edits.sort((a, b) => a.s - b.s);
  return { edits, hlines: hlines.length, bars, name: env.name, start: env.start };
}

export { TAB as TABLE_ENV_NAMES };
