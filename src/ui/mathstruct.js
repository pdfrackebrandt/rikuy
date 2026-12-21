// Power-user UI/UX wave 33: Math & Display Equation Power.
//   1. Split Math Row at Caret (align / gather / multline / equation)
//   2. Toggle \nonumber on Current Math Row
//   3. Toggle Inline Math / Display Equation at Caret
// Pure source scanners & edit builders; every command commits in one Undo step.

import { maskComments, scanEnvironments } from '../mathdelims.js';
import { maskIgnored } from './refinspector.js';
import { eolOf } from '../preamble.js';

const MULTI_SPLIT_ENVS = new Set([
  'align', 'align*', 'gather', 'gather*', 'multline', 'multline*',
  'flalign', 'flalign*', 'alignat', 'alignat*',
]);
const ALIGN_LIKE_ENVS = new Set(['align', 'align*', 'flalign', 'flalign*', 'alignat', 'alignat*']);
const EQUATION_ENVS = new Set(['equation', 'equation*']);
const NUMBERED_MULTI_ENVS = new Set(['align', 'gather', 'eqnarray', 'flalign', 'alignat']);
const STARRED_MULTI_ENVS = new Set(['align*', 'gather*', 'eqnarray*', 'flalign*', 'alignat*', 'multline*']);

