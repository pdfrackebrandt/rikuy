// Power-user UI/UX wave 60: Multi-line equation alignment & piecewise cases ergonomics (Tell Me only).
//   - Insert Piecewise cases Scaffold
//   - Toggle equation / align Environment
//   - Audit Multi-line Equations & Breaks (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// All \begin{env}...\end{env} pairs (nesting-aware) whose name is in names.
export function findEnvironments(src, names) {
  const masked = maskIgnoredExtended(src);
  const re = /\\(begin|end)\s*\{([A-Za-z]+\*?)\}/g;
  const stack = [];
  const out = [];
  for (let m; (m = re.exec(masked));) {
    if (m[1] === 'begin') {
      stack.push({ name: m[2], start: m.index, bodyStart: m.index + m[0].length });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name === m[2]) {
          const b = stack[i];
          stack.length = i;
          if (names.includes(b.name)) out.push({ name: b.name, start: b.start, bodyStart: b.bodyStart, bodyEnd: m.index, end: m.index + m[0].length });
          break;
        }
      }
    }
  }
  return out.sort((x, y) => x.start - y.start);
}

const MATH_ENVS = ['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*', 'displaymath', 'math', 'aligned', 'split', 'flalign', 'flalign*', 'alignat', 'alignat*'];

// Is position p inside math (inline/display delimiters or a math environment)?
export function inMath(src, p) {
  for (const e of findEnvironments(src, MATH_ENVS)) {
    if (p >= e.bodyStart && p <= e.bodyEnd) return true;
  }
  const masked = maskIgnoredExtended(src);
  let dollars = 0, display = false, paren = false, bracket = false;
  for (let i = 0; i < p; i++) {
    const c = masked[i];
    if (c === '\\') {
      const n = masked[i + 1];
      if (n === '(') paren = true;
      else if (n === ')') paren = false;
      else if (n === '[') bracket = true;
      else if (n === ']') bracket = false;
      i++;
      continue;
    }
    if (c === '$') {
      if (masked[i + 1] === '$') { display = !display; i++; }
      else dollars ^= 1;
    }
  }
  return !!(dollars || display || paren || bracket);
}

function padBlock(src, a, b, block, eol) {
  const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
  const post = b < src.length && src[b] !== '\n' ? eol : '';
  return pre + block + post;
}

// ---- 1. Insert Piecewise cases Scaffold ---------------------------------------------------------

export function insertPiecewiseCasesEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const sel = src.slice(a, b).trim();
  const first = sel || 'x';
  const second = sel ? '\\dots' : '-x';
  const cond = sel ? '\\dots' : 'x \\ge 0';
  let block = '\\begin{cases}' + eol
    + '  ' + first + ' & \\text{if } ' + cond + ' \\\\' + eol
    + '  ' + second + ' & \\text{otherwise}' + eol
    + '\\end{cases}';
  const math = inMath(src, a) && inMath(src, b);
  if (!math) block = '\\[' + eol + block + eol + '\\]';
  const text = padBlock(src, a, b, block, eol);
  const at = a + text.indexOf(first + ' &');
  return { edits: [{ s: a, e: b, t: text }], sel: { a: at, b: at + first.length }, wrappedMath: !math };
}

// ---- 2. Toggle equation / align Environment -----------------------------------------------------

const REL = /^\\(leq|geq|approx|equiv|le|ge)(?![A-Za-z])/;

// Top-level (brace depth 0) markers in an environment body.
function scanBody(body) {
  const masked = maskIgnoredExtended(body);
  let depth = 0;
  const amps = [];
  const breaks = [];
  let rel = -1;
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') {
      if (masked[i + 1] === '\\') { if (depth === 0) breaks.push(i); i++; continue; }
      if (depth === 0 && rel < 0) { const m = REL.exec(masked.slice(i, i + 8)); if (m) rel = i; }
      i++;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth = Math.max(0, depth - 1);
    else if (c === '&' && depth === 0) amps.push(i);
    else if (c === '=' && depth === 0 && rel < 0) rel = i;
  }
  return { amps, breaks, rel };
}

export function toggleEquationAlignEdits(src, pos) {
  src = String(src || '');
  const envs = findEnvironments(src, ['equation', 'equation*', 'align', 'align*'])
    .filter((e) => pos >= e.start && pos <= e.end)
    .sort((x, y) => (x.end - x.start) - (y.end - y.start));
  if (!envs.length) return { error: 'none' };
  const env = envs[0];
  const body = src.slice(env.bodyStart, env.bodyEnd);
  const star = env.name.endsWith('*') ? '*' : '';
  const openLen = ('\\begin{' + env.name + '}').length;
  const closeStart = env.bodyEnd;
  const scan = scanBody(body);

  if (env.name.startsWith('equation')) {
    const edits = [
      { s: env.start, e: env.start + openLen, t: '\\begin{align' + star + '}' },
      { s: closeStart, e: env.end, t: '\\end{align' + star + '}' },
    ];
    let added = false;
    if (!scan.amps.length && scan.rel >= 0) {
      edits.push({ s: env.bodyStart + scan.rel, e: env.bodyStart + scan.rel, t: '&' });
      added = true;
    }
    return { edits, from: env.name, to: 'align' + star, addedAmp: added };
  }

  // align -> equation only for a single row
  const meaningfulBreaks = scan.breaks.filter((bi) => {
    const after = body.slice(bi + 2).replace(/^\s*(\[[^\]]*\])?/, '');
    return after.trim().length > 0;
  });
  if (meaningfulBreaks.length) return { error: 'multirow', rows: meaningfulBreaks.length + 1 };
  const edits = [
    { s: env.start, e: env.start + openLen, t: '\\begin{equation' + star + '}' },
    { s: closeStart, e: env.end, t: '\\end{equation' + star + '}' },
  ];
  if (scan.amps.length) {
    const ai = scan.amps[0];
    let s = ai, e = ai + 1;
    edits.push({ s: env.bodyStart + s, e: env.bodyStart + e, t: '' });
  }
  return { edits, from: env.name, to: 'equation' + star };
}

