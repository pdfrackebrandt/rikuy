// Power-user UI/UX wave 26: LaTeX Micro-Typography.
//   - Convert Straight Quotes to LaTeX Quotes (Document): "..." -> ``...''
//   - Normalize Ellipses & Dashes (Document): ... and the Unicode ellipsis -> \ldots, em dash -> ---, en dash -> --
//   - Fix Punctuation & Footnote Spacing (Document): stray spaces before \footnote and , . ; : ? !
// Each is one Undo step and reports its count (or "Already clean").

import { preambleEnd } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';

const DOC_BEGIN = '\\begin{document}';

function bodyStartOf(src) {
  const pEnd = preambleEnd(src);
  if (pEnd < 0) return 0;
  return Math.min(src.length, pEnd + DOC_BEGIN.length);
}

function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

const MATH_ENVS = ['equation', 'equation*', 'align', 'align*', 'alignat', 'alignat*', 'gather', 'gather*', 'multline', 'multline*', 'flalign', 'flalign*', 'eqnarray', 'eqnarray*', 'displaymath', 'math'];
const TABLE_ENVS = ['tabular', 'tabular*', 'tabularx', 'tabulary', 'longtable', 'array', 'supertabular', 'xltabular'];

// Comments and verbatim-like environments blanked (length kept), plus math and/or tables as asked.
function maskFor(src, o = {}) {
  const chars = [...maskIgnoredExtended(src)];
  const blank = (from, to) => { for (let i = from; i < to; i++) if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' '; };
  const envs = [...(o.math ? MATH_ENVS : []), ...(o.tables ? TABLE_ENVS : [])];
  const s0 = chars.join('');
  for (const env of envs) {
    const re = new RegExp('\\\\begin\\{' + escRe(env) + '\\}[\\s\\S]*?(?:\\\\end\\{' + escRe(env) + '\\}|$)', 'g');
    for (let m; (m = re.exec(s0));) blank(m.index, m.index + m[0].length);
  }
  if (o.math) {
    const s = chars.join('');
    for (const re of [/\\\[[\s\S]*?\\\]/g, /\\\([\s\S]*?\\\)/g, /(?<!\\)\$\$[\s\S]*?(?<!\\)\$\$/g, /(?<!\\)(?<!\$)\$(?!\$)(?:\\.|[^\$\\\n])*?(?<!\\)\$/g]) {
      for (let m; (m = re.exec(s));) blank(m.index, m.index + m[0].length);
    }
  }
  return chars.join('');
}

function sorted(reps) {
  reps.sort((a, b) => a.s - b.s);
  return { edits: reps.map((r) => ({ s: r.s, e: r.e, t: r.t })), count: reps.length };
}

// 1. Straight double quotes -> LaTeX quotes (pairs only)
export function fixLatexQuotesEdits(src) {
  if (!src) return { edits: [], count: 0 };
  const masked = maskFor(src, { math: true });
  const start = bodyStartOf(src);
  const reps = [];
  let open = -1;
  let count = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] !== '"' || masked[i] !== '"') continue;
    if (src[i - 1] === '\\') continue; // \"a umlaut, or an escaped quote
    if (src[i - 1] === '"' || src[i + 1] === '"') continue;
    if (src[i - 1] === "'" || src[i + 1] === "'") continue;
    if (open < 0) {
      const prev = i > start ? src[i - 1] : '\n';
      if (/[\s(\[{~]/.test(prev)) open = i;
      continue;
    }
    const next = i + 1 < src.length ? src[i + 1] : '\n';
    if (/[\s.,;:?!)'\]}\u2014\u2013-]/.test(next)) {
      reps.push({ s: open, e: open + 1, t: '``' });
      reps.push({ s: i, e: i + 1, t: "''" });
      count++;
      open = -1;
    }
  }
  reps.sort((a, b) => a.s - b.s);
  return { edits: reps.map((r) => ({ s: r.s, e: r.e, t: r.t })), count };
}

// 2. Ellipses and dashes
export function normalizeEllipsesDashesEdits(src) {
  if (!src) return { edits: [], count: 0 };
  const masked = maskFor(src);
  const start = bodyStartOf(src);
  const reps = [];
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (masked[i] !== ch) continue;
    if (ch === '\u2026') { reps.push({ s: i, e: i + 1, t: '\\ldots{}' }); continue; }
    if (ch === '\u2014') { reps.push({ s: i, e: i + 1, t: '---' }); continue; }
    if (ch === '\u2013') { reps.push({ s: i, e: i + 1, t: '--' }); continue; }
    if (ch === '.' && src[i + 1] === '.' && src[i + 2] === '.' && src[i - 1] !== '.' && src[i + 3] !== '.'
        && masked[i + 1] === '.' && masked[i + 2] === '.' && src[i - 1] !== '\\') {
      reps.push({ s: i, e: i + 3, t: '\\ldots{}' });
      i += 2;
    }
  }
  return sorted(reps);
}

// 3. Punctuation and footnote spacing
export function fixPunctuationSpacingEdits(src) {
  if (!src) return { edits: [], count: 0 };
  const masked = maskFor(src, { math: true, tables: true });
  const start = bodyStartOf(src);
  const reps = [];
  const re = /([^\s])([ \t]+)(?=\\footnote(?![A-Za-z])|[,.;:?!])/g;
  const body = masked.slice(start);
  for (let m; (m = re.exec(body));) {
    const s = start + m.index + 1;
    const e = s + m[2].length;
    const prev = src[s - 1];
    const after = src[e];
    if (prev === '\\') continue;
    if (after !== '\\') {
      const nx = e + 1 < src.length ? src[e + 1] : '\n';
      // punctuation ends a word: followed by whitespace, a line end, a closing bracket or a quote
      if (!/[\s)'"\]}\u2019\u201D]/.test(nx)) continue;
      if (/[:\/]/.test(prev)) continue;
    }
    reps.push({ s, e, t: '' });
  }
  return sorted(reps);
}
