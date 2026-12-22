// Power-user UI/UX wave 51: Academic Economics & Working-Paper Front Matter (Tell Me only).
//   - Insert JEL Classification & Keywords Front-Matter Block (after \end{abstract} or at caret)
//   - Insert Author Affiliation & ORCID Note (\thanks{...} inside \author{...} or at caret)
//   - Audit Paper Front-Matter Completeness (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { stripComments, groupEnd, eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// ---- 1. Insert JEL Classification & Keywords Block --------------------------------------------

const JEL_PLACEHOLDER = 'C01, D00, E00';
const KEYWORDS_PLACEHOLDER = 'keyword one, keyword two, keyword three';

export function insertJelKeywordsFrontmatterEdit(src, selA, selB) {
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);
  const eol = eolOf(src);
  const masked = stripComments(src);

  const blockCore =
    '\\noindent\\textbf{JEL Classification:} ' + JEL_PLACEHOLDER + '\\\\' + eol +
    '\\noindent\\textbf{Keywords:} ' + KEYWORDS_PLACEHOLDER;

  const absEndRe = /\\end\s*\{abstract\}/g;
  const m = absEndRe.exec(masked);
  let insertAt, replaceEnd, afterAbstract;
  let prefix = '', suffix = '';

  if (m) {
    afterAbstract = true;
    insertAt = m.index + m[0].length;
    replaceEnd = insertAt;
    const after = src.slice(insertAt);
    if (after.startsWith(eol + eol)) {
      prefix = eol + eol;
    } else if (after.startsWith(eol)) {
      prefix = eol + eol;
    } else {
      prefix = eol + eol;
      if (after.length > 0 && after[0] !== '\n' && after[0] !== '\r') suffix = eol;
    }
  } else {
    afterAbstract = false;
    insertAt = a;
    replaceEnd = b;
    if (a > 0 && src[a - 1] !== '\n') prefix = eol;
    if (b < src.length && src[b] !== '\n' && src[b] !== '\r') suffix = eol;
  }

  const text = prefix + blockCore + suffix;
  const jelRel = text.indexOf(JEL_PLACEHOLDER);
  const selStart = insertAt + jelRel;
  const selEnd = selStart + JEL_PLACEHOLDER.length;

  return {
    edits: [{ s: insertAt, e: replaceEnd, t: text }],
    afterAbstract,
    sel: { a: selStart, b: selEnd },
  };
}

// ---- 2. Insert Author Affiliation & ORCID Note ------------------------------------------------

const ORCID_PLACEHOLDER = 'Department, Institution. Email: author@institution.edu. ORCID: 0000-0000-0000-0000.';
const ORCID_NOTE = '\\thanks{' + ORCID_PLACEHOLDER + '}';

function findAuthorBlock(masked) {
  const re = /\\author(?:\s*\[[^\]]*\])?\s*\{/g;
  const m = re.exec(masked);
  if (!m) return null;
  const openBrace = m.index + m[0].length - 1;
  const end = groupEnd(masked, openBrace);
  if (end <= openBrace) return null;
  return { cmdStart: m.index, openBrace, closeBrace: end - 1, end };
}

export function insertAuthorOrcidEdit(src, selA, selB) {
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);
  const masked = stripComments(src);
  const auth = findAuthorBlock(masked);

  let insertAt, replaceEnd, insideAuthor;
  if (auth && a > auth.openBrace && a <= auth.closeBrace) {
    // Caret is already inside \author{...} -> insert right at caret
    insertAt = a;
    replaceEnd = b;
    insideAuthor = true;
  } else if (auth) {
    // \author{...} exists and caret is outside -> insert right before closing brace of \author{...}
    insertAt = auth.closeBrace;
    replaceEnd = auth.closeBrace;
    insideAuthor = true;
  } else {
    // No \author{...} -> insert at caret
    insertAt = a;
    replaceEnd = b;
    insideAuthor = false;
  }

  const phRel = ORCID_NOTE.indexOf(ORCID_PLACEHOLDER);
  const selStart = insertAt + phRel;
  const selEnd = selStart + ORCID_PLACEHOLDER.length;

  return {
    edits: [{ s: insertAt, e: replaceEnd, t: ORCID_NOTE }],
    insideAuthor,
    sel: { a: selStart, b: selEnd },
  };
}

