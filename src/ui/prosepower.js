// Power-user UI/UX wave 31: Prose & Heading Ergonomics.
//   - Format Paragraph as One Sentence Per Line (Semantic Linefeeds)
//   - Join Paragraph Lines into Single Line
//   - Convert Enclosing Heading to Title Case

import { maskIgnored } from './refinspector.js';
import { scanEnvironments } from '../mathdelims.js';

const VERBATIM = new Set(['verbatim', 'verbatim*', 'lstlisting', 'minted', 'comment', 'Verbatim', 'alltt', 'filecontents', 'filecontents*']);
const MATH_ENVS = new Set(['equation', 'equation*', 'align', 'align*', 'alignat', 'alignat*', 'flalign', 'flalign*', 'gather', 'gather*',
  'multline', 'multline*', 'eqnarray', 'eqnarray*', 'displaymath', 'math', 'split', 'cases', 'array', 'tikzpicture', 'tabular', 'tabular*', 'tabularx', 'longtable']);

export function contextAt(src, pos) {
  const masked = maskIgnored(src);
  const doc = /\\begin\s*\{document\}/.exec(masked);
  const endDoc = /\\end\s*\{document\}/.exec(masked);
  if (doc && pos < doc.index + doc[0].length) return 'preamble';
  for (const env of scanEnvironments(src)) {
    if (env.beginStart <= pos && pos <= env.endEnd) {
      if (VERBATIM.has(env.name)) return 'verbatim';
    }
  }
  for (const env of scanEnvironments(src)) {
    if (env.beginEnd <= pos && pos <= env.endStart && MATH_ENVS.has(env.name)) return 'math';
  }
  // \[ ... \] and $$ ... $$
  for (const re of [/\\\[([\s\S]*?)\\\]/g, /\$\$([\s\S]*?)\$\$/g]) {
    for (let m; (m = re.exec(masked));) if (m.index <= pos && pos <= m.index + m[0].length) return 'math';
  }
  if (endDoc && pos > endDoc.index + endDoc[0].length) return 'after';
  return 'prose';
}

function eolOf(src) { return src.includes('\r\n') ? '\r\n' : '\n'; }

function isBoundaryLine(line) {
  const t = line.trim();
  if (!t) return true;
  if (t.startsWith('%')) return true;
  if (/^\\(begin|end)\s*\{/.test(t)) return true;
  if (/^\\(part|chapter|section|subsection|subsubsection|paragraph|subparagraph|title|maketitle|item|bibliography|printbibliography|input|include)\b/.test(t)) return true;
  if (/^\\[\[\]()]/.test(t)) return true;
  return false;
}

function lineStarts(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src[i] === '\n') starts.push(i + 1);
  return starts;
}

// The enclosing paragraph (or selection) as [s, e) over whole lines, trimmed of indentation.
export function proseRange(src, a, b) {
  if (b > a) {
    let s = a, e = b;
    while (s < e && /\s/.test(src[s])) s++;
    while (e > s && /\s/.test(src[e - 1])) e--;
    return e > s ? { s, e } : null;
  }
  const starts = lineStarts(src);
  const lines = src.split('\n').map((l) => l.replace(/\r$/, ''));
  let li = 0;
  for (let i = 0; i < starts.length; i++) if (starts[i] <= a) li = i;
  // caret on a boundary line: nothing to format (unless on the blank line right after a paragraph? no)
  if (isBoundaryLine(lines[li])) {
    // caret at the very end of a paragraph line? lines[li] holds the caret
    return null;
  }
  let top = li, bot = li;
  while (top > 0 && !isBoundaryLine(lines[top - 1])) top--;
  while (bot < lines.length - 1 && !isBoundaryLine(lines[bot + 1])) bot++;
  let s = starts[top];
  let e = bot + 1 < starts.length ? starts[bot + 1] - 1 : src.length;
  if (src[e - 1] === '\r') e--;
  while (s < e && /[ \t]/.test(src[s])) s++;
  while (e > s && /[ \t\r]/.test(src[e - 1])) e--;
  return e > s ? { s, e } : null;
}

