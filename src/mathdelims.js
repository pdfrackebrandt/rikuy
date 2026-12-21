// Smart Math Delimiter, Matching-Pair, and Enclosing Environment tools (power-user wave 15).
// Pure source scanners & edit builders respecting % comments and escaped characters:
//   - toggleLeftRightAt(src, pos): toggles \left / \right on enclosing (...), [...], \{...\}, |...|, \|...\|, \langle...\rangle
//   - cycleBracketsAt(src, pos): cycles (...) -> [...] -> \{...\} -> \langle...\rangle -> (...) preserving \left/\right
//   - findMatchingPairAt(src, pos): jumps between matching \begin{env} <-> \end{env}, \left... <-> \right..., \{ <-> \}, { <-> }, ( <-> ), [ <-> ]
//   - findEnclosingEnvironment(src, pos): innermost enclosing \begin{env}...\end{env} (excluding document)
//   - unwrapEnvironmentEdits(src, env): removes \begin{env}<args> and \end{env} cleanly
//   - validateEnvName(raw, oldName) & renameEnvironmentEdits(src, env, newName)

// Mask % line comments with spaces while keeping exact character offsets and newlines.
export function maskComments(src) {
  if (!src) return '';
  const out = [...src];
  let i = 0;
  while (i < out.length) {
    if (out[i] === '\\') {
      i += 2;
      continue;
    }
    if (out[i] === '%') {
      while (i < out.length && out[i] !== '\n') {
        if (out[i] !== '\r') out[i] = ' ';
        i++;
      }
      continue;
    }
    i++;
  }
  return out.join('');
}

