// Power-user UI/UX wave 52: Typography Ties, Math Operators & Line-Break Hygiene (Tell Me only).
//   - Insert Non-Breaking Ties After Short Words (Fig.~, Eq.~, a~)
//   - Replace Bare Math Operators (sin -> \sin, log -> \log)
//   - Audit Manual Line Breaks (\\) & Typography Pitfalls (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, groupEnd } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// ---- shared ------------------------------------------------------------------------------------

function bodyRange(src, masked) {
  const end = preambleEnd(src);
  let s = 0;
  if (end >= 0) {
    const m = /\\begin\{document\}/.exec(masked.slice(end));
    s = m ? end + m.index + m[0].length : end;
  }
  const e = masked.indexOf('\\end{document}', s);
  return [s, e >= 0 ? e : src.length];
}

function scanRange(src, masked, selA, selB) {
  const [bs, be] = bodyRange(src, masked);
  const a = Math.min(selA || 0, selB || 0), b = Math.max(selA || 0, selB || 0);
  if (b > a) return [Math.max(0, a), Math.min(src.length, b), true];
  return [bs, be, false];
}

const MATH_ENVS = 'equation|equation\\*|align|align\\*|alignat|alignat\\*|gather|gather\\*|multline|multline\\*|flalign|flalign\\*|displaymath|math|eqnarray|eqnarray\\*|split|cases|dcases|aligned|alignedat|gathered|array|subequations';

// Math regions in [from, to): [{ s, e }] (s at the opening delimiter / \begin)
function mathRegions(masked, from, to) {
  const out = [];
  const envRe = new RegExp('\\\\begin\\{(' + MATH_ENVS + ')\\}([\\s\\S]*?)(?:\\\\end\\{\\1\\}|$)', 'g');
  envRe.lastIndex = from;
  let m;
  while ((m = envRe.exec(masked)) && m.index < to) out.push({ s: m.index, e: Math.min(to, m.index + m[0].length), env: true });
  const inEnv = (i) => out.some((r) => i >= r.s && i < r.e);
  let i = from;
  while (i < to) {
    const c = masked[i];
    if (c === '\\') {
      const n = masked[i + 1];
      if ((n === '(' || n === '[') && !inEnv(i)) {
        const close = n === '(' ? '\\)' : '\\]';
        const k = masked.indexOf(close, i + 2);
        const e = k >= 0 && k < to ? k + 2 : to;
        out.push({ s: i, e });
        i = e;
        continue;
      }
      i += 2;
      continue;
    }
    if (c === '$' && !inEnv(i)) {
      const dbl = masked[i + 1] === '$';
      const open = dbl ? '$$' : '$';
      let k = i + open.length;
      let e = -1;
      while (k < to) {
        if (masked[k] === '\\') { k += 2; continue; }
        if (masked.startsWith(open, k)) { e = k + open.length; break; }
        if (!dbl && masked[k] === '\n' && masked[k + 1] === '\n') break;
        k++;
      }
      if (e < 0) { i += open.length; continue; }
      out.push({ s: i, e });
      i = e;
      continue;
    }
    i++;
  }
  return out.sort((x, y) => x.s - y.s);
}

// Blank out [s, e) keeping newlines
function blankRange(chars, s, e) {
  for (let i = Math.max(0, s); i < Math.min(chars.length, e); i++) if (chars[i] !== '\n') chars[i] = ' ';
}

// ---- 1. Insert Non-Breaking Ties After Short Words ---------------------------------------------

const TIE_ABBR = ['Fig', 'Figs', 'Tab', 'Tabs', 'Eq', 'Eqs', 'Eqn', 'Sec', 'Secs', 'Ch', 'Chap', 'App', 'No', 'Nos', 'Thm', 'Prop', 'Lem', 'Cor', 'Def', 'Vol', 'pp', 'p'];

