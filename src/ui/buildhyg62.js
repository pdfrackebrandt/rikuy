// Power-user UI/UX wave 62: Paths & Bibliography Setup Hygiene (Tell Me only).
//   - Insert \graphicspath Preamble Directive (\graphicspath{{figures/}{tables/}})
//   - Insert BibLaTeX or natbib Print Block
//   - Audit Bibliography Setup & Paths (read-only)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { bodyStartOf } from './statnot62.js';

function loadedPackages(masked) {
  const out = [];
  const re = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g;
  for (let m; (m = re.exec(masked));) {
    for (const p of m[1].split(',')) out.push({ name: p.trim(), pos: m.index });
  }
  return out;
}

// ---- 1. Insert \graphicspath Preamble Directive --------------------------------------------------

export function insertGraphicspathEdits(src, pos) {
  src = String(src || '');
  const eol = eolOf(src);
  const masked = maskIgnoredExtended(src);
  const existing = /\\graphicspath\s*\{/.exec(masked);
  if (existing) {
    return { ok: true, skipped: true, existingLine: lineOf(src, existing.index), edits: [] };
  }
  const line = '\\graphicspath{{figures/}{tables/}}';
  const bd = /\\begin\{document\}/.exec(masked);
  if (bd) {
    const at = bd.index;
    const needLead = at > 0 && !src.slice(0, at).endsWith('\n');
    const text = (needLead ? eol : '') + line + eol;
    return { ok: true, skipped: false, inPreamble: true, edits: [{ s: at, e: at, t: text }], caret: null };
  }
  const at = Math.max(0, Math.min(pos, src.length));
  const before = src.slice(0, at);
  const after = src.slice(at);
  const text = (at > 0 && !before.endsWith('\n') ? eol : '') + line + (after.length && !after.startsWith('\n') ? eol : '');
  return { ok: true, skipped: false, inPreamble: false, edits: [{ s: at, e: at, t: text }], caret: at + text.indexOf(line) + line.length };
}

// ---- 2. Insert BibLaTeX or natbib Print Block ----------------------------------------------------

export function insertBibliographyPrintEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const biblatex = loadedPackages(masked).some((p) => p.name === 'biblatex');
  const lines = biblatex ? ['\\printbibliography'] : ['\\bibliographystyle{aer}', '\\bibliography{references}'];
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  const text = (needLead ? eol : '') + lines.join(eol) + (needTrail ? eol : '');
  const ph = biblatex ? null : 'references';
  const k = ph ? text.lastIndexOf(ph) : text.indexOf('\\printbibliography') + '\\printbibliography'.length;
  return {
    ok: true,
    biblatex,
    edits: [{ s: a, e: b, t: text }],
    sel: ph ? { a: a + k, b: a + k + ph.length } : null,
    caret: a + k,
  };
}

// ---- 3. Audit Bibliography Setup & Paths (read-only) ---------------------------------------------

export function auditBibliographySetupAndPaths(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const pkgs = loadedPackages(masked.slice(0, bStart));
  const rows = [];
  let conflicts = 0, missingPrint = 0, bibExt = 0, dupPaths = 0;

  const natbib = pkgs.find((p) => p.name === 'natbib');
  const biblatex = pkgs.find((p) => p.name === 'biblatex');
  if (natbib && biblatex) {
    conflicts++;
    const later = Math.max(natbib.pos, biblatex.pos);
    rows.push({
      title: 'WARN · Conflicting packages: natbib and biblatex both loaded',
      detail: 'line ' + lineOf(src, later) + ' · pick one: natbib (\\bibliography) or biblatex (\\printbibliography)',
      pos: later,
      line: lineOf(src, later),
    });
  }

  const cites = [];
  const citeRe = /\\(cite|citep|citet|citealp|citealt|citeauthor|citeyear|Citep|Citet|autocite|parencite|textcite|footcite)\*?(?:\[[^\]]*\]){0,2}\{([^{}]*)\}/g;
  for (let m; (m = citeRe.exec(masked));) {
    if (m.index < bStart) continue;
    cites.push({ cmd: m[1], pos: m.index });
  }
  const prints = [];
  const printRe = /\\(bibliography|printbibliography|printbibheading)\b/g;
  for (let m; (m = printRe.exec(masked));) prints.push({ cmd: m[1], pos: m.index });
  if (cites.length && !prints.length) {
    missingPrint++;
    rows.push({
      title: 'WARN · ' + cites.length + ' citation' + (cites.length === 1 ? '' : 's') + ' but no \\bibliography{...} or \\printbibliography',
      detail: 'line ' + lineOf(src, cites[0].pos) + ' · first citation \\' + cites[0].cmd + '{...}; add a bibliography print block',
      pos: cites[0].pos,
      line: lineOf(src, cites[0].pos),
    });
  }

  const bibRe = /\\bibliography\s*\{([^{}]*)\}/g;
  for (let m; (m = bibRe.exec(masked));) {
    const names = m[1].split(',').map((s) => s.trim());
    if (names.some((n) => /\.bib$/i.test(n))) {
      bibExt++;
      rows.push({
        title: 'WARN · .bib extension inside \\bibliography{' + m[1].trim() + '}',
        detail: 'line ' + lineOf(src, m.index) + ' · drop the .bib extension: \\bibliography{' + names.map((n) => n.replace(/\.bib$/i, '')).join(',') + '}',
        pos: m.index,
        line: lineOf(src, m.index),
      });
    }
  }

  const gp = [];
  const gpRe = /\\graphicspath\s*\{/g;
  for (let m; (m = gpRe.exec(masked));) gp.push(m.index);
  if (gp.length > 1) {
    for (const p of gp.slice(1)) {
      dupPaths++;
      rows.push({
        title: 'WARN · Duplicate \\graphicspath directive (' + gp.length + ' found)',
        detail: 'line ' + lineOf(src, p) + ' · later \\graphicspath replaces the earlier one; merge them into a single directive',
        pos: p,
        line: lineOf(src, p),
      });
    }
  }

  rows.sort((a, b) => a.pos - b.pos);
  const issues = rows.length;
  if (!issues) {
    rows.push({
      title: 'PASS · Bibliography setup & paths look clean',
      detail: cites.length + ' citation' + (cites.length === 1 ? '' : 's') + ', ' + prints.length + ' bibliography print command'
        + (prints.length === 1 ? '' : 's') + ', ' + gp.length + ' \\graphicspath, no conflicts.',
      pos: bStart,
      line: lineOf(src, bStart),
    });
  }
  return { citations: cites.length, prints: prints.length, graphicspaths: gp.length, conflicts, missingPrint, bibExt, dupPaths, issues, rows };
}

export function openBibliographySetupAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditBibliographySetupAndPaths(src);
  const summary = 'Bibliography setup audit: ' + r.conflicts + ' package conflict' + (r.conflicts === 1 ? '' : 's')
    + ' · ' + r.missingPrint + ' missing print block · ' + r.bibExt + ' .bib extension'
    + ' · ' + r.dupPaths + ' duplicate \\graphicspath';
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-buildhyg62-audit', 'Audit Bibliography Setup & Paths', summary, rows, 'Bibliography setup audit complete.');
}
