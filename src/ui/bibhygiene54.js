// Power-user UI/UX wave 54: BibTeX & Bibliography Hygiene (Tell Me only).
//   - Insert BibTeX @article Entry Scaffold (auto-uniquified citekey)
//   - Insert BibTeX Working Paper (@unpublished) Entry (auto-uniquified citekey)
//   - Audit Citations vs. .bib Entries (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { bodyStart } from './beamer54.js';

function padBlock(src, a, b, block, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  return (needLead ? eol : '') + block + (needTrail ? eol : '');
}

// ---- citekeys ------------------------------------------------------------------------------------

export function bibKeysIn(text) {
  const out = [];
  if (typeof text !== 'string') return out;
  const re = /@([A-Za-z]+)\s*([{(])\s*([^,\s}]+)\s*,/g;
  let m;
  while ((m = re.exec(text))) {
    const type = m[1].toLowerCase();
    if (type === 'comment' || type === 'preamble' || type === 'string') continue;
    out.push({ key: m[3], type, pos: m.index });
  }
  return out;
}

function uniqueKey(base, texts) {
  const taken = new Set();
  for (const t of texts) for (const e of bibKeysIn(t)) taken.add(e.key);
  if (!taken.has(base)) return base;
  for (let i = 0; i < 26; i++) { const k = base + String.fromCharCode(97 + i); if (!taken.has(k)) return k; }
  let n = 2;
  while (taken.has(base + n)) n++;
  return base + n;
}

function insertEntry(src, selA, selB, texts, base, lines) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const all = Array.isArray(texts) && texts.length ? texts : [src];
  const key = uniqueKey(base, all);
  const block = lines(key).join(eol);
  const text = padBlock(src, a, b, block, eol) + (b >= src.length && !block.endsWith(eol) ? eol : '');
  const kStart = a + text.indexOf('{' + key + ',') + 1;
  return { edits: [{ s: a, e: b, t: text }], key, uniquified: key !== base, sel: { a: kStart, b: kStart + key.length } };
}

// ---- 1. @article ---------------------------------------------------------------------------------

export function insertBibArticleEdits(src, selA, selB, texts) {
  return insertEntry(src, selA, selB, texts, 'author2026short', (key) => [
    '@article{' + key + ',',
    '  author  = {Author, A.},',
    '  title   = {Title},',
    '  journal = {Journal},',
    '  year    = {2026},',
    '  volume  = {1},',
    '  number  = {1},',
    '  pages   = {1--10},',
    '  doi     = {10.0000/example},',
    '}',
  ]);
}

// ---- 2. @unpublished working paper ----------------------------------------------------------------

export function insertBibWorkingPaperEdits(src, selA, selB, texts) {
  return insertEntry(src, selA, selB, texts, 'author2026working', (key) => [
    '@unpublished{' + key + ',',
    '  author = {Author, A.},',
    '  title  = {Title},',
    '  note   = {Working paper},',
    '  year   = {2026},',
    '  url    = {https://example.org/paper},',
    '}',
  ]);
}

// ---- 3. Audit Citations vs. .bib Entries (read-only) ---------------------------------------------

function readGroup(s, i) {
  if (s[i] !== '{') return null;
  let depth = 0;
  for (let p = i; p < s.length; p++) {
    const c = s[p];
    if (c === '\\') { p++; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return { inner: s.slice(i + 1, p), end: p + 1 }; }
  }
  return null;
}

export function citationsIn(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bs = bodyStart(src, masked);
  const endDoc = masked.indexOf('\\end{document}', bs);
  const be = endDoc >= 0 ? endDoc : src.length;
  const out = [];
  const re = /\\((?:[A-Za-z]*[Cc]ite[A-Za-z]*|nocite))\*?/g;
  re.lastIndex = bs;
  let m;
  while ((m = re.exec(masked)) && m.index < be) {
    let p = m.index + m[0].length;
    // optional arguments
    for (let k = 0; k < 2; k++) {
      while (p < be && /\s/.test(masked[p])) p++;
      if (masked[p] === '[') { const e = masked.indexOf(']', p); if (e < 0) break; p = e + 1; }
    }
    while (p < be && /\s/.test(masked[p])) p++;
    const g = readGroup(masked, p);
    if (!g) continue;
    for (const raw of g.inner.split(',')) {
      const key = raw.trim();
      if (!key || key === '*') continue;
      out.push({ key, pos: m.index, line: lineOf(src, m.index), cmd: m[1] });
    }
    re.lastIndex = g.end;
  }
  return out;
}

export function auditCitationsAgainstBib(app, f) {
  const src = app.src(f);
  const cites = citationsIn(typeof src === 'string' ? src : '');
  const bibFiles = [...app.files.keys()].filter((n) => /\.bib$/i.test(n) && typeof app.src(n) === 'string').sort();
  const defined = new Map(); // key -> { f, pos, line, count }
  for (const bf of bibFiles) {
    const t = app.src(bf);
    for (const e of bibKeysIn(t)) {
      if (!defined.has(e.key)) defined.set(e.key, { f: bf, pos: e.pos, line: lineOf(t, e.pos), count: 0 });
      defined.get(e.key).count++;
    }
  }
  const citedSet = new Set(cites.map((c) => c.key));
  const rows = [];
  const missingSeen = new Set();
  let missing = 0;
  for (const c of cites) {
    if (defined.has(c.key) || missingSeen.has(c.key)) continue;
    missingSeen.add(c.key);
    missing++;
    rows.push({ f, pos: c.pos, line: c.line, kind: 'missing', title: 'Cited key not in any .bib: ' + c.key, detail: 'line ' + c.line + ' · WARN · \\' + c.cmd + ' refers to a key with no @type{' + c.key + ',} entry' + (bibFiles.length ? '' : ' (no .bib files in the project)') });
  }
  let unused = 0;
  for (const [key, d] of defined) {
    if (citedSet.has(key)) continue;
    unused++;
    rows.push({ f: d.f, pos: d.pos, line: d.line, kind: 'unused', title: 'Unused .bib entry: ' + key, detail: d.f + ' line ' + d.line + ' · NOTE · never cited in ' + f });
  }
  return { rows, missing, unused, cites: citedSet.size, defined: defined.size, bibFiles };
}

export function openCitationsBibAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  if (!/\.(tex|ltx)$/i.test(f) && typeof app.src(app.main) === 'string') f = app.main;
  if (typeof app.src(f) !== 'string') return false;
  const r = auditCitationsAgainstBib(app, f);
  if (!r.rows.length) {
    if (app.toast) app.toast(!r.cites && !r.defined
      ? 'No \\cite keys in ' + f + ' and no .bib entries in the project.'
      : 'All ' + r.cites + ' cited key' + (r.cites === 1 ? '' : 's') + ' found in the .bib files, and every .bib entry is cited.');
    return true;
  }
  const summary = 'Citations vs. .bib: ' + r.cites + ' cited key' + (r.cites === 1 ? '' : 's') + ' · ' + r.defined + ' .bib entr' + (r.defined === 1 ? 'y' : 'ies')
    + ' in ' + r.bibFiles.length + ' .bib file' + (r.bibFiles.length === 1 ? '' : 's') + ' · ' + r.missing + ' missing · ' + r.unused + ' unused';
  return openAuditPop(app, f, 'pop-citebib54-audit', 'Audit Citations vs. .bib Entries', summary, r.rows, 'No citation or .bib issues found.');
}