export function tieShortWordsEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const [from, to, inSel] = scanRange(src, masked, selA, selB);
  const chars = masked.split('');
  for (const r of mathRegions(masked, from, to)) blankRange(chars, r.s, r.e);
  const scan = chars.join('');
  const hits = [];
  // abbreviations: "Fig. " (the space right after the period)
  const abbrRe = new RegExp('(^|[^A-Za-z\\\\@.])(' + TIE_ABBR.join('|') + ')\\. (?=[A-Za-z0-9\\\\(\[~]?[A-Za-z0-9\\\\(\[])', 'g');
  let m;
  abbrRe.lastIndex = from;
  while ((m = abbrRe.exec(scan)) && m.index < to) {
    const sp = m.index + m[0].length - 1;
    if (sp >= from && sp < to && scan[sp] === ' ') hits.push({ pos: sp, what: m[2] + '.' });
    abbrRe.lastIndex = m.index + m[1].length + 1;
  }
  // standalone "a " / "I " before a word
  const wordRe = /(^|[^A-Za-z0-9\\@.'’-])([aI]) (?=[A-Za-z]|\\(?!\\))/g;
  wordRe.lastIndex = from;
  while ((m = wordRe.exec(scan)) && m.index < to) {
    const sp = m.index + m[0].length - 1;
    if (sp >= from && sp < to && scan[sp] === ' ') hits.push({ pos: sp, what: m[2] });
    wordRe.lastIndex = m.index + m[1].length + 1;
  }
  hits.sort((x, y) => x.pos - y.pos);
  const seen = new Set();
  const edits = [];
  for (const h of hits) {
    if (seen.has(h.pos) || src[h.pos] !== ' ') continue;
    seen.add(h.pos);
    edits.push({ s: h.pos, e: h.pos + 1, t: '~' });
  }
  return { edits, count: edits.length, inSel };
}

// ---- 2. Replace Bare Math Operators ------------------------------------------------------------

const OPS = ['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'sinh', 'cosh', 'tanh', 'arcsin', 'arccos', 'arctan', 'log', 'ln', 'lg', 'exp', 'lim', 'liminf', 'limsup', 'max', 'min', 'sup', 'inf', 'det', 'dim', 'ker', 'deg', 'gcd', 'arg', 'Pr'];
const OP_SET = new Set(OPS);
const TEXT_CMDS = /^(text|textrm|textit|textbf|textsf|texttt|mathrm|mbox|hbox|operatorname|operatorname\*|textnormal|emph|intertext|shortintertext)$/;

function backslashesBefore(t, i) {
  let n = 0;
  while (i - 1 - n >= 0 && t[i - 1 - n] === '\\') n++;
  return n;
}

// Bare operator words inside math in [from, to): [{ s, e, word }]
function bareOperators(src, masked, from, to) {
  const out = [];
  for (const r of mathRegions(masked, Math.max(0, from - 4000), Math.min(masked.length, to + 4000))) {
    const rs = Math.max(r.s, 0), re = Math.min(r.e, masked.length);
    let i = rs;
    while (i < re) {
      const c = masked[i];
      if (c === '\\') {
        const mm = /^\\([A-Za-z@]+)\*?/.exec(masked.slice(i, i + 40));
        if (mm) {
          let j = i + mm[0].length;
          if (TEXT_CMDS.test(mm[1])) {
            while (j < re && /\s/.test(masked[j])) j++;
            if (masked[j] === '[') { const n = groupEnd(masked, j); if (n > 0) j = n; while (j < re && /\s/.test(masked[j])) j++; }
            if (masked[j] === '{') { const n = groupEnd(masked, j); j = n > 0 ? n : re; }
          }
          i = j;
          continue;
        }
        i += 2;
        continue;
      }
      if (/[A-Za-z]/.test(c)) {
        let j = i;
        while (j < re && /[A-Za-z]/.test(masked[j])) j++;
        const w = masked.slice(i, j);
        const prev = i > 0 ? masked[i - 1] : '';
        if (OP_SET.has(w) && i >= from && j <= to && !/[0-9]/.test(prev) && src.slice(i, j) === w) out.push({ s: i, e: j, word: w });
        i = j;
        continue;
      }
      i++;
    }
  }
  return out;
}

export function normalizeMathOperatorsEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const [from, to, inSel] = scanRange(src, masked, selA, selB);
  const found = bareOperators(src, masked, from, to);
  const edits = found.map((o) => ({ s: o.s, e: o.e, t: '\\' + o.word }));
  return { edits, count: edits.length, inSel, words: found.map((o) => o.word) };
}

// ---- 3. Audit Manual Line Breaks & Typography Pitfalls (read-only) ------------------------------

const SKIP_ENVS = /^(tabular|tabular\*|tabularx|tabulary|longtable|supertabular|array|align|align\*|alignat|alignat\*|flalign|flalign\*|gather|gather\*|multline|multline\*|eqnarray|eqnarray\*|split|cases|dcases|aligned|alignedat|gathered|verse|tikzpicture|matrix|pmatrix|bmatrix|vmatrix|Vmatrix|Bmatrix|smallmatrix|lstlisting|verbatim|minted|algorithmic|algorithm|tabbing|eqnarray)$/;

// Positions inside environments where manual \\ is legitimate (tables, math alignments, verse...)
function skipEnvRanges(masked) {
  const out = [];
  const stack = [];
  const re = /\\(begin|end)\{([A-Za-z*]+)\}/g;
  let m;
  while ((m = re.exec(masked))) {
    if (m[1] === 'begin') stack.push({ name: m[2], s: m.index });
    else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === m[2]) {
          const it = stack.splice(k, 1)[0];
          if (SKIP_ENVS.test(it.name)) out.push({ s: it.s, e: m.index + m[0].length });
          break;
        }
      }
    }
  }
  for (const it of stack) if (SKIP_ENVS.test(it.name)) out.push({ s: it.s, e: masked.length });
  return out;
}

