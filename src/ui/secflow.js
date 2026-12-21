// Power-user UI/UX wave 45: Sectioning & Document Hierarchy Ergonomics (Tell Me only).
//   - Promote Section Heading by One Level
//   - Demote Section Heading by One Level
//   - Generate \label{...} for Unlabeled Section Headings
// Every function reads the text it is given and returns edits [{s, e, t}] on it.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, groupEnd, docClass } from '../preamble.js';
import { slugifyLabel } from './autolabel.js';
import { lineOf } from './tikzergo.js';

export const HEADING_ORDER = ['part', 'chapter', 'section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph'];
const HEAD_RE = /\\(part|chapter|section|subsection|subsubsection|paragraph|subparagraph)(\*)?(?![A-Za-z@])/g;

// Body range [s, e): after \begin{document} (or the start of a file without a preamble) up to \end{document}.
export function bodyRange(src, masked) {
  const end = preambleEnd(src);
  let s = 0;
  if (end >= 0) {
    const m = /\\begin\{document\}/.exec(masked.slice(end));
    s = m ? end + m.index + m[0].length : end;
  }
  const e = masked.indexOf('\\end{document}', s);
  return [s, e >= 0 ? e : src.length];
}

// Blank inline and display math (on top of comments / verbatim): quotes and prose there are not prose.
export function maskMath(src, masked) {
  const chars = masked.split('');
  const blank = (a, b) => { for (let i = a; i < b && i < chars.length; i++) if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' '; };
  const m = chars.join('');
  for (const env of ['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*', 'displaymath', 'math', 'alignat', 'alignat*', 'flalign', 'flalign*']) {
    const esc = env.replace('*', '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?(?:\\\\end\\{' + esc + '\\}|$)', 'g');
    for (let x; (x = re.exec(m));) blank(x.index, x.index + x[0].length);
  }
  let t = chars.join('');
  const re2 = /\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)/g;
  for (let x; (x = re2.exec(t));) blank(x.index, x.index + x[0].length);
  t = chars.join('');
  let i = 0;
  while (i < t.length) {
    if (t[i] === '\\') { i += 2; continue; }
    if (t[i] === '$') {
      const dbl = t[i + 1] === '$';
      let j = i + (dbl ? 2 : 1), close = -1;
      while (j < t.length) {
        if (t[j] === '\\') { j += 2; continue; }
        if (t[j] === '$' && (!dbl || t[j + 1] === '$')) { close = j; break; }
        if (!dbl && t[j] === '\n' && t[j + 1] === '\n') break;
        j++;
      }
      if (close >= 0) { const e = close + (dbl ? 2 : 1); blank(i, e); i = e; continue; }
    }
    i++;
  }
  return chars.join('');
}

// Every sectioning command in the body (comments / verbatim skipped):
// [{ cmd, star, s, nameS, nameE, titleS, titleE, e, line }]  (title -1 when the heading has no {title})
export function findHeadings(src, masked) {
  const [bs, be] = bodyRange(src, masked);
  const out = [];
  const re = new RegExp(HEAD_RE.source, 'g');
  re.lastIndex = bs;
  let m;
  while ((m = re.exec(masked)) && m.index < be) {
    let i = m.index + m[0].length;
    while (i < be && (masked[i] === ' ' || masked[i] === '\t')) i++;
    if (masked[i] === '[') {
      const n = groupEnd(masked, i);
      if (n < 0) continue;
      i = n;
      while (i < be && /\s/.test(masked[i]) && !(masked[i] === '\n' && masked[i + 1] === '\n')) i++;
    }
    let titleS = -1, titleE = -1, e = m.index + m[0].length;
    if (masked[i] === '{') {
      const n = groupEnd(masked, i);
      if (n > 0) { titleS = i + 1; titleE = n - 1; e = n; }
    }
    out.push({ cmd: m[1], star: !!m[2], s: m.index, nameS: m.index + 1, nameE: m.index + 1 + m[1].length, titleS, titleE, e, line: lineOf(src, m.index) });
  }
  return out;
}

export function chapterClass(mainSrc) {
  const d = typeof mainSrc === 'string' ? docClass(mainSrc) : null;
  const name = d ? d.name : '';
  return /^(book|report|scrbook|scrreprt|memoir|amsbook|extbook|extreport|ltxbook|ltxreport|tufte-book)$/.test(name);
}

