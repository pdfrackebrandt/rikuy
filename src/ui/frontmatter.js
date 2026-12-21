// Power-user UI/UX wave 41: Appendix, Abstract & Front-Matter Polish (Tell Me only).
//   - Insert Appendix Section Scaffold (\appendix only if missing, \section{...}\label{app:...})
//   - Abstract Word Count Audit (words, characters, sentences, 100/150/250-word limits)
//   - Insert Keywords & JEL Classification Block

import { maskComments } from '../mathdelims.js';
import { uniqueLabel } from './algopower.js';

function eolOf(src) { return src.includes('\r\n') ? '\r\n' : '\n'; }

function docBounds(masked) {
  const bd = /\\begin\s*\{document\}/.exec(masked);
  const ed = /\\end\s*\{document\}/.exec(masked);
  return { bodyStart: bd ? bd.index + bd[0].length : 0, endDoc: ed ? ed.index : -1, hasBegin: !!bd };
}

function lineStart(src, pos) { return src.lastIndexOf('\n', Math.max(0, pos - 1)) + 1; }

// ---- Insert Appendix Section Scaffold ----------------------------------------------------------

export function insertAppendixScaffoldEdit(src, caret) {
  const eol = eolOf(src);
  const masked = maskComments(src);
  const { bodyStart, endDoc, hasBegin } = docBounds(masked);
  const label = uniqueLabel(masked, 'app:appendix');
  const title = 'Appendix title';
  const hasAppendix = /\\appendix(?![a-zA-Z])/.test(masked.slice(bodyStart, endDoc < 0 ? masked.length : endDoc));

  const bodyEnd = endDoc < 0 ? src.length : endDoc;
  const outside = (hasBegin && caret < bodyStart) || (endDoc >= 0 && caret >= endDoc);

  let s, e, prefix = '', suffix = '', indent = '';
  if (outside) {
    s = e = bodyEnd;
    const before = src.slice(0, s);
    prefix = before.length === 0 || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? eol : eol + eol;
    suffix = eol;
  } else {
    const ls = lineStart(src, caret);
    let le = src.indexOf('\n', caret);
    if (le < 0) le = src.length;
    const beforeEmpty = /^[ \t]*$/.test(src.slice(ls, caret));
    const afterEmpty = /^[ \t\r]*$/.test(src.slice(caret, le));
    s = e = caret;
    if (beforeEmpty && afterEmpty) { s = ls; e = le; }
    else if (beforeEmpty) suffix = eol;
    else if (afterEmpty) prefix = eol;
    else { prefix = eol; suffix = eol; }
    indent = (src.slice(ls, caret).match(/^[ \t]*/) || [''])[0];
  }
  const lines = [];
  if (!hasAppendix) lines.push('\\appendix');
  lines.push('\\section{' + title + '}\\label{' + label + '}');
  const core = lines.map((l) => indent + l).join(eol);
  const t = prefix + core + suffix;
  const c = s + prefix.length + core.indexOf(title);
  return { edits: [{ s, e, t }], caret: c, sel: { a: c, b: c + title.length }, label, addedAppendix: !hasAppendix, outside };
}

// ---- Abstract Word Count Audit -----------------------------------------------------------------

