// Power-user UI/UX wave 26: Section & Roadmap Helpers.
//   - Toggle Numbered / Starred Section Heading (the heading on the caret's line)
//   - Insert Table of Contents (jumps to an existing \tableofcontents, else inserts it after
//     \maketitle, \end{abstract}, or \begin{document})
//   - Copy Paper Roadmap Paragraph ("The remainder of the paper is organized as follows. ...")

import { preambleEnd, eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';

const DOC_BEGIN = '\\begin{document}';

function bodyStartOf(src) {
  const pEnd = preambleEnd(src);
  if (pEnd < 0) return 0;
  return Math.min(src.length, pEnd + DOC_BEGIN.length);
}

// end of a balanced {...} group starting at i (src[i] === '{'), or -1
function groupEnd(src, i) {
  if (src[i] !== '{') return -1;
  let d = 0;
  for (let k = i; k < src.length; k++) {
    if (src[k] === '\\') { k++; continue; }
    if (src[k] === '{') d++;
    else if (src[k] === '}' && --d === 0) return k + 1;
  }
  return -1;
}

function skipWs(src, i) { while (i < src.length && /\s/.test(src[i])) i++; return i; }

// ---- 1. Toggle numbered / starred heading -----------------------------------------------------

const HEADINGS = 'part|chapter|section|subsection|subsubsection|paragraph|subparagraph';

export function toggleSectionStarEdit(src, pos) {
  const lineStart = src.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
  let lineEnd = src.indexOf('\n', pos);
  if (lineEnd < 0) lineEnd = src.length;
  const masked = maskIgnoredExtended(src);
  const names = HEADINGS.split('|');
  let best = null;
  for (let i = lineStart; i < lineEnd && best === null; i++) {
    if (masked[i] !== '\\' || (i > 0 && src[i - 1] === '\\')) continue;
    const name = names.find((n) => src.startsWith(n, i + 1) && !/[A-Za-z]/.test(src[i + 1 + n.length] || ''));
    if (!name) continue;
    let k = i + 1 + name.length;
    const starred = src[k] === '*';
    if (starred) k++;
    k = skipWs(src, k);
    if (src[k] === '[') {
      const c = src.indexOf(']', k);
      if (c < 0) continue;
      k = skipWs(src, c + 1);
    }
    if (src[k] !== '{') continue;
    best = { i, name, starred };
  }
  if (!best) return null;
  const starAt = best.i + 1 + best.name.length;
  if (best.starred) return { edit: { s: starAt, e: starAt + 1, t: '' }, starred: false, cmd: best.name };
  return { edit: { s: starAt, e: starAt, t: '*' }, starred: true, cmd: best.name };
}

// ---- 2. Table of contents ---------------------------------------------------------------------

export function findToc(app) {
  for (const [f, text] of app.files.entries()) {
    if (typeof text !== 'string' || !/\.tex$/i.test(f)) continue;
    const m = maskIgnoredExtended(text);
    const re = /\\tableofcontents(?![A-Za-z])/g;
    const hit = re.exec(m);
    if (hit) return { f, s: hit.index };
  }
  return null;
}

export function insertTocEdit(src) {
  const masked = maskIgnoredExtended(src);
  const bs = bodyStartOf(src);
  const nl = eolOf(src);
  const body = masked.slice(bs);
  let at = -1;
  const abs = /\\end\{abstract\}/.exec(body);
  const mt = /\\maketitle(?![A-Za-z])/.exec(body);
  if (abs) at = bs + abs.index + abs[0].length;
  else if (mt) at = bs + mt.index + mt[0].length;
  else if (preambleEnd(src) >= 0) at = bs;
  else at = 0;
  // put it on a line of its own after the anchor's line
  let lineEnd = src.indexOf('\n', at);
  if (lineEnd < 0) lineEnd = src.length;
  const rest = src.slice(at, lineEnd);
  if (rest.trim() === '') {
    const insAt = lineEnd < src.length ? lineEnd + 1 : lineEnd;
    const lead = lineEnd >= src.length && src.length && src[src.length - 1] !== '\n' ? nl : '';
    return { edit: { s: insAt, e: insAt, t: lead + '\\tableofcontents' + nl }, at: insAt + lead };
  }
  return { edit: { s: at, e: at, t: nl + '\\tableofcontents' }, at: at + nl.length };
}

// ---- 3. Roadmap paragraph ---------------------------------------------------------------------

export function topSections(src) {
  const masked = maskIgnoredExtended(src);
  const start = bodyStartOf(src);
  const out = [];
  const re = /\\section(\*)?/g;
  re.lastIndex = start;
  let n = 0;
  for (let m; (m = re.exec(masked));) {
    if (m.index < start) continue;
    let k = skipWs(src, m.index + m[0].length);
    if (src[k] === '[') {
      const c = src.indexOf(']', k);
      if (c < 0) continue;
      k = skipWs(src, c + 1);
    }
    if (src[k] !== '{') continue;
    const ge = groupEnd(src, k);
    if (ge < 0) continue;
    const starred = !!m[1];
    if (!starred) n++;
    let label = null;
    const after = skipWs(src, ge);
    const lm = /^\\label\s*\{([^{}]*)\}/.exec(src.slice(after, after + 200));
    if (lm) label = lm[1].trim();
    out.push({ title: src.slice(k + 1, ge - 1).trim(), starred, num: starred ? null : n, label, s: m.index });
    re.lastIndex = ge;
  }
  return out;
}

function cleanTitle(t) {
  return t.replace(/\\(?:textbf|textit|emph|textsc|textrm|textsf)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\\\/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function roadmapParagraph(src) {
  const secs = topSections(src).filter((s) => !s.starred);
  if (!secs.length) return { text: '', count: 0 };
  const use = /^introduction$/i.test(cleanTitle(secs[0].title)) ? secs.slice(1) : secs;
  if (!use.length) return { text: '', count: 0 };
  const parts = use.map((s) => {
    const ref = s.label && /^sec:/.test(s.label) ? 'Section~\\ref{' + s.label + '}' : 'Section~' + s.num;
    return ref + ' covers ' + cleanTitle(s.title) + '.';
  });
  return { text: 'The remainder of the paper is organized as follows. ' + parts.join(' '), count: use.length };
}