// A map of positions that are inside comments or inline math of a text (comments: % to line end).
function protectMap(text) {
  const prot = new Uint8Array(text.length); // 1 = math, 2 = comment
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '\\') {
      if (text[i + 1] === '(' ) {
        const j = text.indexOf('\\)', i + 2);
        const end = j < 0 ? text.length : j + 2;
        prot.fill(1, i, end); i = end; continue;
      }
      if (text[i + 1] === '[') {
        const j = text.indexOf('\\]', i + 2);
        const end = j < 0 ? text.length : j + 2;
        prot.fill(1, i, end); i = end; continue;
      }
      i += 2; continue;
    }
    if (c === '$') {
      const dbl = text[i + 1] === '$';
      const close = dbl ? '$$' : '$';
      let j = i + close.length;
      while (j < text.length) {
        if (text[j] === '\\') { j += 2; continue; }
        if (text.startsWith(close, j)) break;
        if (!dbl && text[j] === '\n') break;
        j++;
      }
      const end = Math.min(text.length, j < text.length && text.startsWith(close, j) ? j + close.length : j);
      prot.fill(1, i, end); i = end; continue;
    }
    if (c === '%') {
      let j = text.indexOf('\n', i);
      if (j < 0) j = text.length;
      prot.fill(2, i, j); i = j; continue;
    }
    i++;
  }
  return prot;
}

const ABBR = new Set(['e.g', 'i.e', 'et al', 'fig', 'figs', 'eq', 'eqs', 'sec', 'secs', 'tab', 'dr', 'prof', 'mr', 'mrs', 'ms', 'vs', 'cf', 'no', 'nos',
  'vol', 'vols', 'pp', 'p', 'al', 'ch', 'chap', 'ed', 'eds', 'etc', 'approx', 'resp', 'st']);