// Check if position i is escaped by an odd number of preceding backslashes.
function isEscaped(src, i) {
  let bs = 0;
  for (let k = i - 1; k >= 0 && src[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

// Tokenize math delimiters in masked source:
// Returns [{ s, e, kind, dir, sized, delim, raw }]
// kind: 'paren' | 'brack' | 'brace' | 'angle' | 'pipe' | 'dpipe'
// dir: 'open' | 'close' | 'either'
const DELIM_RE = /(?:(\\left|\\right)[ \t]*)?(\\langle(?![A-Za-z])|\\rangle(?![A-Za-z])|\\\{|\\\}|\\\||[()\[\]|])/g;

function classifyDelim(delim, prefix) {
  const sized = !!prefix;
  const dirFromPrefix = prefix === '\\left' ? 'open' : prefix === '\\right' ? 'close' : null;
  switch (delim) {
    case '(': return { kind: 'paren', dir: dirFromPrefix || 'open' };
    case ')': return { kind: 'paren', dir: dirFromPrefix || 'close' };
    case '[': return { kind: 'brack', dir: dirFromPrefix || 'open' };
    case ']': return { kind: 'brack', dir: dirFromPrefix || 'close' };
    case '\\{': return { kind: 'brace', dir: dirFromPrefix || 'open' };
    case '\\}': return { kind: 'brace', dir: dirFromPrefix || 'close' };
    case '\\langle': return { kind: 'angle', dir: dirFromPrefix || 'open' };
    case '\\rangle': return { kind: 'angle', dir: dirFromPrefix || 'close' };
    case '|': return { kind: 'pipe', dir: dirFromPrefix || 'either' };
    case '\\|': return { kind: 'dpipe', dir: dirFromPrefix || 'either' };
    default: return null;
  }
}

export function scanMathDelimiterPairs(src) {
  const masked = maskComments(src);
  const tokens = [];
  DELIM_RE.lastIndex = 0;
  for (let m; (m = DELIM_RE.exec(masked));) {
    const prefix = m[1] || '';
    const delim = m[2];
    const s = m.index;
    const e = s + m[0].length;
    // Skip single-char delimiters preceded by an odd number of backslashes (e.g. \( or \) display math, \[ or \])
    if (!prefix && delim.length === 1 && isEscaped(masked, s)) continue;
    // Skip \{ / \} / \| / \langle / \rangle if the leading backslash itself is escaped (e.g. \\{)
    if (!prefix && delim.startsWith('\\') && isEscaped(masked, s)) continue;
    if (prefix && isEscaped(masked, s)) continue;
    const info = classifyDelim(delim, prefix);
    if (!info) continue;
    tokens.push({ s, e, kind: info.kind, dir: info.dir, sized: !!prefix, prefix, delim, raw: src.slice(s, e) });
  }

  const stack = [];
  const pairs = [];
  for (const tok of tokens) {
    if (tok.dir === 'open') {
      stack.push(tok);
    } else if (tok.dir === 'close') {
      // Match nearest compatible opener (if sized, prefer sized; else match by kind)
      let idx = -1;
      for (let i = stack.length - 1; i >= 0; i--) {
        const st = stack[i];
        if (tok.sized && st.sized) { idx = i; break; }
        if (!tok.sized && !st.sized && st.kind === tok.kind) { idx = i; break; }
      }
      if (idx >= 0) {
        const open = stack[idx];
        stack.splice(idx, 1);
        pairs.push({ open, close: tok, kind: open.kind === tok.kind ? open.kind : 'mixed', sized: open.sized && tok.sized });
      }
    } else {
      // Symmetric delimiter: | or \| without \left/\right
      // Pair with an existing unmatched unsized opener of the same kind at top or after last non-symmetric opener
      let idx = -1;
      for (let i = stack.length - 1; i >= 0; i--) {
        if (!stack[i].sized && stack[i].kind === tok.kind) { idx = i; break; }
        // Don't cross an open bracket/paren/brace when pairing unsized |...|
        if (stack[i].dir === 'open') break;
      }
      if (idx >= 0) {
        const open = stack[idx];
        stack.splice(idx, 1);
        pairs.push({ open, close: tok, kind: tok.kind, sized: false });
      } else {
        stack.push(tok);
      }
    }
  }
  return { pairs, tokens };
}

function findEnclosingPair(pairs, pos, filterFn) {
  let best = null;
  let bestSpan = Infinity;
  for (const pair of pairs) {
    if (filterFn && !filterFn(pair)) continue;
    if (pair.open.s <= pos && pos <= pair.close.e) {
      const span = pair.close.e - pair.open.s;
      if (span < bestSpan) {
        best = pair;
        bestSpan = span;
      }
    }
  }
  return best;
}

// Toggle \left / \right on the innermost enclosing math delimiter pair.
export function toggleLeftRightAt(src, pos) {
  const { pairs } = scanMathDelimiterPairs(src);
  const pair = findEnclosingPair(pairs, pos, (p) => p.open.sized === p.close.sized);
  if (!pair) {
    return { why: 'Place the caret inside or beside a math delimiter pair such as (...), [...], \{...\}, |...|, or \langle...\rangle.' };
  }
  if (pair.sized) {
    // Strip \left and \right
    const openRep = pair.open.delim;
    const closeRep = pair.close.delim;
    return {
      action: 'removed',
      pair,
      edits: [
        { s: pair.open.s, e: pair.open.e, t: openRep },
        { s: pair.close.s, e: pair.close.e, t: closeRep },
      ],
    };
  }
  const openRep = '\\left' + pair.open.delim;
  const closeRep = '\\right' + pair.close.delim;
  return {
    action: 'added',
    pair,
    edits: [
      { s: pair.open.s, e: pair.open.e, t: openRep },
      { s: pair.close.s, e: pair.close.e, t: closeRep },
    ],
  };
}

const CYCLE_ORDER = [
  { kind: 'paren', open: '(', close: ')' },
  { kind: 'brack', open: '[', close: ']' },
  { kind: 'brace', open: '\\{', close: '\\}' },
  { kind: 'angle', open: '\\langle', close: '\\rangle' },
];
const CYCLE_KINDS = new Set(CYCLE_ORDER.map((x) => x.kind));

// Cycle enclosing bracket pair through (...) -> [...] -> \{...\} -> \langle...\rangle -> (...),
// preserving \left / \right if present.
export function cycleBracketsAt(src, pos) {
  const { pairs } = scanMathDelimiterPairs(src);
  const pair = findEnclosingPair(pairs, pos, (p) => CYCLE_KINDS.has(p.kind) && p.open.sized === p.close.sized);
  if (!pair) {
    return { why: 'Place the caret inside or beside an enclosing (...), [...], \{...\}, or \langle...\rangle pair.' };
  }
  const idx = CYCLE_ORDER.findIndex((x) => x.kind === pair.kind);
  const next = CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length];
  const sized = pair.sized;

  let openText = (sized ? '\\left' : '') + next.open;
  let closeText = (sized ? '\\right' : '') + next.close;

  // Prevent \langle from fusing with an immediately following ASCII letter (e.g. \langle x, not \langlex)
  const afterOpen = src[pair.open.e] || '';
  if (next.kind === 'angle' && /[A-Za-z]/.test(afterOpen)) {
    openText += ' ';
  }
  // If transitioning away from \langle and there was a single separating space before a letter, leave content untouched
  // so spacing inside the expression stays predictable.

  return {
    from: pair.kind,
    to: next.kind,
    sized,
    pair,
    edits: [
      { s: pair.open.s, e: pair.open.e, t: openText },
      { s: pair.close.s, e: pair.close.e, t: closeText },
    ],
  };
}

// Parse optional [...] and required {...} arguments immediately following \begin{env}
function skipEnvArgs(masked, start) {
  let i = start;
  const n = masked.length;
  while (i < n) {
    let j = i;
    while (j < n && (masked[j] === ' ' || masked[j] === '\t')) j++;
    const ch = masked[j];
    if (ch !== '[' && ch !== '{') break;
    const closeCh = ch === '[' ? ']' : '}';
    let depth = 0;
    let k = j;
    while (k < n) {
      if (masked[k] === '\\') { k += 2; continue; }
      if (masked[k] === ch) depth++;
      else if (masked[k] === closeCh) {
        depth--;
        if (depth === 0) { i = k + 1; break; }
      }
      k++;
    }
    if (depth !== 0) break;
  }
  return i;
}

// Scan all matched \begin{env}...\end{env} pairs in src.
export function scanEnvironments(src) {
  const masked = maskComments(src);
  const re = /\\(begin|end)\s*\{([A-Za-z0-9*]+)\}/g;
  const stack = [];
  const envs = [];
  for (let m; (m = re.exec(masked));) {
    const s = m.index;
    if (isEscaped(masked, s)) continue;
    const type = m[1];
    const name = m[2];
    const rawEnd = s + m[0].length;
    const braceIdx = m[0].indexOf('{');
    const nameStart = s + braceIdx + 1;
    const nameEnd = nameStart + name.length;
    if (type === 'begin') {
      const headerEnd = skipEnvArgs(masked, rawEnd);
      stack.push({ name, beginStart: s, beginRawEnd: rawEnd, beginEnd: headerEnd, nameStart, nameEnd });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name === name) {
          const open = stack[i];
          stack.splice(i, 1);
          envs.push({
            name,
            beginStart: open.beginStart,
            beginRawEnd: open.beginRawEnd,
            beginEnd: open.beginEnd,
            nameStart: open.nameStart,
            nameEnd: open.nameEnd,
            endStart: s,
            endEnd: rawEnd,
            endNameStart: nameStart,
            endNameEnd: nameEnd,
          });
          break;
        }
      }
    }
  }
  return envs;
}

