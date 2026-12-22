// Power-user UI/UX wave 60: Document frontmatter, author blocks & JEL/keywords ergonomics (Tell Me only).
//   - Insert Economics JEL & Keywords Lines
//   - Insert Author Affiliation & \thanks
//   - Audit Title, Authors & Frontmatter (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { braceArg } from './urlergo60.js';

function padBlock(src, a, b, block, eol) {
  const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
  const post = b < src.length && src[b] !== '\n' ? eol : '';
  return pre + block + post;
}

// [{ cmd, start, argStart, argEnd, end }] for \cmd{...} (argEnd = index of closing brace)
export function findCommands(src, cmd) {
  const masked = maskIgnoredExtended(src);
  const re = new RegExp('\\\\' + cmd + '(?![A-Za-z@])\\s*(\\[[^\\]]*\\])?\\s*', 'g');
  const out = [];
  for (let m; (m = re.exec(masked));) {
    const i = m.index + m[0].length;
    const g = braceArg(src, i);
    if (!g) continue;
    out.push({ cmd, start: m.index, argStart: g.open + 1, argEnd: g.close - 1, end: g.close });
    re.lastIndex = g.close;
  }
  return out;
}

export function findAbstracts(src) {
  const masked = maskIgnoredExtended(src);
  const out = [];
  const re = /\\begin\s*\{abstract\}/g;
  for (let m; (m = re.exec(masked));) {
    const e = masked.indexOf('\\end{abstract}', m.index);
    out.push({ start: m.index, bodyStart: m.index + m[0].length, bodyEnd: e < 0 ? src.length : e, end: e < 0 ? src.length : e + '\\end{abstract}'.length });
  }
  return out;
}

// ---- 1. Insert Economics JEL & Keywords Lines ---------------------------------------------------

export function insertJelKeywordsEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const kw = 'keyword one, keyword two';
  const block = '\\noindent\\textbf{JEL Classification:} C01, E00 \\\\' + eol + '\\noindent\\textbf{Keywords:} ' + kw;

  const beginDoc = masked.search(/\\begin\s*\{document\}/);
  const abstracts = findAbstracts(src);
  const inPreamble = beginDoc >= 0 && a < beginDoc;
  // caret right after \end{abstract} (only whitespace between) also counts as "after abstract"
  let afterAbstract = false;
  for (const ab of abstracts) {
    if (a >= ab.end && /^\s*$/.test(src.slice(ab.end, a)) && src.slice(ab.end, a).split('\n').length <= 3) afterAbstract = true;
  }
  if (abstracts.length && (inPreamble || afterAbstract)) {
    const ab = abstracts[0];
    const at = ab.end;
    const t = eol + eol + block;
    const k = at + t.indexOf(kw);
    return { edits: [{ s: at, e: at, t }], sel: { a: k, b: k + kw.length }, where: 'after-abstract' };
  }
  if (inPreamble && beginDoc >= 0) {
    // empty preamble, no abstract: put the block right after \begin{document}
    const lineEnd = src.indexOf('\n', beginDoc);
    const at = lineEnd < 0 ? src.length : lineEnd;
    const t = eol + block;
    const k = at + t.indexOf(kw);
    return { edits: [{ s: at, e: at, t }], sel: { a: k, b: k + kw.length }, where: 'after-begin-document' };
  }
  const text = padBlock(src, a, b, block, eol);
  const k = a + text.indexOf(kw);
  return { edits: [{ s: a, e: b, t: text }], sel: { a: k, b: k + kw.length }, where: 'caret' };
}

// ---- 2. Insert Author Affiliation & \thanks -----------------------------------------------------

export function insertAuthorThanksEdits(src, pos) {
  src = String(src || '');
  const eol = eolOf(src);
  const authors = findCommands(src, 'author');
  const inside = authors.find((x) => pos >= x.start && pos <= x.end);
  if (inside) {
    const body = src.slice(inside.argStart, inside.argEnd);
    const trail = /\s*$/.exec(body)[0].length;
    const at = inside.argEnd - trail;
    const name = 'Coauthor Name';
    const t = ' \\and ' + name + '\\thanks{Acknowledgments.} \\\\ \\small Affiliation';
    const k = at + t.indexOf(name);
    return { edits: [{ s: at, e: at, t }], sel: { a: k, b: k + name.length }, mode: 'coauthor' };
  }
  const name = 'Author Name';
  const block = '\\author{' + name + '\\thanks{Acknowledgments.} \\\\ \\small Department, University}';
  const text = padBlock(src, pos, pos, block, eol);
  const k = pos + text.indexOf(name);
  return { edits: [{ s: pos, e: pos, t: text }], sel: { a: k, b: k + name.length }, mode: 'author' };
}

