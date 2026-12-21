// Power-user UI/UX wave 41: Code Listings & Verbatim Power Tools (Tell Me only).
//   - Insert Code Listing Block (lstlisting, or minted when \usepackage{minted} is loaded), wrapping a selection
//   - Cycle Listing Language (Python -> R -> Julia -> Stata -> MATLAB -> Rust -> Bash -> SQL -> LaTeX -> Python)
//   - Wrap / Unwrap Selection in Inline Code (\texttt{...}, or \verb|...| for raw LaTeX specials)

import { maskComments, scanEnvironments } from '../mathdelims.js';
import { addPackagesEdit, loadedPackages } from './econpower.js';
import { uniqueLabel } from './algopower.js';

function eolOf(src) { return src.includes('\r\n') ? '\r\n' : '\n'; }

export function usesMinted(src) { return loadedPackages(src).has('minted'); }

const LISTING_ENVS = new Set(['lstlisting', 'minted']);

// ---- Insert Code Listing Block -----------------------------------------------------------------

export function insertCodeListingEdit(src, a, b) {
  const eol = eolOf(src);
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const masked = maskComments(src);
  const label = uniqueLabel(masked, 'lst:code');
  const cap = 'Listing caption';
  const minted = usesMinted(src);
  const sel = src.slice(lo, hi);
  const body = sel.replace(/\r?\n$/, '');
  const bodyLines = body.length ? body.split(/\r?\n/) : ['% code goes here'];
  const open = minted
    ? '\\begin{minted}[caption={' + cap + '}, label={' + label + '}]{python}'
    : '\\begin{lstlisting}[language=Python, caption={' + cap + '}, label={' + label + '}]';
  const close = minted ? '\\end{minted}' : '\\end{lstlisting}';

  const ls = src.lastIndexOf('\n', Math.max(0, lo - 1)) + 1;
  let le = src.indexOf('\n', hi);
  if (le < 0) le = src.length;
  const indent = (src.slice(ls, lo).match(/^[ \t]*/) || [''])[0];
  const beforeEmpty = /^[ \t]*$/.test(src.slice(ls, lo));
  const afterEmpty = /^[ \t\r]*$/.test(src.slice(hi, le));

  const lines = [open, ...bodyLines.map((l) => (l ? '  ' + l : l)), close];
  const block = lines.map((l) => (l ? indent + l : l)).join(eol);
  let s = lo, e = hi, t = block;
  if (lo === hi && beforeEmpty && afterEmpty) { s = ls; e = le; }
  else if (beforeEmpty) t = block + eol;
  else if (afterEmpty) t = eol + block;
  else t = eol + block + eol;

  const edits = [{ s, e, t }];
  const pk = minted ? null : addPackagesEdit(src, ['listings']);
  if (pk && !(pk.s >= s && pk.s <= e && s !== e)) edits.push(pk);
  let caret = s + t.indexOf(cap);
  if (pk && pk.s <= s) caret += pk.t.length;
  return {
    edits, caret, sel: { a: caret, b: caret + cap.length }, label,
    style: minted ? 'minted' : 'lstlisting', wrapped: sel.length > 0, added: pk ? pk.missing : [],
  };
}

// ---- Cycle Listing Language --------------------------------------------------------------------

export const LISTING_LANGS = ['Python', 'R', 'Julia', 'Stata', 'MATLAB', 'Rust', 'Bash', 'SQL', 'LaTeX'];
const MINTED_LANGS = ['python', 'r', 'julia', 'stata', 'matlab', 'rust', 'bash', 'sql', 'latex'];

function nextLangIndex(cur) {
  const k = String(cur || '').trim().toLowerCase();
  const i = LISTING_LANGS.findIndex((l) => l.toLowerCase() === k);
  return i < 0 ? 0 : (i + 1) % LISTING_LANGS.length;
}

