// Power-user UI/UX wave 24: Table CSV/TSV & Markdown I/O.
//   - Import CSV / TSV as LaTeX Table (modal with delimiter auto-detect/override, header,
//     booktabs + auto \usepackage{booktabs}, table float with caption/label, numeric right-align)
//   - Copy Enclosing Table as CSV (RFC-4180)
//   - Copy Enclosing Table as Markdown (GFM pipe table)

import { mk } from './dom.js';
import { hasPackage, usePackage, preambleEnd } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';

// ---- Shared cursor / clipboard / commit helpers ------------------------------------------------

export function activeCursor(app, at) {
  const act = typeof document !== 'undefined' ? document.activeElement : null;
  if (act && act.closest && act.closest('#srcpane') && app.cm) {
    const doc = app.cm.getDoc();
    const f = app.srcFile || app.main;
    const from = doc.indexFromPos(doc.getCursor('from'));
    const to = doc.indexFromPos(doc.getCursor('to'));
    return { f, a: Math.min(from, to), b: Math.max(from, to), fromSource: true };
  }
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return null;
  return { f: c.f, a: Math.min(c.a, c.b), b: Math.max(c.a, c.b), collapsed: c.collapsed, fromSource: false };
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b };
}

function centerPop(app, p, width) {
  if (!app.pop || app.pop.el !== p) return;
  const vw = typeof innerWidth !== 'undefined' ? innerWidth : 1024;
  const w = Math.min(width, vw - 24);
  const l = Math.max(12, Math.round((vw - w) / 2));
  app.pop.rect = { left: l, top: 64, right: l + w, bottom: 84 };
}

function writeClipboard(text, onDone) {
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch { /* ignore */ }
    if (onDone) onDone();
  };
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => { if (onDone) onDone(); }, fallback);
  } else {
    fallback();
  }
}

// ---- CSV / TSV parsing & LaTeX generation ------------------------------------------------------

export function detectDelimiter(text) {
  const sample = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter((l) => l.trim().length > 0).slice(0, 12);
  if (!sample.length) return ',';
  const candidates = ['\t', ',', ';'];
  let best = ',';
  let bestScore = -1;
  for (const d of candidates) {
    const counts = sample.map((line) => {
      let n = 0;
      let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') { i++; continue; }
          inQ = !inQ;
        } else if (!inQ && ch === d) {
          n++;
        }
      }
      return n;
    });
    const nonZero = counts.filter((c) => c > 0);
    if (!nonZero.length) continue;
    const total = nonZero.reduce((a, b) => a + b, 0);
    const first = counts[0];
    const consistent = counts.filter((c) => c === first && c > 0).length;
    // Prefer delimiters that appear consistently across rows; slight preference for tab then comma
    const tie = d === '\t' ? 0.3 : d === ',' ? 0.2 : 0.1;
    const score = consistent * 10 + total + tie;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

export function parseDelimited(text, delimiter) {
  const s = String(text || '').replace(/\r\n?/g, '\n');
  if (!s.trim()) return [];
  const d = delimiter || detectDelimiter(s);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"' && field.length === 0) {
      inQuotes = true;
      i++;
      continue;
    }
    if (ch === d) {
      row.push(field.trim());
      field = '';
      i++;
      continue;
    }
    if (ch === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      i++;
      continue;
    }
    field += ch;
    i++;
  }
  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

const LATEX_ESC = {
  '\\': '\\textbackslash{}',
  '&': '\\&',
  '%': '\\%',
  '$': '\\$',
  '#': '\\#',
  '_': '\\_',
  '{': '\\{',
  '}': '\\}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
};

