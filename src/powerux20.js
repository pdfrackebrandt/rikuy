// Power-user UI/UX wave 20: multi-file \input / \include tools, citation cycling, cleveref
// conversions, the & column aligner and the submission comment stripper. The text analysis here
// is pure (no DOM); the commands that use it are in src/cmd/powerux20.js.

import { maskIgnored } from './ui/refinspector.js';
import { safePath, dirOf } from './filesrc.js';

// ---- small scanners ------------------------------------------------------------------------------

// End (exclusive) of the balanced group opening at open, or -1.
export function balancedEnd(src, open, o = '{', c = '}') {
  if (src[open] !== o) return -1;
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '%' && o === '{') {
      const nl = src.indexOf('\n', i);
      if (nl < 0) return -1;
      i = nl;
      continue;
    }
    if (ch === o) depth++;
    else if (ch === c) { depth--; if (depth === 0) return i + 1; }
    else if (o === '[' && ch === '{') {
      const e = balancedEnd(src, i);
      if (e < 0) return -1;
      i = e - 1;
    }
  }
  return -1;
}

const lineStartOf = (src, i) => src.lastIndexOf('\n', i - 1) + 1;
const lineEndOf = (src, i) => { const n = src.indexOf('\n', i); return n < 0 ? src.length : n; };

export function bodyBounds(masked) {
  const b = /\\begin\{document\}/.exec(masked);
  const start = b ? b.index + b[0].length : 0;
  const e = masked.indexOf('\\end{document}', start);
  return { start, end: e < 0 ? masked.length : e };
}

// ---- 1. file references ------------------------------------------------------------------------

const FILE_CMDS = { input: 'tex', include: 'tex', subfile: 'tex', subfileinclude: 'tex', bibliography: 'bib', addbibresource: 'bib' };

// Every file reference outside comments and verbatim:
// { cmd, kind, s, e, argS, argE, names: [{ name, s, e }] }
export function fileRefs(src) {
  const masked = maskIgnored(src);
  const re = /\\(input|include|subfile|subfileinclude|bibliography|addbibresource)(?![A-Za-z@])/g;
  const out = [];
  for (let m; (m = re.exec(masked));) {
    const cmd = m[1];
    let p = m.index + m[0].length;
    while (masked[p] === ' ' || masked[p] === '\t') p++;
    while (masked[p] === '[') {
      const be = balancedEnd(masked, p, '[', ']');
      if (be < 0) break;
      p = be;
      while (masked[p] === ' ' || masked[p] === '\t') p++;
    }
    if (masked[p] === '{') {
      const e = balancedEnd(masked, p);
      if (e < 0) continue;
      const names = [];
      const inner = src.slice(p + 1, e - 1);
      let off = p + 1;
      for (const part of inner.split(',')) {
        const lead = part.length - part.trimStart().length;
        const nm = part.trim();
        if (nm) names.push({ name: nm, s: off + lead, e: off + lead + nm.length });
        off += part.length + 1;
      }
      out.push({ cmd, kind: FILE_CMDS[cmd], s: m.index, e, argS: p, argE: e, names });
      re.lastIndex = e;
    } else if (cmd === 'input') {
      const mm = /^[^\s{}%\\]+/.exec(src.slice(p));
      if (!mm) continue;
      out.push({ cmd, kind: 'tex', s: m.index, e: p + mm[0].length, argS: p, argE: p + mm[0].length, names: [{ name: mm[0], s: p, e: p + mm[0].length }] });
    }
  }
  return out;
}

// The file reference at or enclosing [a, b] (the caret may sit just after its closing brace).
export function fileRefAt(src, a, b = a) {
  const refs = fileRefs(src).filter((r) => (a >= r.s && a <= r.e && b <= r.e) || (a <= r.s && b >= r.e && b > a));
  if (!refs.length) return null;
  refs.sort((x, y) => (x.e - x.s) - (y.e - y.s));
  const r = refs[0];
  let pick = r.names[0] || null;
  if (r.names.length > 1) {
    const hit = r.names.find((n) => a >= n.s - 1 && a <= n.e + 1);
    if (hit) pick = hit;
  }
  return { ...r, pick };
}