function matchBracket(src, open, oc, cc) {
  let depth = 0;
  for (let k = open; k < src.length; k++) {
    if (src[k] === '\\') { k++; continue; }
    if (src[k] === oc) depth++;
    else if (src[k] === cc) { depth--; if (depth === 0) return k; }
    else if (src[k] === '\n' && oc === '[') return -1;
  }
  return -1;
}

function enclosingListing(src, a, b) {
  const envs = scanEnvironments(src).filter((e) => LISTING_ENVS.has(e.name));
  let best = null;
  for (const e of envs) {
    if (e.beginStart <= a && b <= e.endEnd && (!best || e.beginStart > best.beginStart)) best = e;
  }
  return best;
}

export function cycleListingLanguageEdit(src, a, b) {
  const masked = maskComments(src);
  const env = enclosingListing(src, Math.min(a, b), Math.max(a, b));
  if (!env) return { error: 'Not inside a code listing (lstlisting or minted).' };
  if (env.name === 'minted') {
    // \begin{minted}[opts]{lang}
    let j = env.beginRawEnd;
    while (j < masked.length && /[ \t\n]/.test(masked[j])) j++;
    if (masked[j] === '[') {
      const c = matchBracket(masked, j, '[', ']');
      if (c < 0) return { error: 'Could not read the minted options.' };
      j = c + 1;
      while (j < masked.length && /[ \t\n]/.test(masked[j])) j++;
    }
    if (masked[j] !== '{') return { error: 'The minted block has no language argument.' };
    const c = matchBracket(masked, j, '{', '}');
    if (c < 0) return { error: 'Could not read the minted language.' };
    const cur = masked.slice(j + 1, c).trim();
    const ni = nextLangIndex(cur);
    return { edits: [{ s: j + 1, e: c, t: MINTED_LANGS[ni] }], from: cur, to: LISTING_LANGS[ni], env: 'minted' };
  }
  // lstlisting
  let j = env.beginRawEnd;
  while (j < masked.length && /[ \t]/.test(masked[j])) j++;
  if (masked[j] === '[') {
    const c = matchBracket(masked, j, '[', ']');
    if (c < 0) return { error: 'Could not read the lstlisting options.' };
    const opts = masked.slice(j + 1, c);
    const m = /(^|,)\s*language\s*=\s*(\{([^}]*)\}|([^,\]]*))/.exec(opts);
    if (m) {
      const valRaw = m[3] !== undefined ? m[3] : m[4];
      const valStart = j + 1 + m.index + m[0].length - (m[3] !== undefined ? m[3].length + 1 : m[4].length);
      const lead = valRaw.length - valRaw.trimStart().length;
      const cur = valRaw.trim();
      const ni = nextLangIndex(cur);
      const s = valStart + lead;
      return { edits: [{ s, e: s + cur.length, t: LISTING_LANGS[ni] }], from: cur, to: LISTING_LANGS[ni], env: 'lstlisting' };
    }
    const empty = !opts.trim();
    return { edits: [{ s: j + 1, e: j + 1, t: 'language=Python' + (empty ? '' : ', ') }], from: '', to: 'Python', env: 'lstlisting' };
  }
  return { edits: [{ s: env.beginRawEnd, e: env.beginRawEnd, t: '[language=Python]' }], from: '', to: 'Python', env: 'lstlisting' };
}

// ---- Wrap / Unwrap Selection in Inline Code ----------------------------------------------------

const WORD = /[A-Za-z0-9_.:]/;
const SPECIALS = /[\\{}_%]/;
const DELIMS = ['|', '+', '!', '/', '"', '=', ':', ';', '-', '#', '@', '~', '?', ','];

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

function escaped(src, i) {
  let n = 0;
  while (i - 1 - n >= 0 && src[i - 1 - n] === '\\') n++;
  return n % 2 === 1;
}

