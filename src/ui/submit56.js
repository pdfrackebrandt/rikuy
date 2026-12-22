// Power-user UI/UX wave 56: Manuscript Submission Readiness (Tell Me only).
//   - Insert Abstract & Title Block Scaffold
//   - Strip LaTeX Comments to Clean Copy (preserves \% and % !TeX / % !BIB)
//   - Audit Submission Readiness Checklist (TODOs, empty cite/ref, env balance, abstract word count, [draft])
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// ---- 1. Insert Abstract & Title Block Scaffold ---------------------------------------------------

export function insertAbstractAndTitleBlockEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const masked = maskIgnoredExtended(src);
  let a = Math.min(selA, selB), b = Math.max(selA, selB);

  // If caret is in the preamble (before \begin{document}), place right after \begin{document}
  const pEnd = preambleEnd(src);
  const docM = pEnd >= 0 ? /\\begin\{document\}/.exec(masked.slice(pEnd)) : null;
  let movedToBody = false;
  if (docM) {
    const bodyPos = pEnd + docM.index + docM[0].length;
    if (a < bodyPos) {
      a = bodyPos;
      b = bodyPos;
      movedToBody = true;
    }
  }

  const hasTitle = /\\title(?:\[[^\]]*\])?\{/.test(masked);
  const hasAuthor = /\\author(?:\[[^\]]*\])?\{/.test(masked);
  const hasDate = /\\date\{/.test(masked);
  const hasMaketitle = /\\maketitle(?![A-Za-z@*])/.test(masked);
  const hasAbstract = /\\begin\{abstract\}/.test(masked);

  const lines = [];
  let selectNeedle = null;
  if (!hasTitle) {
    lines.push('\\title{Manuscript Title}');
    selectNeedle = 'Manuscript Title';
  }
  if (!hasAuthor && !hasTitle) lines.push('\\author{Author Name}');
  if (!hasDate && !hasTitle) lines.push('\\date{\\today}');
  if (!hasMaketitle) lines.push('\\maketitle');
  if (!hasAbstract) {
    if (lines.length) lines.push('');
    lines.push('\\begin{abstract}');
    lines.push('Abstract text goes here.');
    lines.push('\\end{abstract}');
    if (!selectNeedle) selectNeedle = 'Abstract text goes here.';
  }

  if (!lines.length) {
    return { edits: [], skippedAll: true, movedToBody };
  }

  const block = lines.join(eol);
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  const text = (needLead ? eol : '') + block + (needTrail ? eol : '');
  let sel = null;
  if (selectNeedle) {
    const idx = text.indexOf(selectNeedle);
    if (idx >= 0) sel = { a: a + idx, b: a + idx + selectNeedle.length };
  }
  return { edits: [{ s: a, e: b, t: text }], sel, skippedAll: false, movedToBody };
}

// ---- 2. Strip LaTeX Comments to Clean Copy -------------------------------------------------------

const MAGIC_DIRECTIVE_RE = /^\s*%\s*!(?:TeX|BIB)\b/i;

function findUnescapedPercent(line) {
  for (let i = 0; i < line.length; i++) {
    if (line[i] !== '%') continue;
    let bs = 0;
    for (let j = i - 1; j >= 0 && line[j] === '\\'; j--) bs++;
    if (bs % 2 === 0) return i;
  }
  return -1;
}

export function stripLatexCommentsEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const hasSelection = selA !== selB;
  const a = hasSelection ? Math.min(selA, selB) : 0;
  const b = hasSelection ? Math.max(selA, selB) : src.length;
  const slice = src.slice(a, b);
  const lines = slice.split(/\r?\n/);

  const out = [];
  let linesRemoved = 0;
  let inlineRemoved = 0;
  let prevWasRemoved = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (MAGIC_DIRECTIVE_RE.test(line)) {
      out.push(line);
      prevWasRemoved = false;
      continue;
    }
    const pct = findUnescapedPercent(line);
    if (pct < 0) {
      // Avoid leaving ugly blank-line runs after removing comment-only lines
      if (prevWasRemoved && line.trim() === '' && out.length > 0 && out[out.length - 1].trim() === '') {
        continue;
      }
      out.push(line);
      prevWasRemoved = false;
      continue;
    }
    const before = line.slice(0, pct);
    if (before.trim() === '') {
      linesRemoved++;
      prevWasRemoved = true;
      continue;
    }
    out.push(before.replace(/[ \t]+$/, ''));
    inlineRemoved++;
    prevWasRemoved = false;
  }

  const stripped = linesRemoved + inlineRemoved;
  if (!stripped) {
    return { edits: [], stripped: 0, linesRemoved: 0, inlineRemoved: 0, scope: hasSelection ? 'selection' : 'document' };
  }
  let replacement = out.join(eol);
  // Collapse any 3+ consecutive newlines caused by comment removal down to 2
  const tripleEol = new RegExp('(?:' + (eol === '\r\n' ? '\r\n' : '\n') + '){3,}', 'g');
  replacement = replacement.replace(tripleEol, eol + eol);
  return {
    edits: [{ s: a, e: b, t: replacement }],
    stripped,
    linesRemoved,
    inlineRemoved,
    scope: hasSelection ? 'selection' : 'document',
    caret: a,
  };
}

