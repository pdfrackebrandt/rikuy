// Power-user UI/UX wave 29: Math & Operator Ergonomics.
//   - Toggle \limits / \nolimits on Big Operator (default -> \limits -> \nolimits -> default)
//   - Wrap Selection in cases Environment (lines or \\-separated rows; " if ", " for ", ", " -> &)
//   - Cycle Math Symbol Style at Caret (plain -> \mathbf -> \boldsymbol -> \mathbb -> \mathcal -> plain)

import { maskIgnoredExtended } from './mathclean.js';

export const BIG_OPERATORS = [
  'limsup', 'liminf', 'iiint', 'iint', 'oint', 'sum', 'prod', 'int', 'lim', 'sup', 'inf',
  'max', 'min', 'bigcup', 'bigcap', 'bigoplus', 'bigotimes',
];

const BIG_OP_RE = new RegExp('\\\\(' + BIG_OPERATORS.join('|') + ')(?![A-Za-z@])', 'g');

function skipSpace(s, i) {
  while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i++;
  return i;
}

// Every big operator with the limits word that follows it (if any).
export function findBigOperators(src) {
  const masked = maskIgnoredExtended(src);
  const out = [];
  BIG_OP_RE.lastIndex = 0;
  for (let m; (m = BIG_OP_RE.exec(masked));) {
    const s = m.index;
    const e = s + m[0].length;
    let lim = null;
    const j = skipSpace(masked, e);
    const lm = /^\\(limits|nolimits)(?![A-Za-z@])/.exec(masked.slice(j, j + 12));
    if (lm) lim = { s: j, e: j + lm[0].length, word: lm[1] };
    out.push({ name: m[1], s, e, lim, end: lim ? lim.e : e });
  }
  return out;
}

export function toggleOperatorLimitsEdit(src, caret) {
  const ops = findBigOperators(src);
  let hit = null;
  // at the caret: the caret stands on the operator or its limits word
  for (const op of ops) {
    if (op.s <= caret && caret <= op.end) { if (!hit || op.s > hit.s) hit = op; }
  }
  // immediately before the caret: the nearest operator ending before the caret, across spaces only
  if (!hit) {
    for (const op of ops) {
      if (op.end < caret && /^[ \t]*$/.test(src.slice(op.end, caret))) { if (!hit || op.end > hit.end) hit = op; }
    }
  }
  if (!hit) return { error: 'no-operator' };
  const edits = [];
  let state;
  if (!hit.lim) {
    edits.push({ s: hit.e, e: hit.e, t: '\\limits' });
    state = '\\limits';
  } else if (hit.lim.word === 'limits') {
    edits.push({ s: hit.lim.s, e: hit.lim.e, t: '\\nolimits' });
    state = '\\nolimits';
  } else {
    edits.push({ s: hit.e, e: hit.lim.e, t: '' });
    state = 'default';
  }
  return { edits, name: hit.name, state, caret: hit.lim && hit.lim.word === 'nolimits' ? hit.e : undefined };
}

// ---- Wrap Selection in cases -------------------------------------------------------------------

function splitTop(text, seps) {
  // split on top-level separators (outside braces); seps: list of strings
  const masked = maskIgnoredExtended(text);
  const parts = [];
  let depth = 0;
  let start = 0;
  let i = 0;
  outer:
  while (i < masked.length) {
    const ch = masked[i];
    if (ch === '\\') {
      if (masked[i + 1] === '\\' && depth === 0 && seps.includes('\\\\')) {
        parts.push({ text: text.slice(start, i), sep: '\\\\' });
        let j = i + 2;
        if (masked[j] === '*') j++;
        if (masked[j] === '[') { const k = masked.indexOf(']', j); if (k > 0) j = k + 1; }
        start = j; i = j;
        continue;
      }
      i += 2;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      for (const sep of seps) {
        if (sep !== '\\\\' && masked.startsWith(sep, i)) {
          parts.push({ text: text.slice(start, i), sep });
          start = i + sep.length; i = start;
          continue outer;
        }
      }
    }
    i++;
  }
  parts.push({ text: text.slice(start), sep: null });
  return parts;
}

function hasTopLevelAmp(text) {
  return splitTop(text, ['&']).length > 1;
}