// Find innermost enclosing \begin{env}...\end{env} at pos (excluding document).
export function findEnclosingEnvironment(src, pos, opts = {}) {
  const includeDocument = !!opts.includeDocument;
  const envs = scanEnvironments(src);
  let best = null;
  let bestSpan = Infinity;
  for (const env of envs) {
    if (!includeDocument && env.name === 'document') continue;
    if (env.beginStart <= pos && pos <= env.endEnd) {
      const span = env.endEnd - env.beginStart;
      if (span < bestSpan) {
        best = env;
        bestSpan = span;
      }
    }
  }
  return best;
}

// Build edits to unwrap an enclosing \begin{env}<args>...\end{env}, keeping inner content cleanly.
export function unwrapEnvironmentEdits(src, env) {
  if (!env) return [];
  // Remove \begin{env}<args> and one trailing line break if it sits alone on its line
  let bStart = env.beginStart;
  let bEnd = env.beginEnd;
  let ls = bStart;
  while (ls > 0 && (src[ls - 1] === ' ' || src[ls - 1] === '\t')) ls--;
  let le = bEnd;
  while (le < src.length && (src[le] === ' ' || src[le] === '\t')) le++;
  if ((ls === 0 || src[ls - 1] === '\n') && (src[le] === '\n' || (src[le] === '\r' && src[le + 1] === '\n'))) {
    bStart = ls;
    bEnd = src[le] === '\r' ? le + 2 : le + 1;
  }

  // Remove \end{env} and leading indent + preceding newline if it sits alone on its line
  let eStart = env.endStart;
  let eEnd = env.endEnd;
  let es = eStart;
  while (es > 0 && (src[es - 1] === ' ' || src[es - 1] === '\t')) es--;
  let ee = eEnd;
  while (ee < src.length && (src[ee] === ' ' || src[ee] === '\t')) ee++;
  if (es > bEnd && src[es - 1] === '\n' && (ee === src.length || src[ee] === '\n' || src[ee] === '\r')) {
    eStart = (es >= 2 && src[es - 2] === '\r') ? es - 2 : es - 1;
    eEnd = ee;
  } else if (es === bEnd) {
    eStart = es;
    eEnd = ee;
  }

  return [
    { s: bStart, e: bEnd, t: '' },
    { s: eStart, e: eEnd, t: '' },
  ];
}