// ---- 3. Audit Submission Readiness Checklist -----------------------------------------------------

function countAbstractWords(rawAbstract) {
  const cleaned = rawAbstract
    .replace(/(^|[^\\])%.*$/gm, '$1')
    .replace(/\\[A-Za-z@]+\*?(?:\[[^\]]*\])?/g, ' ')
    .replace(/[{}~]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function auditSubmissionReadiness(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  let warnings = 0;

  // (1) Leftover TODO / FIXME / XXX markers (scan raw src so % TODO is caught)
  const todoHits = [];
  const reTodo = /\b(TODO|FIXME|XXX)\b/g;
  let m;
  while ((m = reTodo.exec(src))) {
    todoHits.push({ tag: m[1], pos: m.index, line: lineOf(src, m.index) });
  }
  if (todoHits.length) {
    warnings++;
    rows.push({
      title: 'WARN · Leftover markers (' + todoHits.length + ' TODO/FIXME/XXX)',
      detail: 'First at line ' + todoHits[0].line + ' (' + todoHits[0].tag + ')',
      pos: todoHits[0].pos,
      line: todoHits[0].line,
    });
  } else {
    rows.push({
      title: 'PASS · No TODO/FIXME/XXX markers',
      detail: 'Document has no leftover editorial markers.',
      pos: null,
      line: 1,
    });
  }

  // (2) Empty or placeholder \cite{} / \cite{?} / \ref{} / \eqref{}
  const emptyHits = [];
  const reEmpty = /\\(cite[a-zA-Z*]*|ref|eqref|cref|Cref|autoref|pageref)(?:\[[^\]]*\])*\{\s*(?:\?+|)\s*\}/g;
  while ((m = reEmpty.exec(masked))) {
    emptyHits.push({ text: m[0], pos: m.index, line: lineOf(src, m.index) });
  }
  if (emptyHits.length) {
    warnings++;
    rows.push({
      title: 'WARN · Empty/placeholder citations or refs (' + emptyHits.length + ')',
      detail: 'First at line ' + emptyHits[0].line + ' (' + emptyHits[0].text + ')',
      pos: emptyHits[0].pos,
      line: emptyHits[0].line,
    });
  } else {
    rows.push({
      title: 'PASS · No empty or placeholder \\cite/\\ref',
      detail: 'All citation and cross-reference commands have non-empty keys.',
      pos: null,
      line: 1,
    });
  }

  // (3) \begin{...} / \end{...} environment balance
  const envErrors = [];
  const stack = [];
  const reEnv = /\\(begin|end)\{([^}]+)\}/g;
  while ((m = reEnv.exec(masked))) {
    const kind = m[1], name = m[2].trim();
    const pos = m.index, line = lineOf(src, pos);
    if (kind === 'begin') {
      stack.push({ name, pos, line });
    } else {
      if (!stack.length) {
        envErrors.push({ msg: 'Unexpected \\end{' + name + '} with no open \\begin', pos, line });
      } else if (stack[stack.length - 1].name === name) {
        stack.pop();
      } else {
        const top = stack.pop();
        envErrors.push({ msg: 'Mismatched \\end{' + name + '} (expected \\end{' + top.name + '} from line ' + top.line + ')', pos, line });
      }
    }
  }
  while (stack.length) {
    const top = stack.pop();
    envErrors.push({ msg: 'Unclosed \\begin{' + top.name + '}', pos: top.pos, line: top.line });
  }
  if (envErrors.length) {
    warnings++;
    rows.push({
      title: 'WARN · Environment balance mismatch (' + envErrors.length + ')',
      detail: 'line ' + envErrors[0].line + ' · ' + envErrors[0].msg,
      pos: envErrors[0].pos,
      line: envErrors[0].line,
    });
  } else {
    rows.push({
      title: 'PASS · All \\begin/\\end environments balanced',
      detail: 'Every opened environment has a matching \\end{...}.',
      pos: null,
      line: 1,
    });
  }

  // (4) Abstract word count (>150 words flagged)
  const absRe = /\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/;
  const absM = absRe.exec(masked);
  let abstractWords = null;
  if (!absM) {
    warnings++;
    rows.push({
      title: 'WARN · No \\begin{abstract} environment found',
      detail: 'Add an abstract before submission.',
      pos: 0,
      line: 1,
    });
  } else {
    const absPos = absM.index;
    const rawBody = src.slice(absPos + '\\begin{abstract}'.length, absPos + absM[0].length - '\\end{abstract}'.length);
    abstractWords = countAbstractWords(rawBody);
    const absLine = lineOf(src, absPos);
    if (abstractWords > 150) {
      warnings++;
      rows.push({
        title: 'WARN · Abstract word count: ' + abstractWords + ' words (> 150)',
        detail: 'line ' + absLine + ' · consider trimming abstract to 150 words or fewer',
        pos: absPos,
        line: absLine,
      });
    } else {
      rows.push({
        title: 'PASS · Abstract word count: ' + abstractWords + ' words (<= 150)',
        detail: 'line ' + absLine + ' · within the 150-word guideline.',
        pos: absPos,
        line: absLine,
      });
    }
  }

  // (5) [draft] class or package options
  const pEnd = preambleEnd(src);
  const docM = pEnd >= 0 ? /\\begin\{document\}/.exec(masked.slice(pEnd)) : null;
  const preambleMasked = masked.slice(0, docM ? pEnd + docM.index : src.length);
  const draftHits = [];
  const reDraft = /\\(documentclass|usepackage)\[([^\]]*)\]\{([^}]+)\}/g;
  while ((m = reDraft.exec(preambleMasked))) {
    const opts = m[2];
    if (/(?:^|,)\s*draft(?:\s*=\s*true)?\s*(?:,|$)/i.test(opts)) {
      draftHits.push({ what: '\\' + m[1] + '[' + opts + ']{' + m[3] + '}', pos: m.index, line: lineOf(src, m.index) });
    }
  }
  if (draftHits.length) {
    warnings++;
    rows.push({
      title: 'WARN · [draft] option active (' + draftHits.length + ')',
      detail: 'line ' + draftHits[0].line + ' · ' + draftHits[0].what,
      pos: draftHits[0].pos,
      line: draftHits[0].line,
    });
  } else {
    rows.push({
      title: 'PASS · No [draft] class or package options',
      detail: 'Preamble is free of [draft] mode flags.',
      pos: null,
      line: 1,
    });
  }

  return {
    warnings,
    passed: 5 - warnings,
    todoCount: todoHits.length,
    emptyRefCount: emptyHits.length,
    envErrorCount: envErrors.length,
    abstractWords,
    draftCount: draftHits.length,
    rows,
  };
}

export function openSubmissionReadinessAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSubmissionReadiness(src);
  const summary = 'Submission checklist: ' + r.passed + '/5 passed · ' + r.warnings + ' warning' + (r.warnings === 1 ? '' : 's')
    + (r.abstractWords != null ? ' · abstract ' + r.abstractWords + 'w' : '');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-submit56-audit', 'Audit Submission Readiness Checklist', summary, rows, 'Submission checklist complete.');
}