// Split joined prose into sentences. Returns array of sentence strings.
export function splitSentences(text) {
  const prot = protectMap(text);
  const out = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (prot[i]) continue;
    if (c !== '.' && c !== '?' && c !== '!') continue;
    // consume a run of ?! and closing quotes/brackets
    let j = i;
    while (j + 1 < text.length && /[.?!]/.test(text[j + 1]) && !prot[j + 1]) j++;
    let k = j;
    while (k + 1 < text.length && /["'”’)\]}]/.test(text[k + 1]) && text[k + 1] !== '}') k++;
    const after = text[k + 1];
    if (after !== undefined && !/\s/.test(after)) { i = j; continue; }
    if (c === '.') {
      // ellipsis
      if (j > i) { /* "?!" mixes fine; "..." treat as end */ }
      const prev = text[i - 1];
      // decimals / numbered: 3.14 or "1." followed by digit
      if (/\d/.test(prev || '') && /\d/.test(text[i + 1] || '')) { continue; }
      // abbreviation or initial: word before the period
      let w = i;
      while (w > 0 && /[A-Za-z]/.test(text[w - 1])) w--;
      const word = text.slice(w, i);
      const before = w > 0 ? text[w - 1] : '';
      let isAbbr = false;
      if (word && /[A-Za-z]/.test(before) === false) {
        const lw = word.toLowerCase();
        if (word.length === 1 && /[A-Z]/.test(word)) isAbbr = true; // initial
        else if (ABBR.has(lw)) isAbbr = true;
        else if (/^(e\.g|i\.e)$/i.test(text.slice(Math.max(0, i - 3), i))) isAbbr = true;
        else if (/et$/i.test(text.slice(Math.max(0, w - 3), w - 1)) && lw === 'al') isAbbr = true;
      } else if (/^(e\.g|i\.e)$/i.test(text.slice(Math.max(0, i - 3), i)) && (i - 3 <= 0 || !/[A-Za-z]/.test(text[i - 4]))) isAbbr = true;
      if (isAbbr) {
        // an abbreviation directly before a capitalised word still ends? Keep standard: abbreviation never splits
        i = j; continue;
      }
    }
    // next sentence should start after whitespace; find it
    let n = k + 1;
    while (n < text.length && /[ \t]/.test(text[n])) n++;
    if (n >= text.length) { i = j; continue; }
    if (text[n] === '\n') {
      // explicit line break kept: don't split here, the newline already separates
      i = j; continue;
    }
    out.push(text.slice(start, k + 1));
    start = n;
    i = n - 1;
  }
  out.push(text.slice(start));
  return out.map((s) => s.trim()).filter(Boolean);
}

// Join soft line breaks of a paragraph: newline (+ surrounding spaces) -> one space, unless the
// line ends with \\ (explicit break) or a comment runs to the end of the line (keep the newline).
export function joinSoftBreaks(text, keepExplicit = true) {
  const prot = protectMap(text);
  let out = '';
  let i = 0;
  while (i < text.length) {
    if (text[i] === '\n') {
      // look back over spaces
      let b = out.length;
      while (b > 0 && /[ \t\r]/.test(out[b - 1])) b--;
      const explicit = keepExplicit && out.slice(Math.max(0, b - 2), b) === '\\\\' && out[b - 3] !== '\\';
      // comment on this line?
      let ls = i;
      while (ls > 0 && text[ls - 1] !== '\n') ls--;
      let hasComment = false;
      for (let q = ls; q < i; q++) if (prot[q] === 2) { hasComment = true; break; }
      let n = i + 1;
      while (n < text.length && /[ \t]/.test(text[n])) n++;
      if (explicit || hasComment) {
        out = out.slice(0, b) + (explicit ? '' : '') + '\n';
        if (hasComment && !explicit) { /* keep newline after comment */ }
      } else {
        out = out.slice(0, b) + ' ';
      }
      i = n;
      continue;
    }
    out += text[i];
    i++;
  }
  return out;
}

export function oneSentencePerLineEdit(src, a, b) {
  const ctx = contextAt(src, a);
  if (ctx !== 'prose') return { error: ctx };
  const r = proseRange(src, a, b);
  if (!r) return { error: 'no-paragraph' };
  const text = src.slice(r.s, r.e);
  const joined = joinSoftBreaks(text, true);
  // split, keeping explicit-break lines apart
  const parts = [];
  for (const seg of joined.split('\n')) {
    const t = seg.trim();
    if (!t) continue;
    parts.push(...splitSentences(t));
  }
  if (!parts.length) return { error: 'no-paragraph' };
  const eol = eolOf(src);
  // keep the indentation of the paragraph's first line
  const ls = src.lastIndexOf('\n', r.s - 1) + 1;
  const indent = (src.slice(ls, r.s).match(/^[ \t]*/) || [''])[0];
  const t = parts.join(eol + indent);
  if (t === text) return { error: 'unchanged', sentences: parts.length };
  return { edit: { s: r.s, e: r.e, t }, sentences: parts.length, caret: r.s + t.length };
}

export function unwrapParagraphLinesEdit(src, a, b) {
  const ctx = contextAt(src, a);
  if (ctx === 'verbatim') return { error: ctx };
  const r = proseRange(src, a, b);
  if (!r) return { error: 'no-paragraph' };
  const text = src.slice(r.s, r.e);
  const joined = joinSoftBreaks(text, true).split('\n').map((x) => x.trim()).filter(Boolean).join('\n');
  // restore \r\n if needed
  const t = eolOf(src) === '\r\n' ? joined.replace(/\n/g, '\r\n') : joined;
  if (t === text) return { error: 'unchanged' };
  return { edit: { s: r.s, e: r.e, t }, caret: r.s + t.length };
}

// ---- Title Case --------------------------------------------------------------------------------

const MINOR = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'of', 'in', 'on', 'to', 'at', 'by', 'with', 'from', 'as', 'into', 'over', 'per']);