export function escapeLatexCell(cell) {
  return String(cell == null ? '' : cell)
    .replace(/\r?\n+/g, ' ')
    .replace(/[\\&%$#_{}~^]/g, (ch) => LATEX_ESC[ch]);
}

export function isNumericCell(cell) {
  const s = String(cell == null ? '' : cell).trim();
  if (!s) return false;
  // Accepts integers, decimals, comma-grouped numbers, optional sign, currency prefix, %, or accounting parens
  const cleaned = s
    .replace(/^\((.+)\)$/, '$1')
    .replace(/^[$€£¥+-]\s*/, '')
    .replace(/%$/, '')
    .replace(/,/g, '')
    .trim();
  if (!cleaned) return false;
  return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(cleaned);
}

export function buildLatexTable(rows, opts = {}) {
  const header = opts.header !== false;
  const booktabs = opts.booktabs !== false;
  const wrapFloat = !!opts.wrapFloat;
  const rightAlignNumeric = opts.rightAlignNumeric !== false;
  const caption = (opts.caption || '').trim();
  const label = (opts.label || '').trim();

  if (!rows || !rows.length) return '';
  const colCount = Math.max(...rows.map((r) => r.length));
  const norm = rows.map((r) => {
    const out = r.slice();
    while (out.length < colCount) out.push('');
    return out;
  });

  const dataRows = header && norm.length > 1 ? norm.slice(1) : norm;
  const aligns = [];
  for (let c = 0; c < colCount; c++) {
    if (!rightAlignNumeric) {
      aligns.push('l');
      continue;
    }
    const nonEmpty = dataRows.map((r) => r[c].trim()).filter((v) => v.length > 0 && !/^(?:-|–|—|n\/a|na)$/i.test(v));
    aligns.push(nonEmpty.length > 0 && nonEmpty.every(isNumericCell) ? 'r' : 'l');
  }

  const indent = wrapFloat ? '  ' : '';
  const rowIndent = indent + '  ';
  const lines = [];
  if (wrapFloat) {
    lines.push('\\begin{table}[htbp]');
    lines.push('  \\centering');
  }
  lines.push(indent + '\\begin{tabular}{' + aligns.join('') + '}');
  lines.push(rowIndent + (booktabs ? '\\toprule' : '\\hline'));

  norm.forEach((r, idx) => {
    lines.push(rowIndent + r.map(escapeLatexCell).join(' & ') + ' \\\\');
    if (header && idx === 0 && norm.length > 1) {
      lines.push(rowIndent + (booktabs ? '\\midrule' : '\\hline'));
    }
  });

  lines.push(rowIndent + (booktabs ? '\\bottomrule' : '\\hline'));
  lines.push(indent + '\\end{tabular}');
  if (wrapFloat) {
    if (caption) lines.push('  \\caption{' + escapeLatexCell(caption) + '}');
    if (label) lines.push('  \\label{' + label + '}');
    lines.push('\\end{table}');
  }
  return lines.join('\n');
}

// ---- Import CSV / TSV Modal --------------------------------------------------------------------

export function openImportCsvModal(app, at) {
  const cur = activeCursor(app, at);
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-tableio', 'Import CSV / TSV as LaTeX Table');
  if (!p) return false;
  centerPop(app, p, 560);
  if (app.pop) app.pop.returnCaret = kept;

  const prefill = cur && cur.b > cur.a ? (app.src(cur.f) || '').slice(cur.a, cur.b) : '';

  const taLabel = mk('label', 'tio-block-lab', 'Paste CSV or TSV data');
  const ta = mk('textarea', 'tio-input mono');
  ta.id = 'tio-input';
  ta.rows = 6;
  ta.placeholder = 'Item,Count,Price\nApples,12,$3.50\nOranges,8,$4.25';
  ta.value = prefill;
  ta.setAttribute('aria-label', 'CSV or TSV data');
  taLabel.append(ta);
  p.append(taLabel);

  const controls = mk('div', 'tio-controls');

  const delimLab = mk('label', 'tio-lab', 'Delimiter ');
  const delimSel = mk('select', 'tio-sel');
  delimSel.id = 'tio-delim';
  delimSel.setAttribute('aria-label', 'Delimiter');
  for (const [v, l] of [['auto', 'Auto-detect'], [',', 'Comma (,)'], ['\t', 'Tab (TSV)'], [';', 'Semicolon (;)']]) {
    const o = mk('option', '', l);
    o.value = v;
    delimSel.append(o);
  }
  const delimHint = mk('span', 'tio-hint');
  delimHint.id = 'tio-delim-hint';
  delimLab.append(delimSel, delimHint);
  controls.append(delimLab);

  const makeCheck = (id, labelText, checked) => {
    const l = mk('label', 'tio-ck');
    const cb = mk('input');
    cb.type = 'checkbox';
    cb.id = id;
    cb.checked = checked;
    l.append(cb, document.createTextNode(' ' + labelText));
    return { l, cb };
  };

  const cHeader = makeCheck('tio-header', 'Header row', true);
  const cBooktabs = makeCheck('tio-booktabs', 'Booktabs rules', true);
  const cNumRight = makeCheck('tio-numright', 'Right-align numeric columns', true);
  const cFloat = makeCheck('tio-float', 'Wrap in table float', false);

  const checks = mk('div', 'tio-checks');
  checks.append(cHeader.l, cBooktabs.l, cNumRight.l, cFloat.l);
  controls.append(checks);

  const floatRow = mk('div', 'tio-float-row');
  floatRow.hidden = true;
  const capLab = mk('label', 'tio-lab', 'Caption ');
  const capIn = mk('input', 'tio-text');
  capIn.type = 'text';
  capIn.id = 'tio-caption';
  capIn.placeholder = 'Optional table caption';
  capLab.append(capIn);

  const lblLab = mk('label', 'tio-lab', 'Label ');
  const lblIn = mk('input', 'tio-text mono');
  lblIn.type = 'text';
  lblIn.id = 'tio-label';
  lblIn.placeholder = 'tab:results';
  lblLab.append(lblIn);
  floatRow.append(capLab, lblLab);
  controls.append(floatRow);
  p.append(controls);

  const pre = mk('pre', 'tio-preview mono');
  pre.id = 'tio-preview';
  pre.setAttribute('aria-label', 'LaTeX table preview');
  p.append(pre);

  const acts = mk('div', 'tio-acts');
  const ins = mk('button', 'bc-btn bc-pri primary', 'Insert Table');
  ins.type = 'button';
  ins.id = 'tio-insert';
  ins.setAttribute('data-default', '1');
  const cancel = mk('button', 'bc-btn', 'Cancel');
  cancel.type = 'button';
  cancel.id = 'tio-cancel';
  cancel.addEventListener('click', () => app.closePop());
  acts.append(ins, cancel);
  p.append(acts);

  const delimName = (d) => (d === '\t' ? 'Tab' : d === ';' ? 'Semicolon' : 'Comma');

  const currentLatex = () => {
    const raw = ta.value;
    const d = delimSel.value === 'auto' ? detectDelimiter(raw) : delimSel.value;
    delimHint.textContent = delimSel.value === 'auto' && raw.trim() ? ' (' + delimName(d) + ')' : '';
    const rows = parseDelimited(raw, d);
    if (!rows.length) return { rows: [], latex: '' };
    const latex = buildLatexTable(rows, {
      header: cHeader.cb.checked,
      booktabs: cBooktabs.cb.checked,
      rightAlignNumeric: cNumRight.cb.checked,
      wrapFloat: cFloat.cb.checked,
      caption: capIn.value,
      label: lblIn.value,
    });
    return { rows, latex };
  };

  const refresh = () => {
    floatRow.hidden = !cFloat.cb.checked;
    const { latex } = currentLatex();
    pre.textContent = latex || '% Paste CSV or TSV rows above to preview LaTeX output';
    // (the hint is a sentence, not LaTeX: on a phone it wraps instead of running past the edge)
    pre.classList.toggle('tio-preview-hint', !latex);
    ins.disabled = !latex;
  };

  for (const el of [ta, delimSel, cHeader.cb, cBooktabs.cb, cNumRight.cb, cFloat.cb, capIn, lblIn]) {
    el.addEventListener('input', refresh);
    el.addEventListener('change', refresh);
  }
  refresh();

  const doInsert = () => {
    const { rows, latex } = currentLatex();
    if (!rows.length || !latex) {
      app.toast('Paste at least one row of CSV or TSV data first.');
      return;
    }
    const fromSrc = !!(cur && cur.fromSource);
    const f = cur ? cur.f : (app.cur || app.main);
    const src = app.src(f) || '';
    const insS = cur ? cur.a : (() => { const e = src.lastIndexOf('\\end{document}'); return e >= 0 ? e : src.length; })();
    const insE = cur ? cur.b : insS;
    const before = insS > 0 && src[insS - 1] !== '\n' ? '\n' : '';
    const after = insE < src.length && src[insE] !== '\n' ? '\n' : '';
    const inserted = before + latex + after;

    const edits = [];
    const mainF = app.main;
    const mainSrc = mainF ? (app.src(mainF) || '') : '';
    let mainDelta = 0;
    if (cBooktabs.cb.checked && mainF && preambleEnd(mainSrc) >= 0 && !hasPackage(mainSrc, 'booktabs')) {
      const pkgEdits = usePackage(mainSrc, 'booktabs');
      for (const ed of pkgEdits) {
        edits.push({ f: mainF, s: ed.s, e: ed.e, t: ed.t });
        if (mainF === f && ed.e <= insS) mainDelta += ed.t.length - (ed.e - ed.s);
      }
    }
    edits.push({ f, s: insS, e: insE, t: inserted });

    if (app.pop) app.pop.returnCaret = null;
    app.closePop();

    const endPos = insS + mainDelta + before.length + latex.length;
    app.closeGroup();
    app.commit(edits, fromSrc ? null : { f, p: endPos, bias: 1 }, 'import-csv-table');
    app.closeGroup();
    if (fromSrc && app.cm) {
      const doc = app.cm.getDoc();
      doc.setCursor(doc.posFromIndex(Math.min(endPos, doc.getValue().length)));
      app.cm.focus();
    }
    const cols = Math.max(...rows.map((r) => r.length));
    app.toast('Inserted ' + rows.length + '×' + cols + ' LaTeX table.');
  };

  ins.addEventListener('click', doInsert);
  ta.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      doInsert();
    }
  });

  app.positionPop();
  requestAnimationFrame(() => ta.focus());
  return true;
}