const normPath = (p) => {
  const parts = [];
  for (const x of String(p).split('/')) {
    if (!x || x === '.') continue;
    if (x === '..') { if (parts.length) parts.pop(); continue; }
    parts.push(x);
  }
  return parts.join('/');
};

// Resolve a reference to a project file: as written, with .tex / .bib added, relative to the
// including file's folder or the project root, a leading ./ dropped.
export function resolveProjectFile(files, fromFile, name, kind = 'tex') {
  const n = String(name || '').trim().replace(/\\/g, '/');
  if (!n) return null;
  const exts = kind === 'bib' ? ['.bib'] : ['.tex'];
  const bases = [normPath(n)];
  const dir = dirOf(fromFile || '');
  if (dir && !n.startsWith('/')) bases.push(normPath(dir + n));
  const cands = [];
  for (const b of bases) {
    if (!b) continue;
    cands.push(b);
    for (const e of exts) if (!b.toLowerCase().endsWith(e)) cands.push(b + e);
    if (kind !== 'bib' && !/\.tex$/i.test(b)) cands.push(b + '.ltx');
  }
  const keys = [...files.keys()];
  for (const c of cands) if (files.has(c) && typeof files.get(c) === 'string') return c;
  const lower = new Map(keys.map((k) => [k.toLowerCase(), k]));
  for (const c of cands) if (lower.has(c.toLowerCase())) return lower.get(c.toLowerCase());
  return null;
}

// A subfile's body without its \documentclass preamble and \begin/\end{document} wrapper.
export function includedBody(text) {
  const masked = maskIgnored(text);
  const b = /\\begin\s*\{document\}/.exec(masked);
  if (!b || !/\\documentclass/.test(masked.slice(0, b.index))) return { text, subfile: false };
  const after = b.index + b[0].length;
  const e = masked.indexOf('\\end{document}', after);
  let body = text.slice(after, e < 0 ? text.length : e);
  body = body.replace(/^[ \t]*\r?\n/, '').replace(/\s+$/, '');
  return { text: body, subfile: true };
}

// ---- extract selection: a default path -----------------------------------------------------------

