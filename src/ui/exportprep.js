// Power-user UI/UX wave 48: Glossaries & arXiv / Journal Export Prep (Tell Me only).
//   - Insert Glossary Entry Scaffold (\newglossaryentry + \gls, ensuring glossaries & \makeglossaries)
//   - Strip LaTeX Comments (Selection or Body), preserving \% and verbatim/lstlisting/minted/\verb
//   - Audit arXiv & Journal Submission Readiness (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { preambleEnd, stripComments, eolOf, usePackages, docClass, hasPackage } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

const VERB_ENVS = ['verbatim', 'verbatim*', 'lstlisting', 'minted'];

// ---- 1. Glossary Entry Scaffold ---------------------------------------------------------------

function slugifyGlossaryKey(term) {
  const plain = term
    .replace(/\\[A-Za-z@]+\*?/g, ' ')
    .replace(/[{}]/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return plain || 'term';
}

function existingGlossaryKeys(mainSrc) {
  const masked = stripComments(mainSrc);
  const keys = new Set();
  const re = /\\newglossaryentry\s*\{([^}]+)\}/g;
  let m;
  while ((m = re.exec(masked))) keys.add(m[1].trim());
  return keys;
}

export function insertGlossaryEntryScaffoldEdit(src, selA, selB, mainSrc) {
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const end = preambleEnd(mSrc);
  if (end < 0) return { error: 'no-preamble' };

  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);
  const selected = b > a ? src.slice(a, b).trim() : '';
  const term = selected || 'Term';

  const baseKey = slugifyGlossaryKey(term);
  const used = existingGlossaryKeys(mSrc);
  let key = baseKey;
  let n = 2;
  while (used.has(key)) { key = baseKey + '-' + n++; }

  const eol = eolOf(mSrc);
  const preMasked = stripComments(mSrc.slice(0, end));
  const hasMake = /\\makeglossaries(?![A-Za-z@])/.test(preMasked);

  const edits = [{ s: a, e: b, t: '\\gls{' + key + '}' }];

  const pkgEdits = usePackages(mSrc, ['glossaries']);
  const insertAt = mSrc.lastIndexOf('\n', end - 1) + 1;

  let preambleAdd = '';
  if (!hasMake) preambleAdd += '\\makeglossaries' + eol;
  preambleAdd += '\\newglossaryentry{' + key + '}{name={' + term + '}, description={...}}' + eol;

  // Merge if usePackages wants the exact same insertion point
  let merged = false;
  for (const pe of pkgEdits) {
    if (pe.s === insertAt && pe.e === insertAt) {
      edits.push({ s: insertAt, e: insertAt, t: pe.t + preambleAdd, main: true });
      merged = true;
    } else {
      edits.push({ ...pe, main: true });
    }
  }
  if (!merged) {
    edits.push({ s: insertAt, e: insertAt, t: preambleAdd, main: true });
  }

  return {
    edits,
    key,
    term,
    addedPkg: pkgEdits.length > 0,
    addedMake: !hasMake,
  };
}

// ---- 2. Strip LaTeX Comments (Selection or Body) ----------------------------------------------

function protectedSpans(src) {
  const spans = [];
  for (const env of VERB_ENVS) {
    const esc = env.replace('*', '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?\\\\end\\{' + esc + '\\}', 'g');
    let m;
    while ((m = re.exec(src))) spans.push([m.index, m.index + m[0].length]);
  }
  const verbRe = /\\verb\*?([^A-Za-z\s])/g;
  let vm;
  while ((vm = verbRe.exec(src))) {
    const d = vm[1];
    const end = src.indexOf(d, vm.index + vm[0].length);
    if (end >= 0) {
      spans.push([vm.index, end + 1]);
      verbRe.lastIndex = end + 1;
    }
  }
  spans.sort((x, y) => x[0] - y[0]);
  return spans;
}

function inSpans(spans, idx) {
  for (const [s, e] of spans) {
    if (idx < s) return false;
    if (idx >= s && idx < e) return true;
  }
  return false;
}