// ---- Enclosing LaTeX Table Parser & CSV / Markdown Export --------------------------------------

function skipGroup(s, i, openCh, closeCh) {
  if (s[i] !== openCh) return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === openCh) d++;
    else if (s[k] === closeCh && --d === 0) return k + 1;
  }
  return -1;
}

function skipWs(s, i) {
  while (i < s.length && /\s/.test(s[i])) i++;
  return i;
}

export function findEnclosingTabular(src, pos) {
  if (typeof src !== 'string' || pos == null) return null;
  const masked = maskIgnoredExtended(src);
  const re = /\\(begin|end)\{(tabular\*?|tabularx)\}/g;
  const stack = [];
  const envs = [];
  let m;
  while ((m = re.exec(masked)) !== null) {
    const kind = m[1];
    const name = m[2];
    if (kind === 'begin') {
      stack.push({ name, start: m.index, afterBegin: m.index + m[0].length });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          const open = stack.splice(k, 1)[0];
          envs.push({ name, start: open.start, afterBegin: open.afterBegin, endStart: m.index, end: m.index + m[0].length });
          break;
        }
      }
    }
  }
  // Pick innermost enclosing environment
  let best = null;
  for (const env of envs) {
    if (pos >= env.start && pos <= env.end) {
      if (!best || (env.end - env.start) < (best.end - best.start)) best = env;
    }
  }
  if (!best) return null;

  // Advance past environment arguments:
  // tabular: [pos]? {cols}
  // tabular* / tabularx: {width} [pos]? {cols}
  let i = skipWs(masked, best.afterBegin);
  if (best.name === 'tabular*' || best.name === 'tabularx') {
    if (masked[i] === '{') {
      const next = skipGroup(masked, i, '{', '}');
      if (next > 0) i = skipWs(masked, next);
    }
  }
  if (masked[i] === '[') {
    const next = skipGroup(masked, i, '[', ']');
    if (next > 0) i = skipWs(masked, next);
  }
  if (masked[i] === '{') {
    const next = skipGroup(masked, i, '{', '}');
    if (next > 0) i = next;
  }

  return {
    name: best.name,
    start: best.start,
    end: best.end,
    bodyStart: i,
    bodyEnd: best.endStart,
    body: src.slice(i, best.endStart),
  };
}

