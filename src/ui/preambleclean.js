// Power-user UI/UX wave 25: Preamble Hygiene.
//   - Remove Unused Custom Macros in Preamble (single- and multi-line \newcommand,
//     \providecommand, \DeclareMathOperator, \DeclareMathOperator*; keeps transitively used macros)
//   - Copy Preamble to Clipboard

import { preambleEnd, groupEnd, stripComments, eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';

const DOC_BEGIN = '\\begin{document}';

function skipWs(s, i) {
  while (i < s.length && (s[i] === ' ' || s[i] === '\t' || s[i] === '\r' || s[i] === '\n')) i++;
  return i;
}

// Parse all \newcommand / \providecommand / \DeclareMathOperator definitions in preamble
export function parsePreambleMacros(src) {
  const pEnd = preambleEnd(src);
  if (pEnd < 0) return { noPreamble: true, macros: [], pEnd: -1 };

  const preRaw = src.slice(0, pEnd);
  const preClean = stripComments(preRaw);
  const macros = [];

  const defRe = /\\(newcommand|providecommand|DeclareMathOperator)\*?(?![A-Za-z@])/g;
  for (let m; (m = defRe.exec(preClean));) {
    const kind = m[1];
    const start = m.index;
    let p = skipWs(preClean, m.index + m[0].length);

    // 1. Parse macro name: either {\foo} or \foo
    let name = '';
    if (preClean[p] === '{') {
      const nameEnd = groupEnd(preClean, p, 200);
      if (nameEnd < 0) continue;
      name = preRaw.slice(p + 1, nameEnd - 1).trim();
      p = nameEnd;
    } else if (preClean[p] === '\\') {
      const nm = /^\\(?:[A-Za-z@]+|[^A-Za-z@\s])/.exec(preClean.slice(p));
      if (!nm) continue;
      name = nm[0];
      p += nm[0].length;
    } else {
      continue;
    }
    if (!/^\\(?:[A-Za-z@]+|[^A-Za-z@\s])$/.test(name)) continue;

    // 2. For \newcommand / \providecommand, skip optional [nargs] and optional [default]
    if (kind !== 'DeclareMathOperator') {
      for (let opt = 0; opt < 2; opt++) {
        const q = skipWs(preClean, p);
        if (preClean[q] === '[') {
          const oe = groupEnd(preClean, q, 4000);
          if (oe < 0) break;
          p = oe;
        } else {
          break;
        }
      }
    }

    // 3. Parse replacement body {...}
    p = skipWs(preClean, p);
    if (preClean[p] !== '{') continue;
    const bodyEnd = groupEnd(preClean, p, 40000);
    if (bodyEnd < 0) continue;

    const bodyClean = preClean.slice(p + 1, bodyEnd - 1);
    macros.push({
      name,
      kind,
      s: start,
      e: bodyEnd,
      bodyClean,
    });
    defRe.lastIndex = bodyEnd;
  }

  return { noPreamble: false, macros, pEnd };
}

function macroUsedIn(text, name) {
  if (!text || !name) return false;
  const escaped = name.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
  const isWord = /^\\[A-Za-z@]+$/.test(name);
  const re = new RegExp(escaped + (isWord ? '(?![A-Za-z@])' : ''), 'g');
  return re.test(text);
}

export function removeUnusedMacrosEdit(src) {
  const parsed = parsePreambleMacros(src);
  if (parsed.noPreamble) return { noPreamble: true, edits: [], removed: [] };
  const { macros, pEnd } = parsed;
  if (!macros.length) return { noPreamble: false, edits: [], removed: [] };

  // Build document body text (after \begin{document}, comments & verbatim stripped)
  const docTagEnd = Math.min(src.length, pEnd + DOC_BEGIN.length);
  const bodyMasked = maskIgnoredExtended(src.slice(docTagEnd));

  // Build non-macro preamble text (preamble with all candidate macro defs blanked out)
  const preClean = stripComments(src.slice(0, pEnd));
  const preChars = [...preClean];
  for (const mac of macros) {
    for (let i = mac.s; i < mac.e; i++) {
      if (preChars[i] !== '\n' && preChars[i] !== '\r') preChars[i] = ' ';
    }
  }
  const otherPreamble = preChars.join('');

  // Seed used set from document body and other preamble code
  const usedNames = new Set();
  for (const mac of macros) {
    if (macroUsedIn(bodyMasked, mac.name) || macroUsedIn(otherPreamble, mac.name)) {
      usedNames.add(mac.name);
    }
  }

  // Transitive closure: if a used macro's body references another macro, mark that macro used too
  let changed = true;
  while (changed) {
    changed = false;
    for (const mac of macros) {
      if (!usedNames.has(mac.name)) continue;
      for (const other of macros) {
        if (usedNames.has(other.name)) continue;
        if (macroUsedIn(mac.bodyClean, other.name)) {
          usedNames.add(other.name);
          changed = true;
        }
      }
    }
  }

  const unused = macros.filter((mac) => !usedNames.has(mac.name));
  if (!unused.length) return { noPreamble: false, edits: [], removed: [] };

  // Compute clean removal ranges (remove full lines when a macro owns its line(s))
  const eol = eolOf(src);
  let nextPre = src.slice(0, pEnd);
  for (let i = unused.length - 1; i >= 0; i--) {
    const mac = unused[i];
    const ls = nextPre.lastIndexOf('\n', mac.s - 1) + 1;
    const beforeOnLine = nextPre.slice(ls, mac.s);
    let le = nextPre.indexOf('\n', mac.e);
    if (le < 0) le = nextPre.length;
    const afterOnLine = nextPre.slice(mac.e, le).replace(/\r$/, '');
    const wholeLine = /^[ \t]*$/.test(beforeOnLine) && /^[ \t]*(%.*)?$/.test(afterOnLine);

    if (wholeLine) {
      const cutEnd = le < nextPre.length ? le + 1 : le;
      nextPre = nextPre.slice(0, ls) + nextPre.slice(cutEnd);
    } else {
      nextPre = nextPre.slice(0, mac.s) + nextPre.slice(mac.e);
    }
  }

  // Clean up any excess consecutive blank lines created by removal (collapse 3+ newlines to 2)
  const nlRe = new RegExp('(?:' + (eol === '\r\n' ? '\\r\\n' : '\\n') + '){3,}', 'g');
  nextPre = nextPre.replace(nlRe, eol + eol);

  const removedNames = [...new Set(unused.map((u) => u.name))];
  return {
    noPreamble: false,
    edits: [{ s: 0, e: pEnd, t: nextPre }],
    removed: removedNames,
  };
}

// ---- 3b. Copy Preamble to Clipboard ------------------------------------------------------------

export function extractPreamble(src) {
  if (!src) return null;
  const pEnd = preambleEnd(src);
  if (pEnd < 0) return null;
  const text = src.slice(0, pEnd).replace(/(?:\r?\n)+$/, '');
  if (!text) return null;
  const lines = text.split(/\r?\n/).length;
  return { text, lines };
}

export function writeClipboard(text, onDone) {
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch { /* ignore */ }
    if (onDone) onDone();
  };
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => { if (onDone) onDone(); }, fallback);
  } else {
    fallback();
  }
}