// ---- 3. Audit Multi-line Equations & Breaks (read-only) ------------------------------------------

const MULTI = ['align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*', 'flalign', 'flalign*'];

export function auditMultilineEquations(src) {
  src = String(src || '');
  const envs = findEnvironments(src, MULTI);
  const rows = [];
  for (const env of envs) {
    const body = src.slice(env.bodyStart, env.bodyEnd);
    const masked = maskIgnoredExtended(body);
    const line = lineOf(src, env.start);
    if (env.name.startsWith('eqnarray')) {
      rows.push({ kind: 'eqnarray', title: 'Legacy ' + env.name + ' environment', detail: 'Line ' + line + ': use align' + (env.name.endsWith('*') ? '*' : '') + ' from amsmath instead of ' + env.name + '.', pos: env.start, line });
    }
    // trailing \\ right before \end
    const m = /\\\\(\s*\[[^\]]*\])?\s*$/.exec(masked);
    if (m && masked.slice(0, m.index).trim()) {
      const p = env.bodyStart + m.index;
      rows.push({ kind: 'trailing-break', title: 'Trailing \\\\ before \\end{' + env.name + '}', detail: 'Line ' + lineOf(src, p) + ': a row break right before \\end{' + env.name + '} adds an empty row.', pos: p, line: lineOf(src, p) });
    }
    // multi-row align rows missing &
    if (env.name.startsWith('align') || env.name.startsWith('flalign')) {
      const parts = [];
      let depth = 0, last = 0;
      for (let i = 0; i < masked.length; i++) {
        const c = masked[i];
        if (c === '\\') {
          if (masked[i + 1] === '\\') {
            if (depth === 0) {
              parts.push([last, i]);
              let j = i + 2;
              const mm = /^\s*\[[^\]]*\]/.exec(masked.slice(j));
              if (mm) j += mm[0].length;
              last = j;
            }
            i++;
            continue;
          }
          i++;
          continue;
        }
        if (c === '{') depth++;
        else if (c === '}') depth = Math.max(0, depth - 1);
      }
      parts.push([last, masked.length]);
      const nonEmpty = parts.filter(([s, e]) => masked.slice(s, e).replace(/\\(nonumber|notag)\b/g, '').trim());
      if (nonEmpty.length > 1) {
        for (const [s, e] of nonEmpty) {
          const seg = scanBody(masked.slice(s, e));
          if (!seg.amps.length) {
            const lead = masked.slice(s, e).search(/\S/);
            const p = env.bodyStart + s + Math.max(0, lead);
            rows.push({ kind: 'missing-amp', title: 'Multi-row ' + env.name + ' row missing &', detail: 'Line ' + lineOf(src, p) + ': alignment rows normally carry & before the relation (e.g. &=).', pos: p, line: lineOf(src, p) });
          }
        }
      }
    }
    // \nonumber / \notag inside starred environments
    if (env.name.endsWith('*')) {
      const re = /\\(nonumber|notag)(?![A-Za-z])/g;
      for (let mm; (mm = re.exec(masked));) {
        const p = env.bodyStart + mm.index;
        rows.push({ kind: 'notag-starred', title: '\\' + mm[1] + ' inside ' + env.name, detail: 'Line ' + lineOf(src, p) + ': ' + env.name + ' is already unnumbered; \\' + mm[1] + ' has no effect.', pos: p, line: lineOf(src, p) });
      }
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { envs: envs.length, rows };
}

export function openMultilineEquationsAudit(app, f, src) {
  const res = auditMultilineEquations(src);
  const n = res.rows.length;
  const summary = n + ' multi-line equation ' + (n === 1 ? 'issue' : 'issues') + ' across ' + res.envs + ' ' + (res.envs === 1 ? 'environment' : 'environments');
  const empty = res.envs === 0
    ? 'No align, gather, multline, or eqnarray environments found in ' + f + '.'
    : 'Multi-line equations look clean (' + res.envs + ' ' + (res.envs === 1 ? 'environment' : 'environments') + ' checked).';
  return openAuditPop(app, f, 'pop-eqalign60', 'Multi-line Equations & Breaks Audit', summary, res.rows, empty);
}
