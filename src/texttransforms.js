// Academic power text transforms (Power-user wave 10):
// 1. Math-, citation-, cross-ref-, footnote- and LaTeX-command-safe 4-way Cycle Case:
//    lowercase -> Title Case -> UPPERCASE -> Sentence case -> lowercase
// 2. Join / Unwrap Hard-Wrapped Lines (with safe de-hyphenation and comment preservation)
// Pure functions so both the editor and Node unit tests can run them directly.

// Environments whose entire body is math, code, or graphics and must never be case-transformed
const SKIP_ENVS = /^(?:equation|align|gather|multline|eqnarray|flalign|alignat|math|displaymath|verbatim|Verbatim|lstlisting|minted|tikzpicture|pgfpicture|tabular|array)\*?$/;

// Commands whose optional [...] and mandatory {...} arguments must be kept completely untouched
// (footnotes, endnotes, citations, cross-refs, labels, URLs, files, units, indices, preamble cmds)
const SKIP_ALL_ARGS = /^(?:footnote|footnotetext|endnote|marginpar|todo|cite[a-z]*|[a-z]*cite[a-z]*|nocite|ref|eqref|pageref|autoref|nameref|cref|Cref|vref|Vref|label|url|nolinkurl|path|input|include|includegraphics|bibliography|addbibresource|index|gls[a-z]*|Gls[a-z]*|acr[a-z]*|Acr[a-z]*|ac[slp]?|Ac[slp]?|SI|si|qty|unit|num|ang|ensuremath|verb|Verb|lstinline|mintinline|documentclass|usepackage|newtheorem|theoremstyle|newcommand|renewcommand|providecommand|DeclareMathOperator|setcounter|addtocounter|pagestyle|thispagestyle|color|definecolor|selectlanguage|hspace|vspace|rule|phantom|hphantom|vphantom|cline|cmidrule)\*?$/i;

// Commands with N leading non-prose mandatory {...} arguments before prose text
const SKIP_LEAD_ARGS = {
  href: 1,
  hyperlink: 1,
  textcolor: 1,
  colorbox: 1,
  fcolorbox: 2,
  foreignlanguage: 1,
  foreignquote: 1,
  textlang: 1,
  multicolumn: 2,
  multirow: 2,
  scalebox: 1,
  raisebox: 1,
  rotatebox: 1,
  resizebox: 2,
  parbox: 1,
  minipage: 1,
};

function skipSpaces(src, i, end) {
  while (i < end && (src[i] === ' ' || src[i] === '\t' || src[i] === '\r' || src[i] === '\n')) i++;
  return i;
}