// ---- 3. Audit Paper Front-Matter Completeness (read-only modal) -------------------------------

function countPlainWords(latex) {
  const cleaned = stripComments(latex)
    .replace(/\\[A-Za-z@]+\*?(?:\s*\[[^\]]*\])?/g, ' ')
    .replace(/[{}~$&^_\\]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export function auditPaperFrontmatter(src) {
  const masked = stripComments(src);
  const items = [];

  const checkMatch = (key, label, re) => {
    const m = re.exec(masked);
    if (m) {
      items.push({ key, label, present: true, pos: m.index, line: lineOf(src, m.index), warning: null });
    } else {
      items.push({ key, label, present: false, pos: null, line: null, warning: null });
    }
  };

  checkMatch('title', 'Title (\\title)', /\\title(?:\s*\[[^\]]*\])?\s*\{/);
  checkMatch('author', 'Author (\\author)', /\\author(?:\s*\[[^\]]*\])?\s*\{/);
  checkMatch('date', 'Date (\\date)', /\\date\s*\{/);

  // Abstract + word count (flag > 200 words)
  const absRe = /\\begin\s*\{abstract\}([\s\S]*?)\\end\s*\{abstract\}/;
  const absM = absRe.exec(masked);
  if (absM) {
    const words = countPlainWords(absM[1]);
    const over = words > 200;
    items.push({
      key: 'abstract',
      label: 'Abstract (\\begin{abstract})',
      present: true,
      pos: absM.index,
      line: lineOf(src, absM.index),
      words,
      warning: over ? words + ' words (exceeds 200-word limit)' : null,
    });
  } else {
    items.push({
      key: 'abstract',
      label: 'Abstract (\\begin{abstract})',
      present: false,
      pos: null,
      line: null,
      words: 0,
      warning: null,
    });
  }

  checkMatch('jel', 'JEL Classification', /(?:\\jel\b|JEL\s+Classification|\bJEL\s*:)/i);
  checkMatch('keywords', 'Keywords', /(?:\\keywords\b|\\begin\s*\{keywords\}|Keywords\s*:)/i);
  checkMatch('thanks', 'Affiliation / Correspondence (\\thanks)', /(?:\\thanks\s*\{|\\corrauthor\b|\\email\s*\{|Corresponding\s+author)/i);
  checkMatch('maketitle', 'Title Block (\\maketitle)', /\\maketitle(?![A-Za-z@])/);

  const presentCount = items.filter((it) => it.present).length;
  const missingCount = items.length - presentCount;
  const warningCount = items.filter((it) => it.warning).length;
  return { items, presentCount, missingCount, warningCount, total: items.length };
}

export function openFrontmatterAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;

  const r = auditPaperFrontmatter(src);
  let summary = 'Front-matter completeness: ' + r.presentCount + '/' + r.total + ' present';
  if (r.missingCount > 0) summary += ' (' + r.missingCount + ' missing)';
  if (r.warningCount > 0) summary += ' \u00b7 abstract > 200 words';

  const rows = r.items.map((it) => {
    if (!it.present) {
      return {
        title: '\u2717 ' + it.label,
        detail: 'Missing \u00b7 not found in ' + f,
        pos: null,
      };
    }
    if (it.warning) {
      return {
        title: '\u26a0 ' + it.label,
        detail: 'Present \u00b7 line ' + it.line + ' \u00b7 ' + it.warning,
        pos: it.pos,
        line: it.line,
        f,
      };
    }
    const extra = it.key === 'abstract' ? ' \u00b7 ' + it.words + (it.words === 1 ? ' word' : ' words') : '';
    return {
      title: '\u2713 ' + it.label,
      detail: 'Present \u00b7 line ' + it.line + extra,
      pos: it.pos,
      line: it.line,
      f,
    };
  });

  return openAuditPop(app, f, 'pop-frontmatter-audit51', 'Paper Front-Matter Completeness', summary, rows, '');
}