export function auditTypography(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);
  const maths = mathRegions(masked, bs, be);
  const skips = skipEnvRanges(masked);
  const inAny = (list, i) => list.some((r) => i >= r.s && i < r.e);
  const rows = [];
  const counts = { linebreak: 0, spacing: 0, operator: 0, blank: 0, hyphen: 0 };

  // manual \\ in prose paragraphs
  for (let i = bs; i < be - 1; i++) {
    if (masked[i] !== '\\' || masked[i + 1] !== '\\') continue;
    if (backslashesBefore(masked, i) % 2 === 1) continue;
    const lb = masked.lastIndexOf('\n', i) + 1;
    const lineStart = /^\s*$/.test(masked.slice(lb, i));
    if (!inAny(skips, i) && !inAny(maths, i) && !lineStart) {
      const line = lineOf(src, i);
      counts.linebreak++;
      rows.push({ pos: i, line, kind: 'linebreak', title: 'Manual line break \\\\ in a paragraph', detail: 'line ' + line + ' · WARN · use a blank line (new paragraph) or \\linebreak instead of forcing a line break' });
    }
    i++;
  }

  // manual vertical spacing
  const spRe = /\\(vspace\*?|smallskip|medskip|bigskip)(?![A-Za-z@])/g;
  spRe.lastIndex = bs;
  let m;
  while ((m = spRe.exec(masked)) && m.index < be) {
    if (inAny(skips, m.index)) continue;
    const line = lineOf(src, m.index);
    counts.spacing++;
    rows.push({ pos: m.index, line, kind: 'spacing', title: 'Manual spacing \\' + m[1], detail: 'line ' + line + ' · NOTE · prefer structural spacing (sections, floats, lists) over manual vertical space' });
  }

  // bare math operators
  for (const o of bareOperators(src, masked, bs, be)) {
    const line = lineOf(src, o.s);
    counts.operator++;
    rows.push({ pos: o.s, line, kind: 'operator', title: 'Bare math operator "' + o.word + '" (use \\' + o.word + ')', detail: 'line ' + line + ' · WARN · upright operator names need a backslash' });
  }

  // prose scan (outside math) for consecutive blank lines and spaced double hyphens
  const chars = masked.split('');
  for (const r of maths) blankRange(chars, r.s, r.e);
  for (const r of skips) blankRange(chars, r.s, r.e);
  const prose = chars.join('');
  const blankRe = /\n[ \t]*\n([ \t]*\n)+/g;
  blankRe.lastIndex = bs;
  while ((m = blankRe.exec(prose)) && m.index < be) {
    if (prose.slice(m.index, m.index + m[0].length) !== src.slice(m.index, m.index + m[0].length)) continue;
    const line = lineOf(src, m.index + 1);
    counts.blank++;
    rows.push({ pos: m.index + 1, line, kind: 'blank', title: 'Consecutive blank lines', detail: 'line ' + line + ' · NOTE · one blank line already starts a new paragraph' });
  }
  const hyRe = /(^|\s)--(?=\s|$)/gm;
  hyRe.lastIndex = bs;
  while ((m = hyRe.exec(prose)) && m.index < be) {
    const pos = m.index + m[1].length;
    const line = lineOf(src, pos);
    counts.hyphen++;
    rows.push({ pos, line, kind: 'hyphen', title: 'Spaced double hyphen " -- "', detail: 'line ' + line + ' · NOTE · an en dash (--) is set without surrounding spaces' });
  }

  rows.sort((x, y) => x.pos - y.pos);
  return { rows, counts, total: rows.length };
}

export function openTypographyAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTypography(src);
  if (!r.total) {
    if (app.toast) app.toast('No manual line breaks or typography pitfalls found in this document.');
    return true;
  }
  const c = r.counts;
  const summary = 'Typography audit: ' + c.linebreak + ' manual \\\\ · ' + c.spacing + ' manual spacing · ' + c.operator
    + ' bare operator' + (c.operator === 1 ? '' : 's') + ' · ' + c.blank + ' consecutive blanks · ' + c.hyphen + ' spaced --';
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-type-audit52', 'Audit Manual Line Breaks & Typography Pitfalls', summary, rows, 'No typography pitfalls found.');
}