export function slugify(s) {
  return String(s || '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\\[A-Za-z@]+\*?/g, ' ')
    .replace(/[{}$\\~]/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function defaultExtractPath(files, selection, before = '') {
  let sel = selection || '';
  // the page's selection of a heading starts at its title text (\section{ is not drawn): look back
  const hb = /\\(part|chapter|section|subsection|subsubsection)\*?\s*(?:\[[^\]]*\])?\s*\{$/.exec(before || '');
  if (hb && !/^\s*\\/.test(sel)) sel = before.slice(hb.index) + sel;
  const m = /^\s*\\(part|chapter|section|subsection|subsubsection)\*?\s*(?:\[[^\]]*\])?\s*\{/.exec(sel);
  let base = null;
  if (m) {
    const open = m.index + m[0].length - 1;
    const e = balancedEnd(sel, open);
    if (e > 0) base = slugify(sel.slice(open + 1, e - 1));
  }
  const taken = (p) => files.has(p) || files.has(p.replace(/\.tex$/, ''));
  if (base) {
    let p = 'sections/' + base + '.tex';
    for (let k = 2; taken(p); k++) p = 'sections/' + base + '-' + k + '.tex';
    return p;
  }
  for (let k = 1; ; k++) {
    const p = 'sections/section-' + k + '.tex';
    if (!taken(p)) return p;
  }
}

export function normalizeNewPath(raw) {
  let p = safePath(String(raw || '').trim().replace(/^\.?\/+/, ''));
  if (!p) return null;
  if (!/\.[A-Za-z0-9]+$/.test(p)) p += '.tex';
  return p;
}

// ---- 2. citations ----------------------------------------------------------------------------------

export const CITE_CYCLE = ['cite', 'citet', 'citep', 'citeauthor', 'citeyear'];

export function citations(src) {
  const masked = maskIgnored(src);
  const re = /\\([A-Za-z]*[Cc]ite[a-zA-Z]*)(\*)?(?![A-Za-z@])/g;
  const out = [];
  for (let m; (m = re.exec(masked));) {
    let p = m.index + m[0].length;
    for (;;) {
      let q = p;
      while (masked[q] === ' ' || masked[q] === '\t') q++;
      if (masked[q] !== '[') break;
      const be = balancedEnd(masked, q, '[', ']');
      if (be < 0) break;
      p = be;
    }
    let q = p;
    while (masked[q] === ' ' || masked[q] === '\t') q++;
    if (masked[q] !== '{') continue;
    const e = balancedEnd(masked, q);
    if (e < 0) continue;
    out.push({ name: m[1], star: !!m[2], s: m.index, nameS: m.index + 1, nameE: m.index + 1 + m[1].length, e });
    re.lastIndex = e;
  }
  return out;
}

export function citationAt(src, a, b = a) {
  const all = citations(src).filter((c) => (a >= c.s && a <= c.e && b <= c.e) || (a <= c.s && b >= c.e && b > a));
  if (!all.length) return null;
  all.sort((x, y) => (x.e - x.s) - (y.e - y.s));
  return all[0];
}

export function nextCiteName(name) {
  const lower = name.toLowerCase();
  const i = CITE_CYCLE.indexOf(lower);
  if (i < 0) return null;
  const next = CITE_CYCLE[(i + 1) % CITE_CYCLE.length];
  return name[0] === name[0].toUpperCase() ? next[0].toUpperCase() + next.slice(1) : next;
}

// ---- 3. cleveref -------------------------------------------------------------------------------------

const REF_WORDS = 'Figures?|Figs?\\.|Tables?|Tabs?\\.|Sections?|Secs?\\.|Sect\\.|Chapters?|Chap\\.|Theorems?|Thms?\\.|Lemmas?|Lems?\\.|Propositions?|Props?\\.|Corollar(?:y|ies)|Cor\\.|Definitions?|Defs?\\.|Equations?|Eqs?\\.|Eqns?\\.|Appendi(?:x|ces)|Apps?\\.|Parts?|Algorithms?|Algs?\\.|Listings?|Remarks?|Assumptions?|Hypothes[ie]s|Claims?|Examples?';
const SEP = '(?:~| |\\\\ |\\\\,|\\\\~)';

function sentenceStart(src, s, bodyStart) {
  let i = s;
  while (i > 0 && (src[i - 1] === ' ' || src[i - 1] === '\t')) i--;
  if (i <= bodyStart || !src.slice(bodyStart, i).trim()) return true;
  const win = src.slice(Math.max(0, i - 200), i);
  if (/\n[ \t]*\r?\n\s*$/.test(win)) return true;
  if (/[.!?]["'”’)\]]?$/.test(win)) return true;
  if (/\\item\s*(?:\[[^\]]*\])?\s*$/.test(win)) return true;
  if (/\\(?:part|chapter|section|subsection|subsubsection|paragraph)\*?\s*(?:\[[^\]]*\])?\s*\{(?:[^{}]|\{[^{}]*\})*\}\s*$/.test(win)) return true;
  if (/\\begin\{(?:proof|quote|quotation|abstract|center)\}(?:\[[^\]]*\])?\s*$/.test(win)) return true;
  if (win.slice(-2) === '\\\\') return true;
  return false;
}

// Edits converting "Figure~\ref{...}" and bare \ref / \eqref into \cref / \Cref.
export function refsToCleverefEdits(src) {
  const masked = maskIgnored(src);
  const { start, end } = bodyBounds(masked);
  const edits = [];
  const taken = [];
  let count = 0;
  const overlaps = (s, e) => taken.some(([a, b]) => s < b && e > a);
  const named = new RegExp('(^|[^A-Za-z\\\\@])(' + REF_WORDS + ')(?:' + SEP + ')+(?:\\\\[,~ ])?\\\\(ref|eqref|autoref)\\*?\\s*\\{', 'g');
  for (let m; (m = named.exec(masked));) {
    const ws = m.index + m[1].length;
    if (ws < start || ws >= end) continue;
    const open = m.index + m[0].length - 1;
    const e = balancedEnd(src, open);
    if (e < 0 || e > end) continue;
    const upper = sentenceStart(src, ws, start);
    edits.push({ s: ws, e, t: (upper ? '\\Cref' : '\\cref') + src.slice(open, e) });
    taken.push([ws, e]);
    count++;
    named.lastIndex = e;
  }
  const bare = /\\(ref|eqref)\*?\s*\{/g;
  for (let m; (m = bare.exec(masked));) {
    if (m.index < start || m.index >= end) continue;
    const open = m.index + m[0].length - 1;
    const e = balancedEnd(src, open);
    if (e < 0 || e > end) continue;
    if (overlaps(m.index, e)) { bare.lastIndex = e; continue; }
    const upper = sentenceStart(src, m.index, start);
    edits.push({ s: m.index, e: open, t: upper ? '\\Cref' : '\\cref' });
    taken.push([m.index, e]);
    count++;
    bare.lastIndex = e;
  }
  edits.sort((a, b) => a.s - b.s);
  return { edits, count };
}

const PREFIX_WORDS = [
  [/^(fig|figure)[:.]/i, 'figure', 'figures'],
  [/^(tab|table)[:.]/i, 'table', 'tables'],
  [/^(sec|section|subsec|subsection)[:.]/i, 'section', 'sections'],
  [/^(chap|chapter)[:.]/i, 'chapter', 'chapters'],
  [/^(eq|eqn|equation)[:.]/i, 'equation', 'equations'],
  [/^(thm|theorem)[:.]/i, 'theorem', 'theorems'],
  [/^(lem|lemma)[:.]/i, 'lemma', 'lemmas'],
  [/^(prop|proposition)[:.]/i, 'proposition', 'propositions'],
  [/^(cor|corollary)[:.]/i, 'corollary', 'corollaries'],
  [/^(def|defn|definition)[:.]/i, 'definition', 'definitions'],
  [/^(app|appendix)[:.]/i, 'appendix', 'appendices'],
  [/^(alg|algorithm)[:.]/i, 'algorithm', 'algorithms'],
  [/^(lst|listing)[:.]/i, 'listing', 'listings'],
  [/^(part)[:.]/i, 'part', 'parts'],
  [/^(rem|remark)[:.]/i, 'remark', 'remarks'],
  [/^(ass|assumption)[:.]/i, 'assumption', 'assumptions'],
];

export function cleverefToRefsEdits(src) {
  const masked = maskIgnored(src);
  const { start, end } = bodyBounds(masked);
  const edits = [];
  let count = 0;
  const re = /\\(cref|Cref|crefrange|Crefrange)\*?\s*\{/g;
  for (let m; (m = re.exec(masked));) {
    if (m.index < start || m.index >= end) continue;
    const open = m.index + m[0].length - 1;
    const e = balancedEnd(src, open);
    if (e < 0 || e > end) continue;
    let close = e;
    const keys = [src.slice(open + 1, e - 1).trim()];
    const range = /range$/i.test(m[1]);
    if (range) {
      let q = e;
      while (src[q] === ' ') q++;
      if (src[q] === '{') {
        const e2 = balancedEnd(src, q);
        if (e2 > 0) { keys.push(src.slice(q + 1, e2 - 1).trim()); close = e2; }
      }
    } else {
      const ks = keys[0].split(',').map((k) => k.trim()).filter(Boolean);
      keys.splice(0, 1, ...ks);
    }
    if (!keys.length || !keys[0]) { re.lastIndex = e; continue; }
    const upper = m[1][0] === 'C';
    const hit = PREFIX_WORDS.find(([r2]) => r2.test(keys[0]));
    const plural = keys.length > 1;
    const isEq = !!hit && hit[1] === 'equation';
    const refCmd = isEq ? '\\eqref' : '\\ref';
    const refs = keys.map((k) => refCmd + '{' + k + '}');
    let joined;
    if (range) joined = refs.join(' to ');
    else joined = refs.reduce((acc, r, i) => (i === 0 ? r : acc + (i === refs.length - 1 ? (refs.length > 2 ? ', and ' : ' and ') : ', ') + r), '');
    let t = joined;
    if (hit) {
      const w = plural ? hit[2] : hit[1];
      void upper;
      // reference names are capitalised in academic prose mid-sentence too ("see Figure 2")
      t = w[0].toUpperCase() + w.slice(1) + '~' + joined;
    }
    edits.push({ s: m.index, e: close, t });
    count++;
    re.lastIndex = close;
  }
  return { edits, count };
}

// Where cleveref stands in the main preamble: { has } if loaded already; otherwise { at } right
// after the last hyperref load's line (at = -1 when there is no hyperref).
export function cleverefSpot(mainSrc) {
  const masked = maskIgnored(mainSrc);
  const bd = /\\begin\{document\}/.exec(masked);
  const end = bd ? bd.index : masked.length;
  const pre = masked.slice(0, end);
  if (/\\(?:usepackage|RequirePackage|RequirePackageWithOptions)\s*(?:\[[^\]]*\])?\s*\{[^}]*\bcleveref\b[^}]*\}/.test(pre)) return { has: true };
  let last = -1;
  const re = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\bhyperref\b[^}]*\}/g;
  for (let m; (m = re.exec(pre));) last = m.index + m[0].length;
  if (last < 0) return { has: false, at: -1 };
  const le = lineEndOf(mainSrc, last);
  return { has: false, at: le, hasNl: le < mainSrc.length };
}