function isEscaped(s, i) {
  let bs = 0;
  for (let k = i - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

function findInnermostEnv(src, pos, predicate) {
  const envs = scanEnvironments(src);
  let best = null;
  let bestSpan = Infinity;
  for (const env of envs) {
    if (!predicate(env)) continue;
    if (env.beginEnd <= pos && pos <= env.endStart) {
      const span = env.endEnd - env.beginStart;
      if (span < bestSpan) { bestSpan = span; best = env; }
    }
  }
  return best;
}

// Find top-level \\ row breaks inside [bodyStart, bodyEnd), ignoring comments,
// nested {...} groups, and nested \begin{...}...\end{...} environments.
// Returns [{ s, e }] where s is the first \ of \\ and e is right after \\*?[dim].
export function scanTopLevelRowBreaks(src, bodyStart, bodyEnd) {
  const masked = maskComments(src);
  const breaks = [];
  let braceDepth = 0;
  let envDepth = 0;
  let i = bodyStart;
  while (i < bodyEnd) {
    const ch = masked[i];
    if (ch === '\\') {
      if (i + 1 < bodyEnd && masked[i + 1] === '\\') {
        if (braceDepth === 0 && envDepth === 0) {
          let e = i + 2;
          if (e < bodyEnd && masked[e] === '*') e++;
          let j = e;
          while (j < bodyEnd && (masked[j] === ' ' || masked[j] === '\t')) j++;
          if (j < bodyEnd && masked[j] === '[') {
            const close = masked.indexOf(']', j + 1);
            if (close > j && close < bodyEnd) e = close + 1;
          }
          breaks.push({ s: i, e });
          i = e;
          continue;
        }
        i += 2;
        continue;
      }
      // Check \begin{...} / \end{...}
      const rest = masked.slice(i, bodyEnd);
      const bm = /^\\(begin|end)\s*\{[A-Za-z0-9*]+\}/.exec(rest);
      if (bm) {
        if (bm[1] === 'begin') envDepth++;
        else if (envDepth > 0) envDepth--;
        i += bm[0].length;
        continue;
      }
      i += 2;
      continue;
    }
    if (ch === '{') braceDepth++;
    else if (ch === '}' && braceDepth > 0) braceDepth--;
    i++;
  }
  return breaks;
}

// ---- 1. Split Math Row at Caret ----------------------------------------------------------------

export function splitMathRowEdits(src, pos) {
  const eol = eolOf(src);
  const masked = maskComments(src);

  const env = findInnermostEnv(src, pos, (e) => MULTI_SPLIT_ENVS.has(e.name) || EQUATION_ENVS.has(e.name));
  if (!env) {
    return { why: 'Place the caret inside an align, gather, multline, or equation environment.' };
  }

  // Compute indentation of the current line
  const lineStart = src.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
  const lineEndRaw = src.indexOf('\n', pos);
  const lineEnd = lineEndRaw < 0 ? src.length : lineEndRaw;
  const indentMatch = /^[ \t]*/.exec(src.slice(lineStart, lineEnd));
  const lineIndent = indentMatch ? indentMatch[0] : '';

  // For single-line equation/align where \begin{...} is on the same line as pos, use base indent + 2 spaces
  const beginLineStart = src.lastIndexOf('\n', Math.max(0, env.beginStart - 1)) + 1;
  const baseIndent = (/^[ \t]*/.exec(src.slice(beginLineStart, env.beginStart)) || [''])[0];
  const onBeginLine = lineStart <= env.beginStart && env.beginStart < lineEnd;
  const rowIndent = onBeginLine ? baseIndent + '  ' : lineIndent;

  // Trim horizontal spaces directly around caret so we don't produce trailing spaces before \\
  let leftEnd = pos;
  while (leftEnd > env.beginEnd && (src[leftEnd - 1] === ' ' || src[leftEnd - 1] === '\t')) leftEnd--;
  let rightStart = pos;
  while (rightStart < env.endStart && (src[rightStart] === ' ' || src[rightStart] === '\t')) rightStart++;

  if (MULTI_SPLIT_ENVS.has(env.name)) {
    const lineMasked = masked.slice(Math.max(lineStart, env.beginEnd), Math.min(lineEnd, env.endStart));
    let hasAmp = false;
    if (ALIGN_LIKE_ENVS.has(env.name)) {
      for (let k = 0; k < lineMasked.length; k++) {
        if (lineMasked[k] === '&' && !isEscaped(lineMasked, k)) { hasAmp = true; break; }
      }
    }
    const insert = ' \\\\' + eol + rowIndent + (hasAmp ? '& ' : '');
    const edits = [{ s: leftEnd, e: rightStart, t: insert }];
    return {
      edits,
      caretPos: leftEnd + insert.length,
      needsAmsmath: false,
      upgraded: false,
      envName: env.name,
    };
  }

  // Plain equation / equation* -> upgrade to align / align* and split at caret
  const targetEnv = env.name === 'equation*' ? 'align*' : 'align';
  const insert = ' \\\\' + eol + rowIndent;
  const edits = [
    { s: env.nameStart, e: env.nameEnd, t: targetEnv },
    { s: leftEnd, e: rightStart, t: insert },
    { s: env.endNameStart, e: env.endNameEnd, t: targetEnv },
  ];
  const nameDelta = targetEnv.length - (env.nameEnd - env.nameStart);
  return {
    edits,
    caretPos: leftEnd + nameDelta + insert.length,
    needsAmsmath: true,
    upgraded: true,
    envName: targetEnv,
  };
}

// ---- 2. Toggle \nonumber on Current Math Row ---------------------------------------------------

export function toggleEquationNumberRowEdits(src, pos) {
  const env = findInnermostEnv(src, pos, (e) => NUMBERED_MULTI_ENVS.has(e.name) || STARRED_MULTI_ENVS.has(e.name));
  if (!env) {
    return { why: 'Place the caret inside a numbered multi-line math environment (align, gather, eqnarray, flalign, alignat).' };
  }
  if (STARRED_MULTI_ENVS.has(env.name)) {
    return { why: env.name + ' is already unnumbered; use a numbered environment like align or gather.' };
  }

  const breaks = scanTopLevelRowBreaks(src, env.beginEnd, env.endStart);
  // Build row spans: [{ s, e, breakStart }] where [s, e) is row content before \\ (or before \end)
  const rows = [];
  let cursor = env.beginEnd;
  for (const br of breaks) {
    rows.push({ s: cursor, e: br.s, breakStart: br.s, breakEnd: br.e });
    cursor = br.e;
  }
  rows.push({ s: cursor, e: env.endStart, breakStart: null, breakEnd: null });

  let row = rows[rows.length - 1];
  for (const r of rows) {
    const upper = r.breakEnd != null ? r.breakEnd : r.e;
    if (pos >= r.s && pos <= upper) { row = r; break; }
  }

  // Scan the row for top-level \nonumber or \notag (outside comments and nested groups/envs)
  const masked = maskComments(src);
  const rowMasked = masked.slice(row.s, row.e);
  const nonumRe = /\\(nonumber|notag)(?![A-Za-z@])/g;
  let found = null;
  for (let m; (m = nonumRe.exec(rowMasked));) {
    if (isEscaped(rowMasked, m.index)) continue;
    found = { s: row.s + m.index, e: row.s + m.index + m[0].length, cmd: m[1] };
    break;
  }

  if (found) {
    let delS = found.s;
    let delE = found.e;
    // Remove one adjacent space so we don't leave double spaces or dangling space before \\
    if (delS > row.s && (src[delS - 1] === ' ' || src[delS - 1] === '\t')) {
      delS--;
    } else if (delE < row.e && (src[delE] === ' ' || src[delE] === '\t')) {
      delE++;
    }
    return {
      action: 'removed',
      edits: [{ s: delS, e: delE, t: '' }],
      envName: env.name,
    };
  }

  // Insert \nonumber right before \\ (or at end of content on final row before trailing whitespace/comments)
  let insAt = row.e;
  // Walk backwards over masked whitespace & comments (masked turns comments into spaces!)
  while (insAt > row.s && /\s/.test(masked[insAt - 1])) insAt--;
  const needSpace = insAt > row.s && !/\s/.test(src[insAt - 1]);
  const text = (needSpace ? ' ' : '') + '\\nonumber';
  return {
    action: 'added',
    edits: [{ s: insAt, e: insAt, t: text }],
    envName: env.name,
  };
}

// ---- 3. Toggle Inline Math / Display Equation at Caret -----------------------------------------

// Scan inline $...$ and \(...\) and display \[...\] spans in src (outside comments/verbatim).
function scanMathSpans(src) {
  const masked = maskIgnored(src);
  const inline = [];
  const bracketDisplay = [];
  const n = masked.length;
  let i = 0;
  while (i < n) {
    if (masked[i] === '\\' && !isEscaped(masked, i)) {
      const next = masked[i + 1];
      if (next === '(') {
        let j = i + 2;
        while (j < n) {
          if (masked[j] === '\\' && masked[j + 1] === ')' && !isEscaped(masked, j)) {
            inline.push({ kind: 'paren', s: i, e: j + 2, bodyS: i + 2, bodyE: j });
            i = j + 2;
            break;
          }
          j++;
        }
        if (j >= n) i += 2;
        continue;
      }
      if (next === '[') {
        let j = i + 2;
        while (j < n) {
          if (masked[j] === '\\' && masked[j + 1] === ']' && !isEscaped(masked, j)) {
            bracketDisplay.push({ kind: 'bracket', s: i, e: j + 2, bodyS: i + 2, bodyE: j });
            i = j + 2;
            break;
          }
          j++;
        }
        if (j >= n) i += 2;
        continue;
      }
      i += 2;
      continue;
    }
    if (masked[i] === '$' && !isEscaped(masked, i)) {
      if (masked[i + 1] === '$') {
        // Skip $$...$$ display math
        let j = i + 2;
        while (j < n) {
          if (masked[j] === '$' && masked[j + 1] === '$' && !isEscaped(masked, j)) { j += 2; break; }
          j++;
        }
        i = j;
        continue;
      }
      // Single $...$ inline math (cannot cross blank line)
      let j = i + 1;
      let closed = -1;
      while (j < n) {
        if (masked[j] === '\n' && masked[j + 1] === '\n') break;
        if (masked[j] === '$' && !isEscaped(masked, j) && masked[j + 1] !== '$') { closed = j; break; }
        j++;
      }
      if (closed > i + 1) {
        inline.push({ kind: 'dollar', s: i, e: closed + 1, bodyS: i + 1, bodyE: closed });
        i = closed + 1;
        continue;
      }
    }
    i++;
  }
  return { inline, bracketDisplay };
}

export function toggleInlineDisplayMathEdits(src, pos) {
  const eol = eolOf(src);

  // 1. Check if caret is inside equation / equation*
  const eqEnv = findInnermostEnv(src, pos, (e) => EQUATION_ENVS.has(e.name));
  if (eqEnv) {
    return demoteDisplayToInline(src, eqEnv.beginStart, eqEnv.endEnd, eqEnv.beginEnd, eqEnv.endStart);
  }

  // 2. Scan inline math and \[...\]
  const { inline, bracketDisplay } = scanMathSpans(src);

  const disp = bracketDisplay.find((d) => pos >= d.s && pos <= d.e);
  if (disp) {
    return demoteDisplayToInline(src, disp.s, disp.e, disp.bodyS, disp.bodyE);
  }

  const inl = inline.find((d) => pos >= d.s && pos <= d.e);
  if (inl) {
    const inner = src.slice(inl.bodyS, inl.bodyE).trim();
    if (!inner) return { why: 'Inline math expression is empty.' };

    // Determine indentation & surrounding line content
    const lineStart = src.lastIndexOf('\n', Math.max(0, inl.s - 1)) + 1;
    const lineEndRaw = src.indexOf('\n', inl.e);
    const lineEnd = lineEndRaw < 0 ? src.length : lineEndRaw;
    const indent = (/^[ \t]*/.exec(src.slice(lineStart, inl.s)) || [''])[0];
    const hasBefore = /\S/.test(src.slice(lineStart, inl.s));
    const hasAfter = /\S/.test(src.slice(inl.e, lineEnd));

    let repS = inl.s;
    let repE = inl.e;
    if (hasBefore) {
      while (repS > lineStart && (src[repS - 1] === ' ' || src[repS - 1] === '\t')) repS--;
    }
    if (hasAfter) {
      while (repE < lineEnd && (src[repE] === ' ' || src[repE] === '\t')) repE++;
    }

    const prefix = hasBefore ? eol + indent : '';
    const suffix = hasAfter ? eol + indent : '';
    const block = prefix + '\\begin{equation}' + eol + indent + '  ' + inner + eol + indent + '\\end{equation}' + suffix;
    const caretPos = repS + prefix.length + ('\\begin{equation}' + eol + indent + '  ').length;
    return {
      action: 'to-display',
      edits: [{ s: repS, e: repE, t: block }],
      caretPos,
    };
  }

  return { why: 'Place the caret inside inline math ($...$ or \\(...\\)) or a single-line equation / \\[...\\] block.' };
}

function demoteDisplayToInline(src, outerS, outerE, bodyS, bodyE) {
  const breaks = scanTopLevelRowBreaks(src, bodyS, bodyE);
  if (breaks.length > 0) {
    return { why: 'Cannot demote a multi-line display equation to inline math.' };
  }

  const rawBody = src.slice(bodyS, bodyE);
  const maskedBody = maskComments(rawBody);

  // Check for \label{...}
  const labelRe = /\\label\s*\{([^{}]*)\}/g;
  let nonEmptyLabel = null;
  const emptyLabelSpans = [];
  for (let m; (m = labelRe.exec(maskedBody));) {
    if (isEscaped(maskedBody, m.index)) continue;
    const key = m[1].trim();
    if (key) { nonEmptyLabel = key; break; }
    emptyLabelSpans.push({ s: m.index, e: m.index + m[0].length });
  }
  if (nonEmptyLabel) {
    return { why: 'Display equation has \\label{' + nonEmptyLabel + '}; remove or move the label before demoting to inline math.' };
  }

  // Strip any empty \label{} and collapse internal newlines/whitespace to clean inline math
  let cleaned = rawBody;
  for (let k = emptyLabelSpans.length - 1; k >= 0; k--) {
    const sp = emptyLabelSpans[k];
    cleaned = cleaned.slice(0, sp.s) + cleaned.slice(sp.e);
  }
  // If comments exist inside display body, keep them out of inline math? Refuse if non-empty comment would swallow closing $
  if (/(^|[^\\])%/.test(cleaned)) {
    return { why: 'Display equation contains a % comment; remove the comment before demoting to inline math.' };
  }
  const inner = cleaned.replace(/\s*\r?\n\s*/g, ' ').trim();
  if (!inner) {
    return { why: 'Display equation is empty.' };
  }

  const replacement = '$' + inner + '$';
  return {
    action: 'to-inline',
    edits: [{ s: outerS, e: outerE, t: replacement }],
    caretPos: outerS + 1,
  };
}
