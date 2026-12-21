// Power-user UI/UX wave 30: Bibliography & Citation Power Tools (Tell Me only).
//   - Find Duplicate BibTeX Entries (compact modal with Jump, jumpHistory recorded)
//   - Insert Literature Summary Table from Cited Keys (booktabs, one Undo step)
//   - Jump to Next Undefined Citation (jumpHistory recorded)
// Comments and verbatim (maskIgnoredExtended) are never read as citations.

import { mk } from './dom.js';
import { maskIgnoredExtended } from './mathclean.js';
import { parseBibJS } from '../bib.js';

// ---- BibTeX entries (every entry kept, duplicates included) --------------------------------------

export function bibEntriesWithFields(text, file) {
  const out = [];
  if (typeof text !== 'string') return out;
  const re = /@([A-Za-z]+)\s*([{(])/g;
  for (let m; (m = re.exec(text));) {
    const type = m[1].toLowerCase();
    if (type === 'comment' || type === 'preamble' || type === 'string') continue;
    const open = m[2], close = open === '{' ? '}' : ')';
    const km = /^\s*([^,\s]+?)\s*,/.exec(text.slice(m.index + m[0].length, m.index + m[0].length + 300));
    if (!km) continue;
    // find the entry's end: balanced close of the opening bracket (quotes respected)
    let depth = 1, inQ = false, i = m.index + m[0].length;
    for (; i < text.length && depth > 0; i++) {
      const ch = text[i];
      if (ch === '\\') { i++; continue; }
      if (open === '{' && ch === '"') { inQ = !inQ; continue; }
      if (inQ) continue;
      if (ch === open) depth++;
      else if (ch === close) depth--;
    }
    const chunk = text.slice(m.index, i);
    const parsed = parseBibJS(chunk + (depth > 0 ? close : ''), file);
    let fields = {};
    for (const v of parsed.values()) { fields = v.fields || {}; break; }
    out.push({ key: km[1], type, fields, file, s: m.index, line: text.slice(0, m.index).split('\n').length });
    re.lastIndex = Math.max(i, m.index + m[0].length);
  }
  return out;
}

export function projectBibFiles(app) {
  return [...app.files.keys()].filter((f) => /\.bib$/i.test(f) && typeof app.src(f) === 'string').sort();
}

function normDoi(d) {
  let s = String(d || '').trim().toLowerCase();
  s = s.replace(/^\{+|\}+$/g, '').trim();
  s = s.replace(/^(?:https?:\/\/)?(?:dx\.)?doi\.org\//, '').replace(/^doi:\s*/, '');
  return s.replace(/[\s{}]/g, '');
}

function normTitle(t) {
  return String(t || '')
    .replace(/\\[A-Za-z]+\*?/g, ' ')
    .replace(/[{}\\$]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function normYear(y) {
  const m = /\d{4}/.exec(String(y || ''));
  return m ? m[0] : String(y || '').trim();
}

// Groups of duplicate entries: [{ reason, label, entries: [...] }]
export function findDuplicateBibGroups(app, onlyFile) {
  const files = onlyFile ? [onlyFile] : projectBibFiles(app);
  const entries = [];
  for (const f of files) entries.push(...bibEntriesWithFields(app.src(f) || '', f));
  const groups = [];
  const collect = (keyFn, reason, labelFn) => {
    const map = new Map();
    for (const e of entries) {
      const k = keyFn(e);
      if (!k) continue;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(e);
    }
    for (const [k, list] of map) {
      if (list.length < 2) continue;
      list.sort((a, b) => (a.file === b.file ? a.s - b.s : a.file.localeCompare(b.file)));
      groups.push({ reason, key: k, label: labelFn(k, list), entries: list, first: list[0] });
    }
  };
  collect((e) => e.key.toLowerCase(), 'key', (k) => 'Duplicate key');
  collect((e) => normDoi(e.fields.doi), 'doi', (k) => 'Duplicate DOI');
  collect((e) => {
    const t = normTitle(e.fields.title), y = normYear(e.fields.year || e.fields.date);
    return t && y ? t + '\u0000' + y : '';
  }, 'title', (k) => 'Duplicate title+year');
  const order = { key: 0, doi: 1, title: 2 };
  groups.sort((a, b) => (a.first.file === b.first.file ? a.first.s - b.first.s : a.first.file.localeCompare(b.first.file)) || order[a.reason] - order[b.reason]);
  return { groups, total: entries.length, files };
}

// ---- Modal -------------------------------------------------------------------------------------

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a } : { f: c.f, p: c.a, selA: c.a, selB: c.b };
}

function jumpToSpot(app, spot, kept) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  app.closePop();
  const f = spot.file || spot.f;
  if (/\.(bib|sty|cls)$/i.test(f) && app.reveal) {
    app.reveal(f, spot.s, true);
  } else {
    app.restoreCaret({ f, p: spot.s, bias: 1 }, true);
    if (app.goTo) app.goTo(f, spot.s);
    if (app.root && app.root.focus) app.root.focus({ preventScroll: true });
  }
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openDuplicateBibModal(app, onlyFile) {
  const { groups, total, files } = findDuplicateBibGroups(app, onlyFile);
  if (!files.length) { app.toast('No .bib file in the project.'); return false; }
  if (!groups.length) { app.toast('No duplicate BibTeX entries found.'); return false; }
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-bibdup', 'Find Duplicate BibTeX Entries');
  if (!p) return false;
  const W = Math.min(640, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk('div', 'chk-summary');
  summary.id = 'pux30-bibdup-summary';
  summary.setAttribute('aria-live', 'polite');
  const nEntries = new Set(groups.flatMap((g) => g.entries.map((e) => e.file + ':' + e.s))).size;
  summary.textContent = groups.length + ' duplicate group' + (groups.length === 1 ? '' : 's') + ' · ' + nEntries + ' of ' + total + ' entries in ' + files.length + ' .bib file' + (files.length === 1 ? '' : 's');
  p.append(summary);

  const body = mk('div', 'bc-body');
  body.id = 'pux30-bibdup-list';
  const jumps = [];
  for (const g of groups) {
    const sec = mk('div', 'bc-group pux30-dup-group');
    sec.dataset.reason = g.reason;
    const gh = mk('div', 'bc-gh', g.label + ' (' + g.entries.length + ' entries)');
    sec.append(gh);
    for (const e of g.entries) {
      const row = mk('div', 'bc-row pux30-dup-row');
      row.append(mk('span', 'bc-key mono', e.key));
      const t = String(e.fields.title || '').replace(/[{}]/g, '');
      row.append(mk('span', 'bc-meta', e.file + ':' + e.line + (t ? ' · ' + t : '')));
      const btn = mk('button', 'bc-btn chk-jump pux30-dup-jump', 'Jump');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Jump to ' + e.key + ' in ' + e.file + ' line ' + e.line);
      btn.addEventListener('click', (ev) => { ev.stopPropagation(); jumpToSpot(app, e, kept); });
      row.append(btn);
      sec.append(row);
      jumps.push(btn);
    }
    body.append(sec);
  }
  p.append(body);
  p.append(mk('div', 'chk-foot', 'Tab moves between Jump buttons · Enter jumps · Esc closes'));
  app.positionPop();
  requestAnimationFrame(() => { if (jumps.length) jumps[0].focus({ preventScroll: true }); });
  return true;
}

// ---- Citations ---------------------------------------------------------------------------------

const CITE_RE = /\\(cite|citep|citet|citealt|citealp|citeauthor|citeyear|citeyearpar|autocite|autocites|textcite|textcites|parencite|parencites|footcite|footcites|fullcite|nocite|supercite|smartcite|cites|Cite|Citep|Citet|Autocite|Textcite|Parencite|Citeauthor|Citealp|Citealt|footcitetext|Footcite|Smartcite)\*?\s*((?:\[[^\]\n]*\]\s*)*)((?:\{[^{}]*\}\s*)+)/g;

const isEsc = (s, i) => { let n = 0; for (let k = i - 1; k >= 0 && s[k] === '\\'; k--) n++; return (n & 1) === 1; };

// Every citation in src outside comments/verbatim: [{ s, e, cmd, keys: [{ key, s }] }]
export function scanCitations(src) {
  const m = maskIgnoredExtended(src);
  const out = [];
  CITE_RE.lastIndex = 0;
  for (let x; (x = CITE_RE.exec(m));) {
    if (isEsc(m, x.index)) continue;
    if (/^no/i.test(x[1])) continue; // \nocite lists keys for the bibliography, it is no citation in the text
    const keys = [];
    const groupsStart = x.index + x[0].length - x[3].length;
    for (const g of x[3].matchAll(/\{([^{}]*)\}/g)) {
      const base = groupsStart + g.index + 1;
      let off = 0;
      for (const part of g[1].split(',')) {
        const key = part.trim();
        if (key && key !== '*') keys.push({ key, s: base + off + part.indexOf(key) });
        off += part.length + 1;
      }
    }
    if (keys.length) out.push({ s: x.index, e: x.index + x[0].length, cmd: x[1], keys });
  }
  return out;
}

function bodyRange(src) {
  const m = maskIgnoredExtended(src);
  const b = /\\begin\{document\}/.exec(m);
  const e = m.lastIndexOf('\\end{document}');
  return [b ? b.index + b[0].length : 0, e >= 0 ? e : src.length];
}

export function citedKeysInBody(src) {
  const [bs, be] = bodyRange(src);
  const seen = new Set(), keys = [];
  for (const c of scanCitations(src)) {
    if (c.s < bs || c.s >= be) continue;
    for (const k of c.keys) if (!seen.has(k.key)) { seen.add(k.key); keys.push(k.key); }
  }
  return keys;
}

export function projectBibIndex(app) {
  const map = new Map(); // exact key -> entry
  const lower = new Map();
  for (const f of projectBibFiles(app)) {
    for (const e of bibEntriesWithFields(app.src(f) || '', f)) {
      if (!map.has(e.key)) map.set(e.key, e);
      if (!lower.has(e.key.toLowerCase())) lower.set(e.key.toLowerCase(), e);
    }
  }
  return { map, lower };
}

function bibItemsOf(app) {
  const set = new Set();
  for (const [f] of app.files) {
    if (!/\.(tex|sty|cls|ltx)$/i.test(f)) continue;
    const m = maskIgnoredExtended(app.src(f) || '');
    for (const x of m.matchAll(/\\bibitem\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g)) set.add(x[1].trim());
  }
  return set;
}

function plainField(s) {
  return String(s || '')
    .replace(/\\(?:emph|textbf|textit|textrm|textsc|url|mbox)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\&/g, '&')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeCell(s) {
  return String(s).replace(/\\/g, '\\textbackslash{}').replace(/([&%$#_])/g, '\\$1').replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}');
}

const lineStart = (src, p) => src.lastIndexOf('\n', Math.max(0, p - 1)) + 1;
function lineEnd(src, p) { const i = src.indexOf('\n', p); return i < 0 ? src.length : i; }

export function literatureTableEdit(app, f, src, caret) {
  const keys = citedKeysInBody(src);
  if (!keys.length) return { error: 'nocites' };
  const { map, lower } = projectBibIndex(app);
  const ls = lineStart(src, caret), le = lineEnd(src, caret);
  const line = src.slice(ls, le);
  const indent = (/^[ \t]*/.exec(line) || [''])[0];
  const before = src.slice(ls, caret), after = src.slice(caret, le);
  const rows = keys.map((k) => {
    const e = map.get(k) || lower.get(k.toLowerCase());
    const fl = e ? e.fields : {};
    const year = plainField(fl.year || fl.date);
    const venue = plainField(fl.journal || fl.booktitle || fl.publisher || fl.school || fl.institution || fl.howpublished);
    return indent + '  \\citet{' + k + '} & ' + escapeCell(year) + ' & ' + escapeCell(venue) + ' &  \\\\';
  });
  const block = [
    indent + '\\begin{table}[htbp]',
    indent + '  \\centering',
    indent + '  \\caption{Literature summary}',
    indent + '  \\begin{tabular}{llll}',
    indent + '    \\toprule',
    indent + '    Paper & Year & Venue & Notes \\\\',
    indent + '    \\midrule',
    ...rows.map((r) => '  ' + r),
    indent + '    \\bottomrule',
    indent + '  \\end{tabular}',
    indent + '\\end{table}',
  ].join('\n');
  let text;
  if (!before.trim() && !after.trim()) text = block; // blank line: replace it
  // (mid-line carets keep the line whole and put the table on the next line)
  else if (!before.trim()) text = block + '\n' + line;
  else if (!after.trim()) text = line + '\n' + block;
  else text = line + '\n' + block;
  const s = ls;
  const e = le;
  return { edit: { s, e, t: text }, count: keys.length, caret: text.indexOf(' &  \\\\') >= 0 ? s + text.indexOf(' &  \\\\') : s + text.length };
}

// ---- Undefined citations -----------------------------------------------------------------------

export function findUndefinedCitations(app, f) {
  const { map, lower } = projectBibIndex(app);
  const items = bibItemsOf(app);
  const itemsLower = new Set([...items].map((k) => k.toLowerCase()));
  const defined = (k) => map.has(k) || lower.has(k.toLowerCase()) || items.has(k) || itemsLower.has(k.toLowerCase());
  const src = app.src(f) || '';
  const out = [];
  for (const c of scanCitations(src)) {
    for (const k of c.keys) if (!defined(k.key)) out.push({ f, s: k.s, cmdS: c.s, key: k.key, cmd: c.cmd });
  }
  return { items: out, hasBib: projectBibFiles(app).length > 0 || items.size > 0 };
}