const HEAD_RE = /\\(part|chapter|section|subsection|subsubsection|paragraph|title)\*?\s*(?:\[[^\]]*\]\s*)?\{/g;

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

export function headingAt(src, caret) {
  const masked = maskIgnored(src);
  HEAD_RE.lastIndex = 0;
  let best = null;
  for (let m; (m = HEAD_RE.exec(masked));) {
    const open = m.index + m[0].length - 1;
    const close = matchBrace(src, open);
    if (close < 0) continue;
    if (m.index <= caret && caret <= close + 1) {
      if (!best || m.index > best.s) best = { s: open + 1, e: close, name: m[1] };
    }
  }
  return best;
}

function capWord(w) {
  // uppercase the first letter; keep the rest (so acronyms/mixed case survive), lower-case nothing
  const i = w.search(/[A-Za-z]/);
  if (i < 0) return w;
  return w.slice(0, i) + w[i].toUpperCase() + w.slice(i + 1);
}

function lowerWord(w) {
  const i = w.search(/[A-Za-z]/);
  if (i < 0) return w;
  // acronym (all caps) stays
  const letters = w.replace(/[^A-Za-z]/g, '');
  if (letters.length > 1 && letters === letters.toUpperCase()) return w;
  return w.slice(0, i) + w[i].toLowerCase() + w.slice(i + 1);
}

// Tokenize title into units: words, protected groups, commands, math.
function tokenizeTitle(t) {
  const toks = [];
  let i = 0;
  while (i < t.length) {
    const c = t[i];
    if (/\s/.test(c)) { let j = i; while (j < t.length && /\s/.test(t[j])) j++; toks.push({ kind: 'space', text: t.slice(i, j) }); i = j; continue; }
    if (c === '$' || (c === '\\' && (t[i + 1] === '(' || t[i + 1] === '['))) {
      let end;
      if (c === '$') {
        const close = t[i + 1] === '$' ? '$$' : '$';
        let j = i + close.length;
        while (j < t.length && !t.startsWith(close, j)) { if (t[j] === '\\') j++; j++; }
        end = Math.min(t.length, j + close.length);
      } else {
        const close = t[i + 1] === '(' ? '\\)' : '\\]';
        const j = t.indexOf(close, i + 2);
        end = j < 0 ? t.length : j + 2;
      }
      toks.push({ kind: 'prot', text: t.slice(i, end) }); i = end; continue;
    }
    if (c === '{') {
      const close = matchBrace(t, i);
      const end = close < 0 ? t.length : close + 1;
      toks.push({ kind: 'prot', text: t.slice(i, end) }); i = end; continue;
    }
    if (c === '\\') {
      let j = i + 1;
      if (j < t.length && /[A-Za-z]/.test(t[j])) { while (j < t.length && /[A-Za-z]/.test(t[j])) j++; if (t[j] === '*') j++; }
      else j++;
      // following optional/required args belong to the command: protect them
      let k = j;
      for (;;) {
        if (t[k] === '[') { const q = t.indexOf(']', k); if (q < 0) break; k = q + 1; continue; }
        if (t[k] === '{') { const q = matchBrace(t, k); if (q < 0) break; k = q + 1; continue; }
        break;
      }
      toks.push({ kind: 'cmd', text: t.slice(i, k) }); i = k; continue;
    }
    let j = i;
    while (j < t.length && !/[\s{}$]/.test(t[j]) && !(t[j] === '\\' )) j++;
    if (j === i) j++;
    toks.push({ kind: 'word', text: t.slice(i, j) }); i = j;
  }
  return toks;
}

export function titleCase(t) {
  const toks = tokenizeTitle(t);
  const units = toks.filter((x) => x.kind !== 'space');
  let out = '';
  let ui = -1;
  let forceCap = true; // first word
  for (const tok of toks) {
    if (tok.kind === 'space') { out += tok.text; continue; }
    ui++;
    const isLast = ui === units.length - 1;
    if (tok.kind === 'prot' || tok.kind === 'cmd') {
      out += tok.text;
      forceCap = /[:—]$/.test(tok.text) || /--$/.test(tok.text);
      continue;
    }
    // word: may contain hyphens
    const w = tok.text;
    const lead = w.match(/^[^A-Za-z\\]*/)[0];
    const core = w.slice(lead.length);
    const startsCap = forceCap || isLast || /^["'“‘(\[]/.test(lead);
    if (!core) { out += w; }
    else {
      const parts = core.split('-');
      const newParts = parts.map((p, pi) => {
        const bare = p.replace(/[^A-Za-z]/g, '').toLowerCase();
        if (!bare) return p;
        const minor = MINOR.has(bare);
        if (pi === 0) {
          if (startsCap) return capWord(p);
          return minor ? lowerWord(p) : capWord(p);
        }
        return minor ? lowerWord(p) : capWord(p);
      });
      out += lead + newParts.join('-');
    }
    forceCap = /[:—]$/.test(w) || /--$/.test(w);
  }
  return out;
}

export function titleCaseHeadingEdit(src, a, b) {
  let r = null;
  if (b > a) r = { s: a, e: b };
  else r = headingAt(src, a);
  if (!r) return { error: 'no-heading' };
  const text = src.slice(r.s, r.e);
  if (!text.trim()) return { error: 'no-heading' };
  const t = titleCase(text);
  if (t === text) return { error: 'unchanged' };
  return { edit: { s: r.s, e: r.e, t }, sel: b > a ? { a: r.s, b: r.s + t.length } : null, caret: r.e + (t.length - text.length) };
}