function enclosingTexttt(src, a, b) {
  const re = /\\texttt\s*\{/g;
  let best = null;
  for (let m; (m = re.exec(src));) {
    if (escaped(src, m.index)) continue;
    const open = m.index + m[0].length - 1;
    const close = matchBrace(src, open);
    if (close < 0) continue;
    const covers = b > a
      ? (a >= m.index && b <= close + 1) || (a >= open + 1 && b <= close)
      : (m.index <= a && a <= close + 1);
    if (covers && (!best || m.index > best.s)) best = { s: m.index, open, close };
  }
  return best;
}

function verbSpans(src) {
  const out = [];
  const re = /\\verb\*?/g;
  for (let m; (m = re.exec(src));) {
    if (escaped(src, m.index)) continue;
    const d = src[m.index + m[0].length];
    if (!d || /[A-Za-z\s]/.test(d)) continue;
    const cs = m.index + m[0].length + 1;
    const end = src.indexOf(d, cs);
    const nl = src.indexOf('\n', cs);
    if (end < 0 || (nl >= 0 && nl < end)) continue;
    out.push({ s: m.index, d, cs, ce: end, e: end + 1 });
    re.lastIndex = end + 1;
  }
  return out;
}

function enclosingVerb(src, a, b) {
  let best = null;
  for (const v of verbSpans(src)) {
    const covers = b > a ? (a >= v.s && b <= v.e) : (v.s <= a && a <= v.e);
    if (covers && (!best || v.s > best.s)) best = v;
  }
  return best;
}

export function wrapInlineCodeEdit(src, a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const tt = enclosingTexttt(src, lo, hi);
  const vb = enclosingVerb(src, lo, hi);
  // prefer the innermost wrapper
  if (tt && (!vb || tt.s > vb.s)) {
    const inner = src.slice(tt.open + 1, tt.close).replace(/\\([_%#&$])/g, '$1');
    return { action: 'unwrap', kind: 'texttt', edits: [{ s: tt.s, e: tt.close + 1, t: inner }], caret: tt.s + inner.length, sel: hi > lo ? { a: tt.s, b: tt.s + inner.length } : null };
  }
  if (vb) {
    const inner = src.slice(vb.cs, vb.ce);
    return { action: 'unwrap', kind: 'verb', edits: [{ s: vb.s, e: vb.e, t: inner }], caret: vb.s + inner.length, sel: hi > lo ? { a: vb.s, b: vb.s + inner.length } : null };
  }
  let s = lo, e = hi;
  if (hi <= lo) {
    s = lo; e = lo;
    while (s > 0 && WORD.test(src[s - 1])) s--;
    while (e < src.length && WORD.test(src[e])) e++;
    while (s < e && src[s] === '.') s++;
    while (e > s && src[e - 1] === '.') e--;
    if (s > 0 && src[s - 1] === '\\') s--;
    if (s === e) return { error: 'Select text or place the caret on a word to wrap as inline code.' };
  }
  const text = src.slice(s, e);
  if (!text.trim()) return { error: 'Select text or place the caret on a word to wrap as inline code.' };
  if (/[\r\n]/.test(text)) return { error: 'Inline code cannot span lines; use Insert Code Listing Block for multi-line code.' };
  if (SPECIALS.test(text)) {
    const d = DELIMS.find((c) => !text.includes(c));
    if (!d) return { error: 'No free delimiter for \\verb: the selection contains every candidate delimiter.' };
    const t = '\\verb' + d + text + d;
    return { action: 'wrap', kind: 'verb', delim: d, edits: [{ s, e, t }], caret: s + t.length, sel: hi > lo ? { a: s, b: s + t.length } : null };
  }
  const inner = text.replace(/([#$&])/g, '\\$1');
  const t = '\\texttt{' + inner + '}';
  return { action: 'wrap', kind: 'texttt', edits: [{ s, e, t }], caret: s + t.length, sel: hi > lo ? { a: s, b: s + t.length } : null };
}