function matchBrace(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') { i++; continue; }
    if (c === '%') { const j = src.indexOf('\n', i); if (j < 0) return -1; i = j; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

export function findAbstract(src) {
  const masked = maskComments(src);
  const be = /\\begin\s*\{abstract\*?\}/.exec(masked);
  if (be) {
    const name = /\{(abstract\*?)\}/.exec(be[0])[1];
    const ee = new RegExp('\\\\end\\s*\\{' + name.replace('*', '\\*') + '\\}').exec(masked.slice(be.index));
    if (!ee) return null;
    return { kind: 'env', start: be.index, contentStart: be.index + be[0].length, contentEnd: be.index + ee.index, end: be.index + ee.index + ee[0].length };
  }
  const ac = /\\abstract\s*\{/.exec(masked);
  if (ac) {
    const open = ac.index + ac[0].length - 1;
    const close = matchBrace(masked, open);
    if (close < 0) return null;
    return { kind: 'cmd', start: ac.index, contentStart: open + 1, contentEnd: close, end: close + 1 };
  }
  return null;
}

export function abstractPlainText(tex) {
  let s = maskComments(tex);
  s = s.replace(/\\(?:begin|end)\s*\{[^{}]*\}(?:\[[^\]]*\])?/g, ' ');
  s = s.replace(/\\(?:cite[a-zA-Z]*|ref|cref|Cref|autoref|eqref|label|footnote)\*?\s*(?:\[[^\]]*\])?\s*\{[^{}]*\}/g, ' ');
  s = s.replace(/\\[A-Za-z@]+\*?/g, ' ');
  s = s.replace(/\\([&%_#$])/g, '$1');
  s = s.replace(/\\\\/g, ' ');
  s = s.replace(/~+/g, ' ');
  s = s.replace(/[{}$]/g, '');
  return s.replace(/\s+/g, ' ').trim();
}

export const ABSTRACT_LIMITS = [100, 150, 250];

export function abstractStats(src) {
  const ab = findAbstract(src);
  if (!ab) return null;
  const text = abstractPlainText(src.slice(ab.contentStart, ab.contentEnd));
  const words = text ? text.split(' ').filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0;
  const chars = [...text].length;
  const charsNoSpaces = [...text.replace(/\s/g, '')].length;
  const sentences = text ? text.split(/(?<=[.!?])["')\]]*(?:\s+|$)/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length : 0;
  const limits = ABSTRACT_LIMITS.map((l) => ({ limit: l, ok: words <= l }));
  return { words, chars, charsNoSpaces, sentences, limits, text };
}

export function abstractAuditSummary(src) {
  const st = abstractStats(src);
  if (!st) return 'No abstract found (looked for \\begin{abstract}...\\end{abstract}).';
  const lim = st.limits.map((l) => l.limit + ' ' + (l.ok ? 'OK' : 'over by ' + (st.words - l.limit))).join(', ');
  return 'Abstract: ' + st.words + ' word' + (st.words === 1 ? '' : 's') + ', ' + st.chars + ' characters (' + st.charsNoSpaces
    + ' without spaces), ' + st.sentences + ' sentence' + (st.sentences === 1 ? '' : 's') + '. Limits: ' + lim + '.';
}

// ---- Insert Keywords & JEL Classification Block ------------------------------------------------

export function insertJelKeywordsEdit(src, caret) {
  const eol = eolOf(src);
  const masked = maskComments(src);
  const ab = findAbstract(src);
  const kw = 'keyword one, keyword two';
  const jel = 'C01, D00';
  const existing = /\\textbf\s*\{\s*Keywords\s*:?\s*\}|\\keywords\s*\{/i.test(masked);

  let s, prefix, suffix = '', afterAbstract = false;
  if (ab) {
    afterAbstract = true;
    let le = src.indexOf('\n', ab.end);
    if (le < 0) {
      // \end{abstract} is on the last line, no trailing newline
      s = src.length;
      prefix = eol + eol;
    } else if (/^[ \t\r]*$/.test(src.slice(ab.end, le))) {
      s = le + 1;
      prefix = eol;
    } else {
      s = ab.end;
      prefix = eol + eol;
      suffix = eol;
    }
    if (src.slice(s).startsWith('\n')) prefix = prefix === eol ? '' : eol;
  } else {
    s = caret;
    const ls = lineStart(src, caret);
    let le = src.indexOf('\n', caret);
    if (le < 0) le = src.length;
    const beforeEmpty = /^[ \t]*$/.test(src.slice(ls, caret));
    const afterEmpty = /^[ \t\r]*$/.test(src.slice(caret, le));
    if (beforeEmpty && afterEmpty) { s = ls; prefix = ''; suffix = ''; }
    else { prefix = beforeEmpty ? '' : eol; suffix = afterEmpty ? '' : eol; }
  }
  const lines = ['\\noindent\\textbf{Keywords:} ' + kw, '', '\\noindent\\textbf{JEL Classification:} ' + jel];
  const core = lines.join(eol);
  const t = prefix + core + suffix;
  const c = s + prefix.length + lines[0].indexOf(kw);
  return { edits: [{ s, e: s, t }], caret: c, sel: { a: c, b: c + kw.length }, afterAbstract, existing };
}