export function validateEnvName(raw, oldName) {
  const next = String(raw || '').trim();
  if (!next) return { ok: false, value: '', error: 'Environment name cannot be empty.' };
  if (!/^[A-Za-z][A-Za-z0-9*]*$/.test(next)) {
    return { ok: false, value: next, error: 'Use letters, digits, or a trailing * (e.g. align*, theorem).' };
  }
  if (next === 'document') {
    return { ok: false, value: next, error: 'Cannot rename to document.' };
  }
  return { ok: true, value: next, unchanged: next === oldName };
}

export function renameEnvironmentEdits(src, env, newName) {
  if (!env || !newName) return [];
  return [
    { s: env.nameStart, e: env.nameEnd, t: newName },
    { s: env.endNameStart, e: env.endNameEnd, t: newName },
  ];
}

// Find matching pair for Jump to Matching Delimiter / Environment (Ctrl+Alt+Shift+2):
// Priority:
//   1. \begin{env} <-> \end{env} when caret is on/inside either tag
//   2. \left<d> <-> \right<d> when caret is on/inside either token
//   3. \{ <-> \}, { <-> }, ( <-> ), [ <-> ] when caret is at or immediately beside a bracket
//   4. Fallback: if inside an enclosing \begin{env}...\end{env}, jump to its \begin{env}
export function findMatchingPairAt(src, pos) {
  const masked = maskComments(src);

  // 1. Check \begin{env} <-> \end{env}
  const envs = scanEnvironments(src);
  for (const env of envs) {
    if (env.beginStart <= pos && pos <= env.beginRawEnd) {
      return { target: env.endStart, end: env.endEnd, label: '\\end{' + env.name + '}' };
    }
    if (env.endStart <= pos && pos <= env.endEnd) {
      return { target: env.beginStart, end: env.beginRawEnd, label: '\\begin{' + env.name + '}' };
    }
  }

  // 2. Check \left... <-> \right...
  const { pairs: mathPairs } = scanMathDelimiterPairs(src);
  for (const pair of mathPairs) {
    if (!pair.sized) continue;
    if (pair.open.s <= pos && pos <= pair.open.e) {
      return { target: pair.close.s, end: pair.close.e, label: pair.close.raw };
    }
    if (pair.close.s <= pos && pos <= pair.close.e) {
      return { target: pair.open.s, end: pair.open.e, label: pair.open.raw };
    }
  }

  // 3. Check escaped \{ <-> \} and single-char { <-> }, ( <-> ), [ <-> ]
  // Scan all bracket tokens cleanly
  const bTokens = [];
  for (let i = 0; i < masked.length; i++) {
    const ch = masked[i];
    if (ch === '\\') {
      const nx = masked[i + 1];
      if (nx === '{' || nx === '}') {
        bTokens.push({ s: i, e: i + 2, kind: 'ebrace', dir: nx === '{' ? 'open' : 'close', raw: src.slice(i, i + 2) });
      }
      i++;
      continue;
    }
    if (ch === '{' || ch === '}') bTokens.push({ s: i, e: i + 1, kind: 'brace', dir: ch === '{' ? 'open' : 'close', raw: ch });
    else if (ch === '(' || ch === ')') bTokens.push({ s: i, e: i + 1, kind: 'paren', dir: ch === '(' ? 'open' : 'close', raw: ch });
    else if (ch === '[' || ch === ']') bTokens.push({ s: i, e: i + 1, kind: 'brack', dir: ch === '[' ? 'open' : 'close', raw: ch });
  }
  const bStack = [];
  const bPairs = [];
  for (const tok of bTokens) {
    if (tok.dir === 'open') bStack.push(tok);
    else {
      for (let i = bStack.length - 1; i >= 0; i--) {
        if (bStack[i].kind === tok.kind) {
          const open = bStack[i];
          bStack.splice(i, 1);
          bPairs.push({ open, close: tok });
          break;
        }
      }
    }
  }
  // Prefer token starting at pos, then token ending at pos (caret right after bracket)
  for (const exact of [true, false]) {
    for (const bp of bPairs) {
      const hitOpen = exact ? (bp.open.s <= pos && pos < bp.open.e) : (pos === bp.open.e);
      if (hitOpen) return { target: bp.close.s, end: bp.close.e, label: bp.close.raw };
      const hitClose = exact ? (bp.close.s <= pos && pos < bp.close.e) : (pos === bp.close.e);
      if (hitClose) return { target: bp.open.s, end: bp.open.e, label: bp.open.raw };
    }
  }

  // 4. Fallback: jump to enclosing environment's \begin{env}
  const enc = findEnclosingEnvironment(src, pos);
  if (enc) {
    return { target: enc.beginStart, end: enc.beginRawEnd, label: '\\begin{' + enc.name + '}' };
  }
  return null;
}
