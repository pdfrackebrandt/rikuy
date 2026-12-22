// Power-user UI/UX wave 59: Glossary, Acronyms & Index Hygiene (Tell Me only).
//   - Insert Glossary Entry Definition (\newglossaryentry or \newacronym for 2-8 letter ALL-CAPS)
//   - Wrap Selection in \gls Reference (or word at caret)
//   - Audit Glossary & Index Hygiene (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function bodyStart(src, masked) {
  const end = preambleEnd(src);
  if (end < 0) return 0;
  const m = /\\begin\{document\}/.exec(masked.slice(end));
  return m ? end + m.index + m[0].length : end;
}

function slugify(term) {
  return String(term || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function wordAt(src, pos) {
  const isWord = (ch) => /[A-Za-z0-9-]/.test(ch);
  let s = pos;
  let e = pos;
  if (s > 0 && s <= src.length && !isWord(src[s] || '') && isWord(src[s - 1])) {
    s--;
    e = s + 1;
  }
  if (s >= src.length || !isWord(src[s])) return null;
  while (s > 0 && isWord(src[s - 1])) s--;
  while (e < src.length && isWord(src[e])) e++;
  return { s, e, text: src.slice(s, e) };
}

function collectGlossaryDefs(masked, src) {
  const defs = new Map();
  const entryRe = /\\newglossaryentry\s*\{([^{}]+)\}/g;
  for (let m; (m = entryRe.exec(masked));) {
    const key = m[1].trim();
    if (!defs.has(key)) defs.set(key, { key, kind: 'entry', pos: m.index, line: lineOf(src, m.index) });
  }
  const acrRe = /\\newacronym\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g;
  for (let m; (m = acrRe.exec(masked));) {
    const key = m[1].trim();
    if (!defs.has(key)) defs.set(key, { key, kind: 'acronym', pos: m.index, line: lineOf(src, m.index) });
  }
  return defs;
}

// ---- 1. Insert Glossary Entry Definition ---------------------------------------------------------

export function insertGlossaryEntryDefinitionEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);

  let term = '';
  if (b > a) {
    term = src.slice(a, b).trim();
  } else {
    const w = wordAt(src, a);
    if (w) term = w.text;
  }
  if (!term) term = 'Term';

  const key = slugify(term) || 'term';
  const defs = collectGlossaryDefs(masked, src);
  if (defs.has(key)) {
    return { ok: true, skipped: true, key, isAcronym: false, edits: [] };
  }

  const isAcronym = /^[A-Z]{2,8}$/.test(term);
  const placeholder = isAcronym ? 'Full Name' : ('Description of ' + term + '.');
  const lineText = isAcronym
    ? '\\newacronym{' + key + '}{' + term + '}{' + placeholder + '}'
    : '\\newglossaryentry{' + key + '}{name={' + term + '}, description={' + placeholder + '}}';

  const beginDocMatch = /\\begin\{document\}/.exec(masked);
  let insertAt = a;
  let insertText = '';
  if (beginDocMatch) {
    insertAt = beginDocMatch.index;
    const before = src.slice(0, insertAt);
    const needLead = insertAt > 0 && !before.endsWith('\n');
    insertText = (needLead ? eol : '') + lineText + eol;
  } else {
    const before = src.slice(0, insertAt);
    const after = src.slice(insertAt);
    const needLead = insertAt > 0 && !before.endsWith('\n');
    const needTrail = after.length > 0 && !after.startsWith('\n');
    insertText = (needLead ? eol : '') + lineText + (needTrail ? eol : '');
  }

  const phIdx = insertText.indexOf(placeholder);
  const selStart = insertAt + (phIdx >= 0 ? phIdx : 0);
  return {
    ok: true,
    skipped: false,
    key,
    isAcronym,
    inPreamble: !!beginDocMatch,
    edits: [{ s: insertAt, e: insertAt, t: insertText }],
    sel: beginDocMatch ? null : { a: selStart, b: selStart + placeholder.length },
  };
}

// ---- 2. Wrap Selection in \gls Reference --------------------------------------------------------

export function wrapSelectionInGlsReferenceEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  let start = a;
  let end = b;
  if (b > a) {
    while (start < end && /\s/.test(src[start])) start++;
    while (end > start && /\s/.test(src[end - 1])) end--;
    if (start >= end) return { ok: false, reason: 'no-selection-or-word', edits: [] };
  } else {
    const w = wordAt(src, a);
    if (!w) return { ok: false, reason: 'no-selection-or-word', edits: [] };
    start = w.s;
    end = w.e;
  }
  const term = src.slice(start, end);
  const slug = slugify(term);
  if (!slug) return { ok: false, reason: 'invalid-term', edits: [] };

  const replacement = '\\gls{' + slug + '}';
  return {
    ok: true,
    slug,
    term,
    edits: [{ s: start, e: end, t: replacement }],
    caret: start + replacement.length,
  };
}