function stripLineComments(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && i + 1 < s.length) {
      out += s[i] + s[i + 1];
      i++;
      continue;
    }
    if (s[i] === '%') {
      while (i < s.length && s[i] !== '\n') i++;
      if (i < s.length) out += '\n';
      continue;
    }
    out += s[i];
  }
  return out;
}

function splitRows(body) {
  const s = stripLineComments(body);
  const rows = [];
  let cur = '';
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '{') { depth++; cur += ch; continue; }
    if (ch === '}') { if (depth > 0) depth--; cur += ch; continue; }
    if (ch === '\\' && depth === 0 && s[i + 1] === '\\') {
      rows.push(cur);
      cur = '';
      i += 1;
      // Skip optional * and optional [spacing] after \\
      let j = i + 1;
      if (s[j] === '*') j++;
      while (j < s.length && (s[j] === ' ' || s[j] === '\t')) j++;
      if (s[j] === '[') {
        const endBr = skipGroup(s, j, '[', ']');
        if (endBr > 0) j = endBr;
      }
      i = j - 1;
      continue;
    }
    if (ch === '\\' && i + 1 < s.length) {
      cur += ch + s[i + 1];
      i++;
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) rows.push(cur);
  return rows;
}

function stripRules(row) {
  let s = row;
  // Remove \cmidrule[...](...){...}, \cline{...}, \addlinespace[...], \noalign{...}
  s = s.replace(/\\cmidrule(?:\s*\[[^\]]*\])?(?:\s*\([^)]*\))?\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\cline\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\addlinespace(?:\s*\[[^\]]*\])?/g, ' ');
  s = s.replace(/\\(?:hline|toprule|midrule|bottomrule|hdashline)(?![A-Za-z@])/g, ' ');
  return s.trim();
}

