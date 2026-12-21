// Power-user UI/UX wave 35: List & Section Productivity (Tell Me only).
//   - Cycle Enclosing List Environment (itemize -> enumerate -> description -> itemize)
//   - Convert Selected Lines to itemize List
//   - Insert \appendix Divider & First Appendix Section

import { maskIgnored } from './refinspector.js';

export const LIST_CYCLE = ['itemize', 'enumerate', 'description'];

// Scan matched itemize/enumerate/description environments (accurate for nested lists).
export function scanListEnvs(src) {
  const masked = maskIgnored(src);
  const re = /\\(begin|end)\s*\{(itemize|enumerate|description)\}/g;
  const stack = [];
  const pairs = [];
  for (let m; (m = re.exec(masked));) {
    const kind = m[1];
    const env = m[2];
    const nameStart = m.index + m[0].lastIndexOf(env);
    const nameEnd = nameStart + env.length;
    if (kind === 'begin') {
      stack.push({ env, start: m.index, beginNameStart: nameStart, beginNameEnd: nameEnd });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].env === env) {
          const open = stack.splice(i, 1)[0];
          pairs.push({
            env,
            start: open.start,
            end: m.index + m[0].length,
            beginNameStart: open.beginNameStart,
            beginNameEnd: open.beginNameEnd,
            endNameStart: nameStart,
            endNameEnd: nameEnd,
          });
          break;
        }
      }
    }
  }
  return pairs;
}

// 1. Cycle Enclosing List Environment (itemize -> enumerate -> description)
export function cycleEnclosingListEnvEdit(src, a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const lists = scanListEnvs(src);
  let best = null;
  for (const lst of lists) {
    if (lst.start <= lo && hi <= lst.end) {
      if (!best || (lst.end - lst.start) < (best.end - best.start)) best = lst;
    }
  }
  if (!best) {
    return { error: 'Place the caret inside an itemize, enumerate, or description list first.' };
  }
  const idx = LIST_CYCLE.indexOf(best.env);
  const nextEnv = LIST_CYCLE[(idx + 1) % LIST_CYCLE.length];
  return {
    edits: [
      { s: best.beginNameStart, e: best.beginNameEnd, t: nextEnv },
      { s: best.endNameStart, e: best.endNameEnd, t: nextEnv },
    ],
    oldEnv: best.env,
    nextEnv,
    caret: lo <= best.beginNameEnd
      ? best.beginNameStart + nextEnv.length
      : lo + (nextEnv.length - best.env.length),
  };
}

// Strip common markdown/unicode/numeric bullet prefixes from a line.
function stripListPrefix(line) {
  return line
    .trim()
    .replace(/^\\item\b\s*/, '')
    .replace(/^(?:[-*\u2022\u2013\u2014]\s+|\(?\d+[.)]\s+)/, '')
    .trim();
}

// 2. Convert Selected Lines to itemize List
export function convertSelectionToItemizeEdit(src, a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi <= lo) {
    return { error: 'Select one or more lines to convert into an itemize list.' };
  }
  const raw = src.slice(lo, hi);
  const rawLines = raw.split(/\r?\n/);
  const nonEmpty = rawLines.filter((l) => l.trim().length > 0);
  if (!nonEmpty.length) {
    return { error: 'Selection contains no non-empty lines to convert.' };
  }

  // Preserve base indentation of the line where selection begins
  const lineStart = src.lastIndexOf('\n', lo - 1) + 1;
  const linePrefix = src.slice(lineStart, lo);
  const baseIndent = /^[ \t]*$/.test(linePrefix) ? linePrefix : '';
  const itemIndent = baseIndent + '  ';

  const items = nonEmpty.map((l) => itemIndent + '\\item ' + stripListPrefix(l));
  const out = '\\begin{itemize}\n' + items.join('\n') + '\n' + baseIndent + '\\end{itemize}';
  return {
    edits: [{ s: lo, e: hi, t: out }],
    count: items.length,
    caret: lo + out.length,
  };
}

// 3. Insert \appendix Divider & First Appendix Section
export function insertAppendixSectionBlockEdit(src, a, b) {
  const masked = maskIgnored(src);
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);

  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  const bodyStart = beginDoc ? beginDoc.index + beginDoc[0].length : 0;

  const appMatch = /\\appendix(?![a-zA-Z])/.exec(masked.slice(bodyStart));
  const hasAppendix = !!appMatch;
  const appendixPos = appMatch ? bodyStart + appMatch.index : -1;

  // Find anchor before \bibliography / \printbibliography / \end{document}
  const bodyTail = masked.slice(bodyStart);
  const bibMatch = /\\(?:bibliography\s*\{|printbibliography(?![a-zA-Z]))/.exec(bodyTail);
  const endDocMatch = /\\end\s*\{document\}/.exec(bodyTail);

  let anchor = src.length;
  if (bibMatch) anchor = bodyStart + bibMatch.index;
  else if (endDocMatch) anchor = bodyStart + endDocMatch.index;

  const endDocPos = endDocMatch ? bodyStart + endDocMatch.index : src.length;

  // Pick a unique label if app:extra already exists
  let label = 'app:extra';
  if (masked.includes('\\label{app:extra}')) {
    let n = 2;
    while (masked.includes('\\label{app:extra-' + n + '}')) n++;
    label = 'app:extra-' + n;
  }

  let insertStart;
  let insertEnd;
  let placedAt;
  if (hasAppendix && lo > appendixPos && hi <= endDocPos) {
    insertStart = lo;
    insertEnd = hi;
    placedAt = 'caret';
  } else {
    insertStart = anchor;
    insertEnd = anchor;
    placedAt = bibMatch ? 'before-bibliography' : (endDocMatch ? 'before-end-document' : 'end-of-file');
  }

  const lines = [];
  if (!hasAppendix) lines.push('\\appendix');
  lines.push('\\section{Additional Proofs and Results}\\label{' + label + '}');
  const core = lines.join('\n');

  const before = src.slice(0, insertStart);
  const after = src.slice(insertEnd);
  const prefix = before.length === 0 ? '' : (before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n');
  const suffix = after.length === 0 ? '\n' : (after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n');
  const text = prefix + core + suffix;

  return {
    edits: [{ s: insertStart, e: insertEnd, t: text }],
    addedAppendix: !hasAppendix,
    label,
    placedAt,
    caret: insertStart + prefix.length + core.length,
  };
}