// The heading a caret at [a, b] acts on: one on the caret's line (the one containing the caret, else
// the last starting at or before it, else the first), else the nearest heading above.
export function headingAt(src, heads, a, b) {
  if (!heads.length) return null;
  const ls = src.lastIndexOf('\n', Math.max(0, a - 1)) + 1;
  let le = src.indexOf('\n', a);
  if (le < 0) le = src.length;
  const onLine = heads.filter((h) => h.s >= ls && h.s <= le);
  if (onLine.length) {
    const inside = onLine.find((h) => h.s <= b && a <= h.e);
    if (inside) return inside;
    const before = onLine.filter((h) => h.s <= a);
    return before.length ? before[before.length - 1] : onLine[0];
  }
  const above = heads.filter((h) => h.s < ls);
  return above.length ? above[above.length - 1] : null;
}

// dir -1 promotes (one level up), +1 demotes.
export function headingLevelEdit(src, a, b, dir, mainSrc) {
  const masked = maskIgnoredExtended(src);
  const heads = findHeadings(src, masked);
  const h = headingAt(src, heads, a, b);
  if (!h) return { error: 'no-heading' };
  const ch = chapterClass(mainSrc);
  const top = ch ? 'chapter' : 'section';
  const idx = HEADING_ORDER.indexOf(h.cmd);
  const ni = idx + dir;
  if (dir < 0) {
    if (h.cmd === 'part' || idx <= HEADING_ORDER.indexOf(top)) return { error: 'top', cmd: h.cmd, top };
  } else if (h.cmd === 'subparagraph') return { error: 'bottom', cmd: h.cmd };
  if (ni < 0 || ni >= HEADING_ORDER.length) return { error: dir < 0 ? 'top' : 'bottom', cmd: h.cmd, top };
  const next = HEADING_ORDER[ni];
  return { edit: { s: h.nameS, e: h.nameE, t: next }, from: h.cmd, to: next, star: h.star, line: h.line };
}

const PREFIX = { chapter: 'ch', section: 'sec', subsection: 'subsec', subsubsection: 'subsubsec' };

function existingLabels(texts) {
  const set = new Set();
  for (const t of texts) {
    if (typeof t !== 'string') continue;
    for (const m of t.matchAll(/\\label\s*\{([^{}]*)\}/g)) set.add(m[1].trim());
  }
  return set;
}

// projectTexts: all project file texts (for label uniqueness); may be empty.
export function sectionLabelEdits(src, projectTexts) {
  const masked = maskIgnoredExtended(src);
  const heads = findHeadings(src, masked).filter((h) => PREFIX[h.cmd] && h.titleE >= 0);
  const labels = existingLabels([src, ...(projectTexts || [])]);
  const edits = [], added = [];
  let unlabeled = 0;
  for (const h of heads) {
    // a \label inside the title itself
    if (/\\label\s*\{/.test(masked.slice(h.titleS, h.titleE))) continue;
    // immediately following on the same line, or on the next non-blank line
    let i = h.e;
    while (i < src.length && (src[i] === ' ' || src[i] === '\t')) i++;
    let labeled = /^\\label\s*\{/.test(masked.slice(i, i + 8));
    if (!labeled) {
      let j = i;
      if (src[j] === '%') { while (j < src.length && src[j] !== '\n') j++; }
      if (src[j] === '\n' || j >= src.length) {
        j++;
        while (j < src.length && /[ \t\n\r]/.test(src[j])) j++;
        labeled = /^\\label\s*\{/.test(masked.slice(j, j + 8));
      }
    }
    if (labeled) continue;
    unlabeled++;
    const title = src.slice(h.titleS, h.titleE);
    const base = PREFIX[h.cmd] + ':' + slugifyLabel(title, h.cmd);
    let key = base, k = 2;
    while (labels.has(key)) key = base + '-' + (k++);
    labels.add(key);
    edits.push({ s: h.e, e: h.e, t: '\\label{' + key + '}' });
    added.push(key);
  }
  return { edits, added, headings: heads.length, unlabeled };
}