// ---- 4a. align & columns and re-indent -------------------------------------------------------------

export const ALIGN_ENVS = new Set(['tabular', 'tabular*', 'tabularx', 'xltabular', 'longtable', 'array', 'align', 'align*', 'alignat', 'alignat*', 'aligned', 'alignedat', 'flalign', 'flalign*', 'split', 'cases', 'cases*', 'dcases', 'pmatrix', 'bmatrix', 'vmatrix', 'Vmatrix', 'matrix', 'smallmatrix', 'Bmatrix']);

// [{ name, s, e, bodyS, bodyE, depth }] for every closed environment outside comments/verbatim.
export function scanEnvironments(src) {
  const masked = maskIgnored(src);
  const re = /\\(begin|end)\s*\{([^{}]+)\}/g;
  const stack = [];
  const out = [];
  for (let m; (m = re.exec(masked));) {
    const name = m[2].trim();
    if (m[1] === 'begin') {
      stack.push({ name, s: m.index, bodyS: m.index + m[0].length, depth: stack.length });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          const top = stack[k];
          stack.length = k;
          out.push({ ...top, bodyE: m.index, e: m.index + m[0].length });
          break;
        }
      }
    }
  }
  return out;
}

export function enclosingAlignEnv(src, a, b = a) {
  const all = scanEnvironments(src).filter((E) => ALIGN_ENVS.has(E.name));
  let envs = all.filter((E) => E.s <= a && b <= E.e);
  if (!envs.length && b > a) {
    envs = all.filter((E) => E.s <= b && a <= E.e && !src.slice(Math.min(a, E.s), Math.max(a, E.s)).trim() && !src.slice(Math.min(b, E.e), Math.max(b, E.e)).trim());
  }
  if (!envs.length) return null;
  envs.sort((x, y) => y.depth - x.depth);
  return envs[0];
}

