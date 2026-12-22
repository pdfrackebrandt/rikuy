// Power-user UI/UX wave 51: Math Delimiters, Fractions & Piecewise Cases (Tell Me only).
//   - Toggle Innermost Auto-Sized \left...\right Delimiters (inside math mode)
//   - Cycle Fraction Style (\frac -> \dfrac -> \tfrac -> \frac, ensuring amsmath)
//   - Insert Piecewise cases Environment (wrapping in \[ ... \] outside math, ensuring amsmath)
// Every document mutation is one atomic Undo step.

import { stripComments, groupEnd, usePackages, eolOf } from '../preamble.js';

const MATH_ENVS = new Set([
  'equation', 'equation*', 'align', 'align*', 'alignat', 'alignat*',
  'gather', 'gather*', 'multline', 'multline*', 'flalign', 'flalign*',
  'eqnarray', 'eqnarray*', 'math', 'displaymath',
]);

function isEscaped(src, i) {
  let bs = 0;
  for (let k = i - 1; k >= 0 && src[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

// Find all math regions [s, e] (content span inside delimiters) in masked source.
export function findMathSpans(src) {
  const masked = stripComments(src);
  const spans = [];
  const n = masked.length;

  // 1. Math environments
  const envRe = /\\(begin|end)\s*\{([A-Za-z*]+)\}/g;
  const stack = [];
  let m;
  while ((m = envRe.exec(masked))) {
    const kind = m[1], name = m[2];
    if (!MATH_ENVS.has(name)) continue;
    if (kind === 'begin') {
      stack.push({ name, s: m.index + m[0].length, fullStart: m.index });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          const open = stack.splice(k, 1)[0];
          spans.push({ s: open.s, e: m.index, display: true });
          break;
        }
      }
    }
  }

  // 2. Inline/display math delimiters: $...$, $$...$$, \(...\), \[...\]
  let i = 0;
  while (i < n) {
    if (masked[i] === '\\') {
      const next = masked[i + 1];
      if (next === '(' || next === '[') {
        const close = next === '(' ? '\\)' : '\\]';
        let j = i + 2;
        while (j < n) {
          if (masked.startsWith(close, j) && !isEscaped(masked, j)) {
            spans.push({ s: i + 2, e: j, display: next === '[' });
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
      const dbl = masked[i + 1] === '$';
      const delimLen = dbl ? 2 : 1;
      let j = i + delimLen;
      while (j < n) {
        if (masked[j] === '$' && !isEscaped(masked, j)) {
          if (dbl && masked[j + 1] === '$') {
            spans.push({ s: i + 2, e: j, display: true });
            i = j + 2;
            break;
          } else if (!dbl) {
            spans.push({ s: i + 1, e: j, display: false });
            i = j + 1;
            break;
          }
        }
        j++;
      }
      if (j >= n) i += delimLen;
      continue;
    }
    i++;
  }

  return spans;
}

export function enclosingMathSpan(src, pos) {
  const spans = findMathSpans(src);
  let best = null;
  for (const sp of spans) {
    if (sp.s <= pos && pos <= sp.e) {
      if (!best || (sp.e - sp.s) < (best.e - best.s)) best = sp;
    }
  }
  return best;
}

// ---- 1. Toggle Innermost Auto-Sized \left...\right Delimiters --------------------------------

const DELIM_RE = /(?:(\\left|\\right)[ \t]*)?(\\\{|\\\}|[()\[\]|])/g;

function classifyToken(prefix, delim) {
  const sized = !!prefix;
  let kind, dir;
  if (delim === '(') { kind = 'paren'; dir = 'open'; }
  else if (delim === ')') { kind = 'paren'; dir = 'close'; }
  else if (delim === '[') { kind = 'brack'; dir = 'open'; }
  else if (delim === ']') { kind = 'brack'; dir = 'close'; }
  else if (delim === '\\{') { kind = 'brace'; dir = 'open'; }
  else if (delim === '\\}') { kind = 'brace'; dir = 'close'; }
  else {
    kind = 'pipe';
    dir = prefix === '\\left' ? 'open' : prefix === '\\right' ? 'close' : 'either';
  }
  return { kind, dir, sized, delim };
}

function scanDelimiterPairsInSlice(masked, baseOffset, endOffset) {
  const slice = masked.slice(baseOffset, endOffset);
  const tokens = [];
  DELIM_RE.lastIndex = 0;
  let m;
  while ((m = DELIM_RE.exec(slice))) {
    const absStart = baseOffset + m.index;
    const prefix = m[1] || '';
    const delim = m[2];
    if (!prefix && delim.length === 1 && isEscaped(masked, absStart)) continue;
    const info = classifyToken(prefix, delim);
    tokens.push({ s: absStart, e: absStart + m[0].length, ...info });
  }

  const pairs = [];
  const stacks = { paren: [], brack: [], brace: [], pipe: [] };
  for (const tok of tokens) {
    const st = stacks[tok.kind];
    if (tok.dir === 'open') {
      st.push(tok);
    } else if (tok.dir === 'close') {
      for (let k = st.length - 1; k >= 0; k--) {
        if (st[k].sized === tok.sized) {
          const open = st.splice(k, 1)[0];
          pairs.push({ open, close: tok, kind: tok.kind, sized: open.sized });
          break;
        }
      }
    } else {
      // 'either' (plain '|'): close an open plain '|' if one is waiting, else open
      const matchIdx = st.findLastIndex((x) => !x.sized);
      if (matchIdx >= 0) {
        const open = st.splice(matchIdx, 1)[0];
        pairs.push({ open, close: tok, kind: 'pipe', sized: false });
      } else {
        st.push(tok);
      }
    }
  }
  return pairs;
}

export function toggleInnermostLeftRightEdit(src, pos) {
  const mathSpan = enclosingMathSpan(src, pos);
  if (!mathSpan) return { error: 'not-in-math' };

  const masked = stripComments(src);
  const pairs = scanDelimiterPairsInSlice(masked, mathSpan.s, mathSpan.e);
  let best = null;
  for (const pair of pairs) {
    if (pair.open.s <= pos && pos <= pair.close.e) {
      if (!best || (pair.close.e - pair.open.s) < (best.close.e - best.open.s)) {
        best = pair;
      }
    }
  }
  if (!best) return { error: 'no-pair' };

  if (best.sized) {
    return {
      action: 'plain',
      kind: best.kind,
      edits: [
        { s: best.open.s, e: best.open.e, t: best.open.delim },
        { s: best.close.s, e: best.close.e, t: best.close.delim },
      ],
    };
  }
  return {
    action: 'sized',
    kind: best.kind,
    edits: [
      { s: best.open.s, e: best.open.e, t: '\\left' + best.open.delim },
      { s: best.close.s, e: best.close.e, t: '\\right' + best.close.delim },
    ],
  };
}

// ---- 2. Cycle Fraction Style (\frac -> \dfrac -> \tfrac -> \frac) --------------------------

const FRAC_CYCLE = ['frac', 'dfrac', 'tfrac'];

function skipWs(s, i) {
  while (i < s.length && (s[i] === ' ' || s[i] === '\t' || s[i] === '\n' || s[i] === '\r')) i++;
  return i;
}

export function cycleFractionStyleEdit(src, pos, mainSrc) {
  const masked = stripComments(src);
  const re = /\\(frac|dfrac|tfrac)(?![A-Za-z@])/g;
  let best = null;
  let m;
  while ((m = re.exec(masked))) {
    const cmdStart = m.index;
    const cmdEnd = cmdStart + m[0].length;
    let spanEnd = cmdEnd;
    const a1 = skipWs(masked, cmdEnd);
    if (masked[a1] === '{') {
      const e1 = groupEnd(masked, a1);
      if (e1 > a1) {
        spanEnd = e1;
        const a2 = skipWs(masked, e1);
        if (masked[a2] === '{') {
          const e2 = groupEnd(masked, a2);
          if (e2 > a2) spanEnd = e2;
        }
      }
    }
    if (cmdStart <= pos && pos <= spanEnd) {
      if (!best || (spanEnd - cmdStart) < (best.spanEnd - best.cmdStart)) {
        best = { cmd: m[1], cmdStart, cmdEnd, spanEnd };
      }
    }
  }
  if (!best) return { error: 'no-frac' };

  const nextCmd = FRAC_CYCLE[(FRAC_CYCLE.indexOf(best.cmd) + 1) % FRAC_CYCLE.length];
  const edits = [{ s: best.cmdStart, e: best.cmdEnd, t: '\\' + nextCmd }];
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const pkgEdits = usePackages(mSrc, ['amsmath']);
  for (const pe of pkgEdits) edits.push({ ...pe, main: true });
  return {
    edits,
    from: best.cmd,
    to: nextCmd,
    addedPkg: pkgEdits.length > 0,
  };
}

// ---- 3. Insert Piecewise cases Environment ----------------------------------------------------

function lineIndentAt(src, pos) {
  const ls = src.lastIndexOf('\n', pos - 1) + 1;
  let i = ls;
  while (i < src.length && (src[i] === ' ' || src[i] === '\t')) i++;
  return src.slice(ls, i);
}

export function insertCasesScaffoldEdit(src, selA, selB, mainSrc) {
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);
  const eol = eolOf(src);
  const inMath = !!enclosingMathSpan(src, a);
  const indent = lineIndentAt(src, a);

  let snippet;
  if (inMath) {
    snippet =
      '\\begin{cases}' + eol +
      indent + '  x & \\text{if } x \\ge 0 \\\\' + eol +
      indent + '  -x & \\text{otherwise}' + eol +
      indent + '\\end{cases}';
  } else {
    const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
    const post = b < src.length && src[b] !== '\n' && src[b] !== '\r' ? eol : '';
    snippet =
      pre +
      indent + '\\[' + eol +
      indent + '  \\begin{cases}' + eol +
      indent + '    x & \\text{if } x \\ge 0 \\\\' + eol +
      indent + '    -x & \\text{otherwise}' + eol +
      indent + '  \\end{cases}' + eol +
      indent + '\\]' +
      post;
  }

  const edits = [{ s: a, e: b, t: snippet }];
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const pkgEdits = usePackages(mSrc, ['amsmath']);
  for (const pe of pkgEdits) edits.push({ ...pe, main: true });
  return {
    edits,
    inMath,
    addedPkg: pkgEdits.length > 0,
  };
}