function casesRow(line) {
  const t = line.trim();
  if (!t || hasTopLevelAmp(t)) return t;
  for (const w of [' if ', ' for ']) {
    const parts = splitTop(t, [w]);
    if (parts.length > 1) {
      return parts[0].text.trim() + ' & ' + w.trim() + ' ' + parts.slice(1).map((p) => p.text.trim()).join(w);
    }
  }
  const parts = splitTop(t, [', ']);
  if (parts.length > 1) return parts[0].text.trim() + ' & ' + parts.slice(1).map((p) => p.text.trim()).join(', ');
  return t;
}

export function wrapSelectionInCasesEdit(src, a, b) {
  if (a == null || b == null || b <= a) return { error: 'empty' };
  let s = a, e = b;
  while (s < e && /\s/.test(src[s])) s++;
  while (e > s && /\s/.test(src[e - 1])) e--;
  if (e <= s) return { error: 'empty' };
  const sel = src.slice(s, e);
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const masked = maskIgnoredExtended(sel);
  let rows;
  if (sel.includes('\n')) rows = sel.split(/\r?\n/);
  else if (splitTop(sel, ['\\\\']).length > 1) rows = splitTop(sel, ['\\\\']).map((p) => p.text);
  else rows = [sel];
  rows = rows.map(casesRow).filter((r) => r !== '');
  if (!rows.length) return { error: 'empty' };
  if (/\\begin\s*\{cases\*?\}/.test(masked)) return { error: 'already-cases' };
  const ls = src.lastIndexOf('\n', Math.max(0, s - 1)) + 1;
  const indent = /^[ \t]*$/.test(src.slice(ls, s)) ? src.slice(ls, s) : '';
  const inner = indent + '  ';
  const body = '\\begin{cases}' + eol + rows.map((r) => inner + r).join(' \\\\' + eol) + eol + indent + '\\end{cases}';
  const caret = s + ('\\begin{cases}' + eol + inner).length;
  return { edit: { s, e, t: body }, rows: rows.length, caret };
}

// ---- Cycle Math Symbol Style -------------------------------------------------------------------

export const STYLE_CYCLE = ['plain', 'mathbf', 'boldsymbol', 'mathbb', 'mathcal'];

// Is pos inside math: $...$, $$...$$, \(...\), \[...\], or a math environment?
export function inMathMode(src, pos) {
  const masked = maskIgnoredExtended(src);
  const envRe = /\\(begin|end)\s*\{(equation\*?|align\*?|alignat\*?|flalign\*?|gather\*?|multline\*?|eqnarray\*?|displaymath|math|cases\*?|split|[pbBvV]?matrix\*?|smallmatrix|aligned|gathered|dcases\*?)\}/g;
  const stack = [];
  for (let m; (m = envRe.exec(masked));) {
    if (m[1] === 'begin') stack.push({ name: m[2], s: m.index });
    else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === m[2]) {
          const open = stack.splice(k, 1)[0];
          if (open.s <= pos && pos <= m.index + m[0].length) return true;
          break;
        }
      }
    }
  }
  // delimiters
  const spans = [];
  let i = 0;
  let open = null;
  while (i < masked.length) {
    if (masked[i] === '\\') {
      const nx = masked[i + 1];
      if (nx === '(' || nx === '[') { if (!open) open = { s: i, kind: nx }; i += 2; continue; }
      if (nx === ')' || nx === ']') {
        if (open && ((open.kind === '(' && nx === ')') || (open.kind === '[' && nx === ']'))) { spans.push([open.s, i + 2]); open = null; }
        i += 2; continue;
      }
      i += 2;
      continue;
    }
    if (masked[i] === '$') {
      const dbl = masked[i + 1] === '$';
      const kind = dbl ? '$$' : '$';
      if (!open) open = { s: i, kind };
      else if (open.kind === kind || (open.kind === '$' && dbl)) { spans.push([open.s, i + (dbl ? 2 : 1)]); open = null; }
      else if (open.kind === '$$' && !dbl) { /* single $ inside $$ */ }
      i += dbl ? 2 : 1;
      continue;
    }
    if (masked[i] === '\n' && masked[i + 1] === '\n' && open && open.kind === '$') open = null;
    i++;
  }
  return spans.some(([s, e]) => s <= pos && pos <= e);
}

function balancedEnd(s, open) {
  if (s[open] !== '{') return -1;
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === '{') depth++;
    else if (s[i] === '}') { depth--; if (depth === 0) return i + 1; }
  }
  return -1;
}