function splitCells(row) {
  const cells = [];
  let cur = '';
  let depth = 0;
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '\\' && i + 1 < row.length) {
      cur += ch + row[i + 1];
      i++;
      continue;
    }
    if (ch === '{') { depth++; cur += ch; continue; }
    if (ch === '}') { if (depth > 0) depth--; cur += ch; continue; }
    if (ch === '&' && depth === 0) {
      cells.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  cells.push(cur);
  return cells;
}

const UNWRAP_CMDS = new Set([
  'textbf', 'emph', 'textit', 'textrm', 'texttt', 'textsf', 'textsc',
  'underline', 'text', 'mathrm', 'mathbf', 'mathit', 'mathsf', 'mathtt',
]);

function unwrapInlineCommands(input) {
  let s = input.trim();
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 12) {
    changed = false;
    // Unwrap outer $...$ or \(...\)
    if (s.length >= 2 && s.startsWith('$') && s.endsWith('$') && !s.startsWith('$$') && !s.endsWith('\\$')) {
      const inner = s.slice(1, -1);
      // Only unwrap if no unescaped $ inside
      if (!/(?<!\\)\$/.test(inner)) {
        s = inner.trim();
        changed = true;
        continue;
      }
    }
    if (s.length >= 4 && s.startsWith('\\(') && s.endsWith('\\)')) {
      s = s.slice(2, -2).trim();
      changed = true;
      continue;
    }
    // Unwrap \textbf{...}, \emph{...}, etc. anywhere in cell
    let out = '';
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\\') {
        const m = /^\\([A-Za-z]+)\s*\{/.exec(s.slice(i));
        if (m && UNWRAP_CMDS.has(m[1])) {
          const braceIdx = i + m[0].length - 1;
          const endIdx = skipGroup(s, braceIdx, '{', '}');
          if (endIdx > 0) {
            out += s.slice(braceIdx + 1, endIdx - 1);
            i = endIdx - 1;
            changed = true;
            continue;
          }
        }
      }
      out += s[i];
    }
    s = out.trim();
  }
  return s;
}