// ---- 3. Audit Glossary & Index Hygiene (read-only) -----------------------------------------------

export function auditGlossaryAndIndexHygiene(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStart(src, masked);
  const preMasked = masked.slice(0, bStart);
  const bodyMasked = masked.slice(bStart);

  // Check preamble packages
  let hasGlossaries = false;
  let hasIndexPkg = false;
  const pkgRe = /\\usepackage\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g;
  for (let m; (m = pkgRe.exec(preMasked));) {
    const pkgs = m[1].split(',').map((s) => s.trim());
    if (pkgs.includes('glossaries') || pkgs.includes('glossaries-extra')) hasGlossaries = true;
    if (pkgs.includes('makeidx') || pkgs.includes('imakeidx')) hasIndexPkg = true;
  }

  const defs = collectGlossaryDefs(masked, src);
  const glsRefs = [];
  const glsRe = /\\(gls|Gls|glspl|Glspl|acrshort|acrlong|acrfull)\*?(?:\[[^\]]*\])?\{([^{}]+)\}/g;
  for (let m; (m = glsRe.exec(bodyMasked));) {
    const pos = bStart + m.index;
    glsRefs.push({ cmd: m[1], key: m[2].trim(), pos, line: lineOf(src, pos) });
  }

  const indexRefs = [];
  const idxRe = /\\index(?:\[[^\]]*\])?\{([^{}]+)\}/g;
  for (let m; (m = idxRe.exec(bodyMasked));) {
    const pos = bStart + m.index;
    indexRefs.push({ term: m[1].trim(), pos, line: lineOf(src, pos) });
  }

  const rows = [];
  let undefinedCount = 0;
  let unusedCount = 0;
  let missingPkgCount = 0;

  if (glsRefs.length > 0 && !hasGlossaries) {
    missingPkgCount++;
    rows.push({
      title: 'WARN · Glossary commands used without \\usepackage{glossaries}',
      detail: 'line ' + glsRefs[0].line + ' · add \\usepackage{glossaries} or \\usepackage{glossaries-extra} to the preamble',
      pos: glsRefs[0].pos,
      line: glsRefs[0].line,
    });
  }

  if (indexRefs.length > 0 && !hasIndexPkg) {
    missingPkgCount++;
    rows.push({
      title: 'WARN · \\index{...} used without \\usepackage{makeidx} or imakeidx',
      detail: 'line ' + indexRefs[0].line + ' · add \\usepackage{makeidx} or \\usepackage{imakeidx} to the preamble',
      pos: indexRefs[0].pos,
      line: indexRefs[0].line,
    });
  }

  const referencedKeys = new Set();
  for (const r of glsRefs) {
    referencedKeys.add(r.key);
    if (!defs.has(r.key)) {
      undefinedCount++;
      rows.push({
        title: 'WARN · Undefined glossary key: \\' + r.cmd + '{' + r.key + '}',
        detail: 'line ' + r.line + ' · no matching \\newglossaryentry{' + r.key + '} or \\newacronym{' + r.key + '} found',
        pos: r.pos,
        line: r.line,
      });
    }
  }

  for (const [key, info] of defs) {
    if (!referencedKeys.has(key)) {
      unusedCount++;
      rows.push({
        title: 'WARN · Unused glossary definition: ' + key,
        detail: 'line ' + info.line + ' · defined via ' + (info.kind === 'acronym' ? '\\newacronym' : '\\newglossaryentry') + ' but never referenced in body',
        pos: info.pos,
        line: info.line,
      });
    }
  }

  rows.sort((a, b) => a.pos - b.pos);
  const issues = rows.length;
  if (!issues) {
    rows.push({
      title: 'PASS · Glossary & index hygiene looks clean',
      detail: defs.size + ' defined entr' + (defs.size === 1 ? 'y' : 'ies')
        + ', ' + glsRefs.length + ' glossary ref' + (glsRefs.length === 1 ? '' : 's')
        + ', ' + indexRefs.length + ' index entr' + (indexRefs.length === 1 ? '' : 'y') + ', 0 issues.',
      pos: bStart,
      line: lineOf(src, bStart),
    });
  }

  return {
    defCount: defs.size,
    glsRefCount: glsRefs.length,
    indexRefCount: indexRefs.length,
    undefinedCount,
    unusedCount,
    missingPkgCount,
    issues,
    rows,
  };
}

export function openGlossaryIndexAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditGlossaryAndIndexHygiene(src);
  const summary = 'Glossary & index audit: '
    + r.undefinedCount + ' undefined key' + (r.undefinedCount === 1 ? '' : 's')
    + ' · ' + r.unusedCount + ' unused def' + (r.unusedCount === 1 ? '' : 's')
    + ' · ' + r.missingPkgCount + ' missing pkg' + (r.missingPkgCount === 1 ? '' : 's');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-gloss59-audit', 'Audit Glossary & Index Hygiene', summary, rows, 'Glossary & index audit complete.');
}