function findMatchingClose(src, openIdx, end) {
  const open = src[openIdx];
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  for (let i = openIdx; i < end; i++) {
    const ch = src[i];
    if (ch === '\\') { i++; continue; }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return end;
}

function skipArgs(src, i, end, maxMandatory) {
  let k = i;
  let mand = 0;
  for (let guard = 0; guard < 12 && k < end; guard++) {
    const q = skipSpaces(src, k, end);
    if (q >= end) break;
    if (src[q] === '[') {
      k = findMatchingClose(src, q, end);
      continue;
    }
    if (src[q] === '{' && mand < maxMandatory) {
      k = findMatchingClose(src, q, end);
      mand++;
      continue;
    }
    break;
  }
  return k;
}

function skipMathSpan(src, i, end) {
  if (src[i] === '$') {
    const delim = src[i + 1] === '$' ? '$$' : '$';
    let k = i + delim.length;
    while (k < end) {
      if (src[k] === '\\') { k += 2; continue; }
      if (src.startsWith(delim, k)) return k + delim.length;
      k++;
    }
    return end;
  }
  const delim = src[i + 1] === '(' ? '\\)' : '\\]';
  let k = i + 2;
  while (k < end) {
    if (src.startsWith(delim, k)) return k + delim.length;
    if (src[k] === '\\') { k += 2; continue; }
    k++;
  }
  return end;
}

/**
 * Collect transformable prose character indices in src[a..b), skipping all math,
 * citations, cross-refs, labels, footnotes, comments, verbatim, and LaTeX commands.
 * Returns an array of { pos, ch, boundary } items.
 */
export function scanProseChars(src, a, b) {
  const end = Math.min(b, src.length);
  const out = [];
  let i = Math.max(0, a);

  while (i < end) {
    const c = src[i];

    // Comments: % to end of line
    if (c === '%') {
      const nl = src.indexOf('\n', i);
      i = nl < 0 || nl >= end ? end : nl + 1;
      continue;
    }

    // Inline or display math: $...$, $$...$$, \(...\), \[...\]
    if (c === '$' || (c === '\\' && (src[i + 1] === '(' || src[i + 1] === '['))) {
      i = skipMathSpan(src, i, end);
      continue;
    }

    // LaTeX commands
    if (c === '\\') {
      const m = /^\\([A-Za-z]+\*?|.)/s.exec(src.slice(i, Math.min(end, i + 64)));
      if (!m) { i++; continue; }
      const raw = m[1];
      const name = /^[A-Za-z]+/.test(raw) ? raw.replace(/\*$/, '') : null;
      let k = i + m[0].length;

      if (!name) {
        // Escaped character or \\ line break
        i = k;
        continue;
      }

      if (name === 'begin') {
        const em = /^\s*\{([^{}]{1,48})\}/.exec(src.slice(k, Math.min(end, k + 64)));
        if (em) {
          const envName = em[1];
          if (SKIP_ENVS.test(envName)) {
            const closeTag = '\\end{' + envName + '}';
            const z = src.indexOf(closeTag, k + em[0].length);
            i = z < 0 || z + closeTag.length > end ? end : z + closeTag.length;
            continue;
          }
          i = skipArgs(src, k + em[0].length, end, 0);
          continue;
        }
        i = k;
        continue;
      }

      if (name === 'end') {
        const em = /^\s*\{([^{}]{1,48})\}/.exec(src.slice(k, Math.min(end, k + 64)));
        i = em ? k + em[0].length : k;
        continue;
      }

      if (name === 'verb' || name === 'Verb' || name === 'lstinline') {
        let q = k;
        if (name === 'lstinline' && src[q] === '[') q = findMatchingClose(src, q, end);
        const delim = src[q];
        if (delim) {
          const z = src.indexOf(delim, q + 1);
          i = z < 0 || z + 1 > end ? end : z + 1;
          continue;
        }
        i = k;
        continue;
      }

      if (SKIP_ALL_ARGS.test(raw) || SKIP_ALL_ARGS.test(name)) {
        i = skipArgs(src, k, end, 4);
        continue;
      }

      if (Object.prototype.hasOwnProperty.call(SKIP_LEAD_ARGS, name)) {
        i = skipArgs(src, k, end, SKIP_LEAD_ARGS[name]);
        continue;
      }

      // Formatting or unknown command: skip optional [...] args, keep prose inside {...}
      i = skipArgs(src, k, end, 0);
      continue;
    }

    if (c === '{' || c === '}') {
      i++;
      continue;
    }

    out.push({ pos: i, ch: c });
    i++;
  }

  return out;
}

const IS_LETTER = /\p{L}/u;
const WORD_BREAK = /[\s\(\[\{"'`~\/\-–—]/;

function applyCaseMode(src, a, b, chars, mode) {
  if (!chars.length) return src.slice(a, b);
  const seg = src.slice(a, b).split('');
  let prevChar = a > 0 ? src[a - 1] : '';
  let sentenceStart = true;

  for (let idx = 0; idx < chars.length; idx++) {
    const item = chars[idx];
    const ch = item.ch;
    const rel = item.pos - a;

    // Detect if there was a skipped span or delimiter gap between previous prose char and this one
    if (idx > 0) {
      const prevPos = chars[idx - 1].pos;
      const between = src.slice(prevPos + 1, item.pos);
      if (/\n[ \t]*\n/.test(between)) sentenceStart = true;
      if (between.length > 0) prevChar = between[between.length - 1];
      else prevChar = chars[idx - 1].ch;
    }

    let nextCh = ch;
    if (IS_LETTER.test(ch)) {
      if (mode === 'lower') {
        nextCh = ch.toLocaleLowerCase();
      } else if (mode === 'upper') {
        nextCh = ch.toLocaleUpperCase();
      } else if (mode === 'title') {
        const atWordStart = idx === 0 || WORD_BREAK.test(prevChar) || prevChar === '{' || prevChar === '}' || prevChar === '';
        nextCh = atWordStart ? ch.toLocaleUpperCase() : ch.toLocaleLowerCase();
      } else if (mode === 'sentence') {
        nextCh = sentenceStart ? ch.toLocaleUpperCase() : ch.toLocaleLowerCase();
      }
      sentenceStart = false;
    } else if (ch === '.' || ch === '!' || ch === '?') {
      sentenceStart = true;
    } else if (!/[\s"'`\)\]\}]/.test(ch)) {
      sentenceStart = false;
    }

    seg[rel] = nextCh;
  }

  return seg.join('');
}

/**
 * Find the prose word around offset p when there is no selection.
 * Returns [s, e] or null if p is inside math, a command name, or non-word.
 */
export function proseWordAt(src, p) {
  if (p < 0 || p > src.length) return null;
  const isW = (c) => !!c && /[\p{L}\p{M}\p{N}'’-]/u.test(c);
  let s = p, e = p;
  if (!isW(src[s]) && s > 0 && isW(src[s - 1])) s--;
  while (s > 0 && isW(src[s - 1]) && p - s < 200) s--;
  while (e < src.length && isW(src[e]) && e - p < 200) e++;
  if (e <= s) return null;
  // Don't transform a LaTeX command name (\textbf)
  if (s > 0 && src[s - 1] === '\\') return null;
  // Verify the word is actually prose (not inside $...$, \cite{...}, \footnote{...}, etc.)
  const lineStart = Math.max(0, src.lastIndexOf('\n\n', s));
  const lineEnd = src.indexOf('\n\n', e);
  const blockEnd = lineEnd < 0 ? src.length : lineEnd;
  const prose = scanProseChars(src, lineStart, blockEnd);
  const inProse = prose.some((x) => x.pos >= s && x.pos < e && IS_LETTER.test(x.ch));
  return inProse ? [s, e] : null;
}

const CYCLE_ORDER = ['lower', 'title', 'upper', 'sentence'];

/**
 * Cycle case of src[a..b) (or word at caret if a === b) through:
 * lowercase -> Title Case -> UPPERCASE -> Sentence case -> lowercase
 * while preserving inline math, citations, cross-refs, footnotes, and LaTeX commands.
 * Returns { s, e, t, mode } or null if nothing can be transformed.
 */
export function cycleCaseAcademic(src, a, b) {
  let s = Math.min(a, b);
  let e = Math.max(a, b);
  if (s === e) {
    const w = proseWordAt(src, s);
    if (!w) return null;
    [s, e] = w;
  }

  const chars = scanProseChars(src, s, e);
  if (!chars.some((x) => IS_LETTER.test(x.ch))) return null;

  const current = src.slice(s, e);
  const forms = {};
  for (const m of CYCLE_ORDER) forms[m] = applyCaseMode(src, s, e, chars, m);

  // Determine current state in the 4-way cycle
  let curIdx = -1;
  if (current === forms.lower) curIdx = 0;
  else if (current === forms.title) curIdx = 1;
  else if (current === forms.upper) curIdx = 2;
  else if (current === forms.sentence) curIdx = 3;

  // Advance to the next mode that actually changes the text
  const startIdx = curIdx < 0 ? 0 : (curIdx + 1) % CYCLE_ORDER.length;
  for (let step = 0; step < CYCLE_ORDER.length; step++) {
    const mode = CYCLE_ORDER[(startIdx + step) % CYCLE_ORDER.length];
    if (forms[mode] !== current) {
      return { s, e, t: forms[mode], mode };
    }
  }
  return null;
}

// Check whether a line ends in an unescaped % comment
function hasUnescapedComment(line) {
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '\\') { i++; continue; }
    if (line[i] === '%') return true;
  }
  return false;
}

/**
 * Join / unwrap hard-wrapped lines and selected paragraphs in src[a..b) into a single
 * clean paragraph, safely de-hyphenating "word-\nnext" -> "wordnext" while preserving
 * en/em dashes (-- / ---), explicit \\ line breaks, and % comments.
 * Returns { s, e, t } or null if no change.
 */
export function unwrapHardLines(src, a, b) {
  const s = Math.max(0, Math.min(a, b));
  const e = Math.min(src.length, Math.max(a, b));
  if (e <= s) return null;
  const raw = src.slice(s, e);
  if (!/[\r\n]/.test(raw)) return null;

  const lines = raw.split(/\r?\n/);
  const out = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue; // collapse blank lines between selected paragraphs

    if (!out.length) {
      out.push(trimmed);
      continue;
    }

    const prev = out[out.length - 1];

    // If previous line had a % comment, we must keep a newline so we don't comment out the next line
    if (hasUnescapedComment(prev)) {
      out.push('\n' + trimmed);
      continue;
    }

    // Safe de-hyphenation: "econo-\nmetrics" -> "econometrics", but NEVER "--" or "---"
    const hyphenMatch = /([\p{L}])-$/u.exec(prev);
    const notDash = prev.length < 2 || prev[prev.length - 2] !== '-';
    if (hyphenMatch && notDash && /^[\p{Ll}]/u.test(trimmed)) {
      out[out.length - 1] = prev.slice(0, -1) + trimmed;
      continue;
    }

    out[out.length - 1] = prev + ' ' + trimmed;
  }

  const joined = out.join('');
  if (joined === raw) return null;
  return { s, e, t: joined };
}