export function cleanLatexCell(raw) {
  let s = unwrapInlineCommands(String(raw || ''));
  // Unescape standard LaTeX escapes
  s = s
    .replace(/\\textbackslash\s*(?:\{\})?/g, '\\')
    .replace(/\\textasciitilde\s*(?:\{\})?/g, '~')
    .replace(/\\textasciicircum\s*(?:\{\})?/g, '^')
    .replace(/\\([&%$#_{}])/g, '$1')
    .replace(/~/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

export function parseLatexTabular(body) {
  const rawRows = splitRows(body);
  const rows = [];
  for (const rr of rawRows) {
    const cleanedRow = stripRules(rr);
    if (!cleanedRow) continue;
    rows.push(splitCells(cleanedRow).map(cleanLatexCell));
  }
  return rows;
}

export function formatCsv(rows) {
  return rows
    .map((r) =>
      r
        .map((cell) => {
          const s = String(cell == null ? '' : cell);
          if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
          return s;
        })
        .join(',')
    )
    .join('\n');
}

export function formatMarkdownTable(rows) {
  if (!rows.length) return '';
  const cols = Math.max(...rows.map((r) => r.length));
  const norm = rows.map((r) => {
    const out = r.map((c) => String(c == null ? '' : c).replace(/\|/g, '\\|').replace(/\r?\n+/g, ' '));
    while (out.length < cols) out.push('');
    return out;
  });
  const fmtRow = (r) => '| ' + r.join(' | ') + ' |';
  const sep = '| ' + Array(cols).fill('---').join(' | ') + ' |';
  const lines = [fmtRow(norm[0]), sep];
  for (let i = 1; i < norm.length; i++) lines.push(fmtRow(norm[i]));
  return lines.join('\n');
}

function copyEnclosingTable(app, at, format) {
  const cur = activeCursor(app, at);
  if (!cur) {
    app.toast('Place the caret inside a tabular, tabular*, or tabularx table.');
    return false;
  }
  const src = app.src(cur.f) || '';
  const env = findEnclosingTabular(src, cur.a);
  if (!env) {
    app.toast('Place the caret inside a tabular, tabular*, or tabularx table.');
    return false;
  }
  const rows = parseLatexTabular(env.body);
  if (!rows.length) {
    app.toast('Enclosing table has no data rows to copy.');
    return false;
  }
  const text = format === 'csv' ? formatCsv(rows) : formatMarkdownTable(rows);
  const cols = Math.max(...rows.map((r) => r.length));
  const label = format === 'csv' ? 'CSV' : 'Markdown';
  writeClipboard(text, () => {
    app.toast('Copied table (' + rows.length + '×' + cols + ') as ' + label + '.');
  });
  return true;
}

export const copyTableAsCsv = (app, at) => copyEnclosingTable(app, at, 'csv');
export const copyTableAsMarkdown = (app, at) => copyEnclosingTable(app, at, 'markdown');