function isEscapedPercent(line, idx) {
  let bs = 0;
  for (let k = idx - 1; k >= 0 && line[k] === '\\'; k--) bs++;
  return (bs % 2) === 1;
}

export function stripLatexCommentsEdit(src, selA, selB) {
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);
  const inSel = b > a;

  let start = 0;
  let end = src.length;
  if (inSel) {
    start = a;
    end = b;
  } else {
    const preEnd = preambleEnd(src);
    if (preEnd >= 0) {
      const nl = src.indexOf('\n', preEnd);
      start = nl >= 0 ? nl + 1 : src.length;
    }
  }

  const spans = protectedSpans(src);
  const slice = src.slice(start, end);
  let out = '';
  let count = 0;
  let pos = 0;

  while (pos < slice.length) {
    const nlIdx = slice.indexOf('\n', pos);
    const hasNl = nlIdx >= 0;
    const lineEnd = hasNl ? nlIdx : slice.length;
    const rawLine = slice.slice(pos, lineEnd);
    const hasCr = rawLine.endsWith('\r');
    const line = hasCr ? rawLine.slice(0, -1) : rawLine;
    const lineEol = (hasCr ? '\r' : '') + (hasNl ? '\n' : '');
    const absLineStart = start + pos;

    // Find first unescaped % not inside a protected span
    let pct = -1;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '%' && !isEscapedPercent(line, i) && !inSpans(spans, absLineStart + i)) {
        pct = i;
        break;
      }
    }

    if (pct < 0) {
      out += rawLine + (hasNl ? '\n' : '');
    } else {
      count++;
      const before = line.slice(0, pct);
      if (!before.trim()) {
        // Pure comment line: drop the entire line (and its newline)
        if (!hasNl && out.endsWith('\n') && pos > 0) {
          // keep preceding newline if it was end of selection
        }
      } else {
        // Trailing inline comment: strip comment and horizontal spaces right before %
        out += before.replace(/[ \t]+$/, '') + lineEol;
      }
    }

    pos = hasNl ? nlIdx + 1 : slice.length;
  }

  if (!count) return { edits: [], count: 0, inSel };
  return {
    edits: [{ s: start, e: end, t: out }],
    count,
    inSel,
  };
}

// ---- 3. Audit arXiv & Journal Submission Readiness (read-only) --------------------------------