function splitCells(text) {
  const masked = maskIgnored(text);
  const parts = [];
  let depth = 0, envDepth = 0, last = 0;
  for (let i = 0; i < masked.length; i++) {
    const ch = masked[i];
    if (ch === '\\') {
      if (/^\\begin\s*\{/.test(masked.slice(i, i + 10))) envDepth++;
      else if (/^\\end\s*\{/.test(masked.slice(i, i + 8))) envDepth = Math.max(0, envDepth - 1);
      i++;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') depth = Math.max(0, depth - 1);
    else if (ch === '&' && depth === 0 && envDepth === 0) { parts.push(text.slice(last, i)); last = i + 1; }
  }
  parts.push(text.slice(last));
  return parts;
}

function splitRows(text) {
  const masked = maskIgnored(text);
  const rows = [];
  let depth = 0, envDepth = 0, last = 0;
  for (let i = 0; i < masked.length; i++) {
    const ch = masked[i];
    if (ch === '\\') {
      if (masked[i + 1] === '\\' && depth === 0 && envDepth === 0) {
        let j = i + 2;
        if (masked[j] === '*') j++;
        let k = j;
        while (masked[k] === ' ' || masked[k] === '\t') k++;
        if (masked[k] === '[') { const be = balancedEnd(masked, k, '[', ']'); if (be > 0) j = be; }
        rows.push({ text: text.slice(last, i), sep: text.slice(i, j) });
        i = j - 1;
        last = j;
        continue;
      }
      if (/^\\begin\s*\{/.test(masked.slice(i, i + 10))) envDepth++;
      else if (/^\\end\s*\{/.test(masked.slice(i, i + 8))) envDepth = Math.max(0, envDepth - 1);
      i++;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') depth = Math.max(0, depth - 1);
  }
  const rest = text.slice(last);
  if (rest.trim()) rows.push({ text: rest, sep: '' });
  return rows;
}

const RULE_RE = /^\s*\\(?:hline|toprule|midrule|bottomrule|cline|cmidrule|specialrule|addlinespace|hdashline|morecmidrules|endhead|endfirsthead|endfoot|endlastfoot)\b[^\n]*$/;
const isRuleLine = (t) => RULE_RE.test(maskIgnored(t)) && splitCells(t).length === 1;

// Format the environment E (offsets in src) with its \begin line at indent ind.
// Returns the replacement for src[E.s, E.e).
export function formatAlignEnv(src, E, ind = null) {
  if (ind == null) {
    const ls = lineStartOf(src, E.s);
    ind = src.slice(ls, E.s).trim() === '' ? (/^[ \t]*/.exec(src.slice(ls, E.s)) || [''])[0] : '';
  }
  const text = src.slice(E.s, E.e);
  const bodyS = E.bodyS - E.s, bodyE = E.bodyE - E.s;
  let p = bodyS;
  let args = '';
  for (;;) {
    let q = p;
    while (text[q] === ' ' || text[q] === '\t') q++;
    if ((text[q] === '[' || text[q] === '{') && q < bodyE) {
      const be = text[q] === '[' ? balancedEnd(text, q, '[', ']') : balancedEnd(text, q);
      if (be < 0 || be > bodyE) break;
      args += text.slice(p, be);
      p = be;
      continue;
    }
    break;
  }
  const head = text.slice(0, bodyS) + args.trimStart();
  const body = text.slice(p, bodyE);
  const tail = text.slice(bodyE);
  const inner = formatBody(body, ind + '  ');
  let out = head;
  if (inner.length) out += '\n' + inner.join('\n') + '\n' + ind;
  out += tail;
  return out;
}

function formatBody(body, ind) {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const units = [];
  for (let i = 0; i < lines.length; i++) {
    const bm = /^\s*\\begin\s*\{([^{}]+)\}/.exec(maskIgnored(lines[i]));
    if (bm) {
      const name = bm[1].trim();
      let depth = 0, found = -1;
      for (let j = i; j < lines.length && found < 0; j++) {
        const ml = maskIgnored(lines[j]);
        const reBE = /\\(begin|end)\s*\{([^{}]+)\}/g;
        for (let m; (m = reBE.exec(ml));) {
          if (m[2].trim() !== name) continue;
          if (m[1] === 'begin') depth++;
          else if (--depth === 0) { found = j; break; }
        }
      }
      if (found > i) {
        units.push({ env: { name, lines: lines.slice(i, found + 1) } });
        i = found;
        continue;
      }
    }
    units.push({ line: lines[i] });
  }
  const groups = [];
  let g = null;
  const close = () => { if (g) { groups.push({ rows: g }); g = null; } };
  for (const u of units) {
    if (u.env) { close(); groups.push(u); continue; }
    const t = u.line;
    if (!t.trim()) { close(); groups.push({ blank: true }); continue; }
    if (isRuleLine(t)) { close(); groups.push({ rule: t.trim() }); continue; }
    if (/^\s*\\(?:end|begin)\s*\{/.test(maskIgnored(t))) { close(); groups.push({ plain: t.trim() }); continue; }
    (g || (g = [])).push(t);
  }
  close();

  const out = [];
  for (const G of groups) {
    if (G.blank) { out.push(''); continue; }
    if (G.rule) { out.push(ind + G.rule); continue; }
    if (G.plain) { out.push(ind + G.plain); continue; }
    if (G.env) {
      const block = G.env.lines;
      const innerText = block.join('\n');
      const lead = innerText.search(/\S/);
      if (ALIGN_ENVS.has(G.env.name)) {
        const E2 = scanEnvironments(innerText).find((x) => x.s === lead && x.name === G.env.name);
        if (E2) { out.push(...formatAlignEnv(innerText, E2, ind).split('\n')); continue; }
      }
      out.push(...reindentBlock(block, ind));
      continue;
    }
    out.push(...formatRows(G.rows, ind));
  }
  return out;
}

function reindentBlock(lines, ind) {
  const out = [];
  let depth = 0;
  for (const ln of lines) {
    const t = ln.trim();
    if (!t) { out.push(''); continue; }
    const ml = maskIgnored(t);
    const startsClose = /^\\end\s*\{/.test(ml);
    if (startsClose) depth = Math.max(0, depth - 1);
    out.push(ind + '  '.repeat(depth) + t);
    const opens = (ml.match(/\\begin\s*\{[^{}]+\}/g) || []).length;
    const ends = (ml.match(/\\end\s*\{[^{}]+\}/g) || []).length;
    depth += opens - ends + (startsClose ? 1 : 0);
    if (depth < 0) depth = 0;
  }
  return out;
}

function formatRows(lines, ind) {
  const joined = lines.map((l) => l.trim()).join('\n');
  const rows = splitRows(joined);
  const parsed = rows.map((r) => ({
    cells: splitCells(r.text).map((c) => {
      const t = c.trim();
      // a cell holding a nested environment keeps its own line breaks
      return /\\begin\s*\{/.test(t) ? t : t.replace(/[ \t]*\n[ \t]*/g, ' ');
    }),
    sep: r.sep,
  }));
  const ncol = Math.max(0, ...parsed.map((r) => r.cells.length));
  const width = new Array(ncol).fill(0);
  for (const r of parsed) {
    if (r.cells.length < 2) continue;
    for (let c = 0; c < r.cells.length - 1; c++) width[c] = Math.max(width[c], r.cells[c].length);
  }
  return parsed.map((r) => {
    let s;
    if (r.cells.length > 1) s = r.cells.map((c, i) => (i < r.cells.length - 1 ? c + ' '.repeat(width[i] - c.length) : c)).join(' & ');
    else s = r.cells[0] || '';
    s = s.replace(/[ \t]+$/, '');
    const sep = r.sep ? (s ? ' ' : '') + r.sep : '';
    return s || sep ? ind + s + sep : '';
  });
}

// ---- 4b. comment stripping -------------------------------------------------------------------------

const VERB_ENVS = ['verbatim', 'verbatim*', 'lstlisting', 'minted', 'comment', 'Verbatim', 'Verbatim*', 'alltt', 'filecontents', 'filecontents*', 'luacode', 'pycode'];

// Regions [s, e) where % is literal: verbatim-like environments, \verb, \url / \href / \path.
function literalRegions(src) {
  const out = [];
  for (const env of VERB_ENVS) {
    const esc = env.replace(/\*/g, '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}[\\s\\S]*?(?:\\\\end\\{' + esc + '\\}|$)', 'g');
    for (let m; (m = re.exec(src));) out.push([m.index, m.index + m[0].length]);
  }
  const verbRe = /\\(?:verb|lstinline|mintinline)\*?([^A-Za-z\s\n{])/g;
  for (let m; (m = verbRe.exec(src));) {
    const end = src.indexOf(m[1], m.index + m[0].length);
    if (end > 0) { out.push([m.index, end + 1]); verbRe.lastIndex = end + 1; }
  }
  const urlRe = /\\(?:url|path|href|nolinkurl)\s*(\{|\|)/g;
  for (let m; (m = urlRe.exec(src));) {
    const open = m.index + m[0].length - 1;
    if (m[1] === '{') {
      let depth = 0, e = -1;
      for (let i = open; i < src.length && src[i] !== '\n'; i++) {
        if (src[i] === '\\') { i++; continue; }
        if (src[i] === '{') depth++;
        else if (src[i] === '}') { depth--; if (!depth) { e = i + 1; break; } }
      }
      if (e > 0) { out.push([open, e]); urlRe.lastIndex = e; }
    } else {
      const end = src.indexOf('|', open + 1);
      if (end > 0) { out.push([open, end + 1]); urlRe.lastIndex = end + 1; }
    }
  }
  return out;
}

// Strip comments in [from, to). Comment-only lines go whole (with their line break); trailing
// comments go from the spaces before % to the line end. Returns { edits, count }.
export function stripCommentsEdits(src, from, to) {
  const lit = literalRegions(src);
  const inLit = (i) => lit.some(([s, e]) => i >= s && i < e);
  const edits = [];
  let count = 0;
  let ls = lineStartOf(src, from);
  while (ls < to) {
    let le = src.indexOf('\n', ls);
    const hasNl = le >= 0;
    if (!hasNl) le = src.length;
    let c = -1;
    for (let i = ls; i < le; i++) {
      if (src[i] === '\\') { i++; continue; }
      if (src[i] === '%' && !inLit(i)) { c = i; break; }
    }
    if (c >= 0) {
      const before = src.slice(ls, c);
      const contentEnd = src[le - 1] === '\r' ? le - 1 : le;
      if (!before.trim()) {
        const endIncl = hasNl ? le + 1 : le;
        if (ls >= from && le <= to) { edits.push({ s: ls, e: endIncl, t: '' }); count++; }
        else {
          const s = Math.max(c, from), e = Math.min(contentEnd, to);
          if (e > s && c < to) { edits.push({ s, e, t: '' }); count++; }
        }
      } else if (c < to) {
        let s = c;
        while (s > ls && (src[s - 1] === ' ' || src[s - 1] === '\t')) s--;
        s = Math.max(s, from);
        const e = Math.min(contentEnd, to);
        if (e > s) { edits.push({ s, e, t: '' }); count++; }
      }
    }
    if (!hasNl) break;
    ls = le + 1;
  }
  return { edits, count };
}