// ---- 3. Audit Title, Authors & Frontmatter (read-only) -------------------------------------------

export function auditFrontmatter(mainSrc, src) {
  mainSrc = String(mainSrc || '');
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  const add = (kind, title, detail, pos) => rows.push({ kind, title, detail, pos, line: lineOf(src, pos) });

  const beginDoc = masked.search(/\\begin\s*\{document\}/);
  const titles = findCommands(src, 'title');
  const authors = findCommands(src, 'author');
  const dates = findCommands(src, 'date');
  const maketitle = /\\maketitle(?![A-Za-z@])/.exec(masked);
  const abstracts = findAbstracts(src);
  const isMain = beginDoc >= 0 || /\\documentclass/.test(masked);

  if (isMain) {
    if (!titles.length) add('no-title', 'Missing \\title{...}', 'No \\title{...} found.', beginDoc >= 0 ? beginDoc : 0);
    else if (!src.slice(titles[0].argStart, titles[0].argEnd).trim()) add('empty-title', 'Empty \\title{...}', 'Line ' + lineOf(src, titles[0].start) + ': the title is empty.', titles[0].start);
    if (!authors.length) add('no-author', 'Missing \\author{...}', 'No \\author{...} found.', titles.length ? titles[0].start : (beginDoc >= 0 ? beginDoc : 0));
    if (!dates.length) add('no-date', 'Missing \\date{...}', 'No \\date{...} found (LaTeX prints \\today by default; add \\date{} to suppress it).', authors.length ? authors[0].start : 0);
    if (!maketitle) add('no-maketitle', 'Missing \\maketitle', 'Title, author and date are not printed without \\maketitle.', beginDoc >= 0 ? beginDoc : 0);
    if (!abstracts.length) add('no-abstract', 'Missing abstract environment', 'No \\begin{abstract} ... \\end{abstract} found.', maketitle ? maketitle.index : (beginDoc >= 0 ? beginDoc : 0));
    const hasJel = /JEL\s*(Classification|Codes?)|\\jel(?![A-Za-z])/i.test(masked);
    const hasKw = /Key\s?words?\s*:?|\\keywords?(?![A-Za-z])/i.test(masked);
    if (!hasJel || !hasKw) {
      const what = !hasJel && !hasKw ? 'JEL classification and Keywords' : (!hasJel ? 'JEL classification' : 'Keywords');
      const p = abstracts.length ? abstracts[0].end : (maketitle ? maketitle.index : 0);
      add('no-jel-keywords', 'Missing ' + what, 'Economics papers usually list JEL codes and keywords after the abstract.', p);
    }
  }

  // placeholder text in frontmatter: start .. end of abstract (or first \section)
  let fmEnd = src.length;
  if (abstracts.length) fmEnd = abstracts[0].end;
  else {
    const sec = /\\(section|chapter)\*?\s*\{/.exec(masked);
    if (sec) fmEnd = sec.index;
  }
  const fm = src.slice(0, fmEnd);
  const fmMasked = masked.slice(0, fmEnd);
  const phRe = /\b(TODO|TBD)\b|Author Name/g;
  for (let m; (m = phRe.exec(fm));) {
    if (fmMasked.slice(m.index, m.index + m[0].length).trim() === '') continue; // in a comment
    add('placeholder', 'Placeholder text: ' + m[0], 'Line ' + lineOf(src, m.index) + ': replace "' + m[0] + '" before submission.', m.index);
  }
  // (frontmatter placeholders inside comments are masked above; also scan \title/\author arguments explicitly)
  rows.sort((x, y) => x.pos - y.pos);
  return { rows, isMain };
}

export function openFrontmatterAudit(app, f, mainSrc, src) {
  const res = auditFrontmatter(mainSrc, src);
  const n = res.rows.length;
  const summary = n + ' frontmatter ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-meta60', 'Title, Authors & Frontmatter Audit', summary, res.rows, 'Title, authors and frontmatter look complete in ' + f + '.');
}