export function auditArxivReadiness(src) {
  const issues = [];
  const preEnd = preambleEnd(src);
  const masked = stripComments(src);
  const spans = protectedSpans(src);

  // 1. \documentclass[...draft...]
  const cls = docClass(src);
  if (cls && cls.opts) {
    const optText = stripComments(src.slice(cls.opts[0], cls.opts[1]));
    if (/(?:^|,)\s*draft\s*(?:,|$)/.test(optText)) {
      const line = lineOf(src, cls.s);
      issues.push({
        pos: cls.s,
        line,
        kind: 'draft',
        title: 'Document class has [draft] option',
        detail: 'line ' + line + ' · remove draft before arXiv / journal submission',
      });
    }
  }

  // 2. Unresolved \todo / \fxnote / FIXME / % TODO markers
  const todoCmdRe = /\\(?:todo|fxnote|fxwarning|fxerror|fxstatus)(?![A-Za-z@])/g;
  let m;
  while ((m = todoCmdRe.exec(masked))) {
    if (inSpans(spans, m.index)) continue;
    const line = lineOf(src, m.index);
    issues.push({
      pos: m.index,
      line,
      kind: 'todo',
      title: 'Unresolved ' + m[0] + ' note',
      detail: 'line ' + line + ' · resolve or remove before submission',
    });
  }
  const markerRe = /(?:%[^\n]*\b(?:TODO|FIXME|XXX)\b|\bFIXME\b)/gi;
  while ((m = markerRe.exec(src))) {
    if (inSpans(spans, m.index)) continue;
    const line = lineOf(src, m.index);
    issues.push({
      pos: m.index,
      line,
      kind: 'todo',
      title: 'Unresolved TODO / FIXME marker',
      detail: 'line ' + line + ' · ' + m[0].trim().slice(0, 90),
    });
  }

  // 3. Absolute file paths in \includegraphics, \input, \include, \bibliography, \addbibresource
  const pathCmdRe = /\\(includegraphics|input|include|bibliography|addbibresource)(?:\s*\[[^\]]*\])?\s*\{([^}]+)\}/g;
  let hasIncludeGraphics = false;
  while ((m = pathCmdRe.exec(masked))) {
    if (inSpans(spans, m.index)) continue;
    if (m[1] === 'includegraphics') hasIncludeGraphics = true;
    const p = m[2].trim();
    if (/^(?:\/(?:Users|home|var|tmp|opt|etc|root|Volumes)\/|[A-Za-z]:[\\/]|~\/)/.test(p)) {
      const line = lineOf(src, m.index);
      issues.push({
        pos: m.index,
        line,
        kind: 'abspath',
        title: 'Absolute file path in \\' + m[1],
        detail: 'line ' + line + ' · “' + p.slice(0, 80) + '” will fail on arXiv / other machines',
      });
    }
  }

  // 4. \usepackage{minted} (-shell-escape warning)
  if (hasPackage(src, 'minted', preEnd >= 0 ? preEnd : undefined)) {
    const mIdx = masked.search(/\\(?:usepackage|RequirePackage)(?:\s*\[[^\]]*\])?\s*\{[^}]*\bminted\b[^}]*\}/);
    const pos = mIdx >= 0 ? mIdx : 0;
    const line = lineOf(src, pos);
    issues.push({
      pos,
      line,
      kind: 'minted',
      title: 'minted requires -shell-escape',
      detail: 'line ' + line + ' · arXiv disables -shell-escape; use frozencache or listings',
    });
  }

  // 5. Missing \pdfoutput=1 when \includegraphics is used without XeLaTeX/LuaLaTeX
  const usesXeLua = hasPackage(src, 'fontspec', preEnd >= 0 ? preEnd : undefined)
    || /%\s*!TEX\s+program\s*=\s*(?:xe|lua)latex/i.test(src.slice(0, 1000));
  const hasPdfOutput = /\\pdfoutput\s*=\s*1/.test(masked.slice(0, preEnd >= 0 ? preEnd : 2000));
  if (hasIncludeGraphics && !usesXeLua && !hasPdfOutput) {
    issues.push({
      pos: 0,
      line: 1,
      kind: 'pdfoutput',
      title: 'Missing \\pdfoutput=1 in preamble',
      detail: 'line 1 · add \\pdfoutput=1 in the first 5 lines so arXiv selects pdfLaTeX for figures',
    });
  }

  // 6. Remaining inline / line comments count (excluding % !TEX magic comments)
  let commentCount = 0;
  let firstCommentPos = -1;
  let pos = 0;
  while (pos < src.length) {
    const nl = src.indexOf('\n', pos);
    const lineEnd = nl >= 0 ? nl : src.length;
    const line = src.slice(pos, lineEnd);
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '%' && !isEscapedPercent(line, i) && !inSpans(spans, pos + i)) {
        const rest = line.slice(i);
        if (!/^%\s*!TEX\b/i.test(rest)) {
          commentCount++;
          if (firstCommentPos < 0) firstCommentPos = pos + i;
        }
        break;
      }
    }
    pos = nl >= 0 ? nl + 1 : src.length;
  }
  if (commentCount > 0) {
    const line = lineOf(src, firstCommentPos);
    issues.push({
      pos: firstCommentPos,
      line,
      kind: 'comments',
      title: 'Remaining LaTeX comments (' + commentCount + ')',
      detail: 'line ' + line + ' · arXiv publishes raw .tex; review or strip comments before uploading',
    });
  }

  issues.sort((a, b) => a.pos - b.pos);
  return { issues, commentCount };
}

export function openArxivReadinessAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditArxivReadiness(src);
  const n = r.issues.length;
  const summary = 'arXiv & journal readiness: ' + n + (n === 1 ? ' item' : ' items');
  const rows = r.issues.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-arxiv-audit48', 'arXiv & Journal Submission Readiness', summary, rows, 'No submission pitfalls found — looks ready for arXiv or journal upload.');
}