const STYLE_SET = new Set(['mathbf', 'boldsymbol', 'mathbb', 'mathcal']);

// Find \style{...} spans whose braces enclose [a, b] (or that equal the selection).
function styleSpans(src) {
  const masked = maskIgnoredExtended(src);
  const out = [];
  const re = /\\(mathbf|boldsymbol|mathbb|mathcal)\s*\{/g;
  for (let m; (m = re.exec(masked));) {
    const open = m.index + m[0].length - 1;
    const end = balancedEnd(masked, open);
    if (end < 0) continue;
    out.push({ style: m[1], s: m.index, open, close: end - 1, e: end, innerS: open + 1, innerE: end - 1 });
  }
  return out;
}

const GREEK = /^\\[A-Za-z]+/;

export function cycleMathSymbolStyleEdit(src, a, b) {
  const masked = maskIgnoredExtended(src);
  const spans = styleSpans(src);
  let target = null; // { s, e, style }
  if (b > a) {
    let s = a, e = b;
    while (s < e && /\s/.test(src[s])) s++;
    while (e > s && /\s/.test(src[e - 1])) e--;
    if (e <= s) return { error: 'no-symbol' };
    // selection is the whole \style{...}
    const whole = spans.find((sp) => sp.s === s && sp.e === e);
    // selection is the inside of \style{...}
    const inside = spans.filter((sp) => sp.innerS <= s && e <= sp.innerE).sort((x, y) => (x.e - x.s) - (y.e - y.s))[0];
    // selection wraps \style{...} with surrounding spaces already trimmed
    if (whole) target = { s: whole.s, e: whole.e, style: whole.style, inner: src.slice(whole.innerS, whole.innerE) };
    else if (inside && inside.innerS === s && inside.innerE === e) target = { s: inside.s, e: inside.e, style: inside.style, inner: src.slice(inside.innerS, inside.innerE) };
    else target = { s, e, style: 'plain', inner: src.slice(s, e) };
    if (!inMathMode(src, s) && !inMathMode(src, e)) return { error: 'not-math' };
  } else {
    const p = a;
    const enclosing = spans.filter((sp) => sp.s <= p && p <= sp.e).sort((x, y) => (x.e - x.s) - (y.e - y.s));
    if (enclosing.length) {
      const sp = enclosing[0];
      target = { s: sp.s, e: sp.e, style: sp.style, inner: src.slice(sp.innerS, sp.innerE) };
    } else {
      // a command (\alpha, \Gamma, \nabla...) or a single letter/digit at or just before the caret
      let found = null;
      const cmdRe = /\\([A-Za-z]+)/g;
      for (let m; (m = cmdRe.exec(masked));) {
        const s = m.index, e = s + m[0].length;
        if (STYLE_SET.has(m[1])) continue;
        if ((s <= p && p <= e) || e === p) { found = { s, e }; }
      }
      if (!found) {
        const cands = [p, p - 1];
        for (const k of cands) {
          if (k >= 0 && k < src.length && /[A-Za-z0-9]/.test(masked[k]) && (k > 0 ? masked[k - 1] !== '\\' || /[A-Za-z]/.test(masked[k]) && false : true)) {
            // a letter that is part of a command name is handled above
            let j = k; while (j > 0 && /[A-Za-z]/.test(masked[j - 1])) j--;
            if (j > 0 && masked[j - 1] === '\\') continue;
            found = { s: k, e: k + 1 };
            break;
          }
        }
      }
      if (!found) return { error: 'no-symbol' };
      if (!inMathMode(src, found.s) && !inMathMode(src, found.e)) return { error: 'not-math' };
      target = { s: found.s, e: found.e, style: 'plain', inner: src.slice(found.s, found.e) };
    }
    if (!inMathMode(src, target.s) && !inMathMode(src, target.e)) return { error: 'not-math' };
  }
  const idx = STYLE_CYCLE.indexOf(target.style);
  const next = STYLE_CYCLE[(idx + 1) % STYLE_CYCLE.length];
  const inner = target.inner.trim();
  const t = next === 'plain' ? inner : '\\' + next + '{' + inner + '}';
  return {
    edit: { s: target.s, e: target.e, t },
    prev: target.style,
    next,
    caret: next === 'plain' ? target.s + t.length : target.s + t.length - 1,
    needs: next === 'boldsymbol' ? ['amsmath'] : next === 'mathbb' ? ['amssymb'] : [],
  };
}
