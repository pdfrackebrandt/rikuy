// Power-user UI/UX wave 31: Code & Algorithm Ergonomics.
//   - Toggle Inline Code (\texttt{...})
//   - Convert Enclosing verbatim <-> lstlisting Environment
//   - Insert Algorithm Pseudocode Block

import { scanEnvironments } from '../mathdelims.js';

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

function eolOf(src) { return src.includes('\r\n') ? '\r\n' : '\n'; }

// ---- Toggle Inline Code ------------------------------------------------------------------------

export function escapeCode(t) {
  let out = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if ((c === '_' || c === '%' || c === '#') && (i === 0 || t[i - 1] !== '\\')) out += '\\';
    out += c;
  }
  return out;
}

export function unescapeCode(t) {
  return t.replace(/\\([_%#])/g, '$1');
}

function enclosingTexttt(src, a, b) {
  const re = /\\texttt\s*\{/g;
  let best = null;
  for (let m; (m = re.exec(src));) {
    if (m.index > 0 && src[m.index - 1] === '\\') continue;
    const open = m.index + m[0].length - 1;
    const close = matchBrace(src, open);
    if (close < 0) continue;
    // inside: caret within the command (including its name) or selection within the content
    const inside = b > a ? (a >= open + 1 && b <= close) || (a >= m.index && b <= close + 1 && a <= open) : (m.index <= a && a <= close + 1);
    if (inside && (!best || m.index > best.s)) best = { s: m.index, open, close };
  }
  return best;
}

const IDENT = /[A-Za-z0-9_.]/;

export function toggleInlineCodeEdit(src, a, b) {
  const tt = enclosingTexttt(src, a, b);
  if (tt) {
    const inner = src.slice(tt.open + 1, tt.close);
    const t = unescapeCode(inner);
    return { action: 'unwrap', edit: { s: tt.s, e: tt.close + 1, t }, sel: b > a ? { a: tt.s, b: tt.s + t.length } : null, caret: tt.s + Math.min(t.length, Math.max(0, a - tt.open - 1)) + (a > tt.close ? t.length - Math.min(t.length, Math.max(0, a - tt.open - 1)) : 0) };
  }
  let s = a, e = b;
  if (b <= a) {
    s = a; e = a;
    while (s > 0 && IDENT.test(src[s - 1]) && !(src[s - 1] === '.' )) s--;
    while (e < src.length && IDENT.test(src[e]) && src[e] !== '.') e++;
    // trim leading/trailing dots
    while (s < e && src[s] === '.') s++;
    while (e > s && src[e - 1] === '.') e--;
    if (s > 0 && src[s - 1] === '\\') return { error: 'no-word' };
    if (s === e) return { error: 'no-word' };
  }
  const text = src.slice(s, e);
  if (!text.trim() || text.includes('\n')) return { error: 'multiline' };
  const inner = escapeCode(text);
  const t = '\\texttt{' + inner + '}';
  return { action: 'wrap', edit: { s, e, t }, sel: b > a ? { a: s, b: s + t.length } : null, caret: s + t.length - 1 };
}

// ---- verbatim <-> lstlisting -------------------------------------------------------------------

function skipOpt(src, p) {
  let i = p;
  while (i < src.length && /[ \t]/.test(src[i])) i++;
  if (src[i] !== '[') return p;
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '\\') { j++; continue; }
    if (src[j] === '[') depth++;
    else if (src[j] === ']') { depth--; if (depth === 0) return j + 1; }
    else if (src[j] === '\n') return p;
  }
  return p;
}

export function toggleVerbatimListingsEdit(src, caret) {
  const envs = scanEnvironments(src).filter((e) => ['verbatim', 'verbatim*', 'lstlisting'].includes(e.name));
  let best = null;
  for (const e of envs) {
    if (e.beginStart <= caret && caret <= e.endEnd && (!best || e.beginStart > best.beginStart)) best = e;
  }
  if (!best) return { error: 'outside' };
  if (best.name === 'lstlisting') {
    const optEnd = skipOpt(src, best.beginRawEnd);
    return {
      action: 'to-verbatim',
      edits: [
        { s: best.beginStart, e: optEnd, t: '\\begin{verbatim}' },
        { s: best.endStart, e: best.endEnd, t: '\\end{verbatim}' },
      ],
      caret,
    };
  }
  return {
    action: 'to-listings',
    edits: [
      { s: best.beginStart, e: best.beginRawEnd, t: '\\begin{lstlisting}[language=Python]' },
      { s: best.endStart, e: best.endEnd, t: '\\end{lstlisting}' },
    ],
    needs: ['listings'],
    caret,
  };
}

// ---- Insert Algorithm Block --------------------------------------------------------------------

export function algorithmBlockEdit(src, caret) {
  const eol = eolOf(src);
  const ls = src.lastIndexOf('\n', Math.max(0, caret - 1)) + 1;
  let le = src.indexOf('\n', caret);
  if (le < 0) le = src.length;
  const indent = (src.slice(ls, caret).match(/^[ \t]*/) || [''])[0];
  const atLineStart = /^[ \t]*$/.test(src.slice(ls, caret));
  const atLineEnd = /^[ \t\r]*$/.test(src.slice(caret, le));
  const cap = 'Algorithm caption';
  const lines = [
    '\\begin{algorithm}[htbp]',
    '\\caption{' + cap + '}% rikuy: placeholder {' + cap + '}',
    '\\label{alg:name}% rikuy: placeholder {name}',
    '\\begin{algorithmic}[1]',
    '\\Require{Input}% rikuy: placeholder {Input}',
    '\\Ensure{Output}% rikuy: placeholder {Output}',
    '\\State Step% rikuy: placeholder {Step}',
    '\\Return{Result}% rikuy: placeholder {Result}',
    '\\end{algorithmic}',
    '\\end{algorithm}',
  ];
  const block = lines.map((l) => indent + l).join(eol);
  let s = caret, e = caret, t = block;
  if (atLineStart && atLineEnd) { s = ls; e = le; }
  else if (atLineStart) t = block + eol;
  else if (atLineEnd) t = eol + block;
  else t = eol + block + eol;
  const phS = s + t.indexOf(cap);
  return { edit: { s, e, t }, sel: { a: phS, b: phS + cap.length }, needs: ['algorithm', 'algpseudocode'] };
}
