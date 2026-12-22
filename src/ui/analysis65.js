// Power-user UI/UX wave 65: Set Theory, Calculus & Real-Analysis Notation Ergonomics (Tell Me only).
//   - Insert Set-Builder Notation Scaffold (\left\{ x \in \mathbb{R} \;\middle|\; x > 0 \right\})
//   - Insert or Cycle Sum / Prod / Int / Lim (\sum -> \prod -> \int -> \lim -> \sum)
//   - Audit Calculus & Set Notation (read-only)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { mathRegions, mathRegionAt, bodyStartOf } from './statnot62.js';

function isEscaped(s, idx) {
  let bs = 0;
  for (let k = idx - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

// ---- 1. Insert Set-Builder Notation Scaffold ------------------------------------------------------

export function insertSetBuilderEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const inMath = !!mathRegionAt(mathRegions(masked), a, b);
  const pred = b > a ? src.slice(a, b).trim() : 'x > 0';
  const core = '\\left\\{ x \\in \\mathbb{R} \\;\\middle|\\; ' + pred + ' \\right\\}';
  const text = inMath ? core : '$' + core + '$';
  const inner = text.indexOf(pred, text.indexOf('\\middle|') + 8);
  return {
    ok: true, inMath, pred, fromSelection: b > a,
    edits: [{ s: a, e: b, t: text }],
    sel: { a: a + inner, b: a + inner + pred.length },
  };
}

// ---- 2. Insert or Cycle Sum / Prod / Int / Lim ---------------------------------------------------

const BIG_OPS = ['sum', 'prod', 'int', 'lim'];
const CANON = {
  sum: { sub: 'i=1', sup: 'N' },
  prod: { sub: 'i=1', sup: 'N' },
  int: { sub: 'a', sup: 'b' },
  lim: { sub: 'n \\to \\infty', sup: null },
};

// Read a balanced {...} group starting at i. Returns [innerStart, innerEnd, afterEnd] or null.
function braceGroup(s, i) {
  if (s[i] !== '{') return null;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return [i + 1, j, j + 1]; }
  }
  return [i + 1, s.length, s.length];
}

// Read a script argument at i: {...}, \cmd, or a single character. Returns [s, e] (content) and end.
function scriptArg(s, i) {
  if (s[i] === '{') { const g = braceGroup(s, i); return { s: g[0], e: g[1], end: g[2] }; }
  if (s[i] === '\\') {
    let j = i + 1;
    if (/[A-Za-z]/.test(s[j] || '')) { while (j < s.length && /[A-Za-z]/.test(s[j])) j++; } else j++;
    return { s: i, e: j, end: j };
  }
  return { s: i, e: i + 1, end: i + 1 };
}

// All big operators in the masked source: [{ kind, s, e (end incl. scripts), sub, sup, limits }]
export function findBigOps(masked) {
  const out = [];
  const re = /\\(sum|prod|int|lim)(?![A-Za-z])/g;
  for (let m; (m = re.exec(masked));) {
    const op = { kind: m[1], s: m.index, cmdEnd: m.index + m[0].length, sub: null, sup: null, limits: false };
    let i = op.cmdEnd;
    if (masked[i] === '\\' && /^\\limits(?![A-Za-z])/.test(masked.slice(i, i + 8))) { op.limits = true; i += 7; }
    for (let guard = 0; guard < 2; guard++) {
      let k = i;
      while (masked[k] === ' ' || masked[k] === '\t') k++;
      if ((masked[k] === '_' || masked[k] === '^') && k + 1 < masked.length) {
        const which = masked[k];
        const arg = scriptArg(masked, k + 1);
        if (which === '_') { if (!op.sub) op.sub = { s: arg.s, e: arg.e }; }
        else if (!op.sup) op.sup = { s: arg.s, e: arg.e };
        i = arg.end;
      } else break;
    }
    op.e = i;
    out.push(op);
  }
  return out;
}

function normScript(t) {
  return String(t || '').replace(/\\(?:left|right|,|;|!| )/g, '').replace(/[{}\s]/g, '');
}

export function insertOrCycleBigOpEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const ops = findBigOps(masked);
  const hit = ops.find((o) => (a >= o.s && a <= o.e && b <= o.e) || (a < o.e && b > o.s && b <= o.e && a >= o.s));
  if (hit) {
    const idx = BIG_OPS.indexOf(hit.kind);
    const next = BIG_OPS[(idx + 1) % BIG_OPS.length];
    const sub = hit.sub ? src.slice(hit.sub.s, hit.sub.e) : null;
    const sup = hit.sup ? src.slice(hit.sup.s, hit.sup.e) : null;
    const scriptsCanonical = (kind) => {
      const c = CANON[kind];
      return (sub == null || normScript(sub) === normScript(c.sub)) && (sup == null || c.sup == null || normScript(sup) === normScript(c.sup));
    };
    // Keep custom limits while the shape stays the same (sum <-> prod, or any operator with its own limits);
    // switch to the target's canonical limits when the current ones are the source operator's defaults.
    let newSub = sub, newSup = sup;
    const c = CANON[next];
    const useCanon = (next === 'lim') ? (sub == null || scriptsCanonical(hit.kind))
      : ((sub == null && sup == null) || (scriptsCanonical(hit.kind) && hit.kind !== 'sum' && hit.kind !== 'prod') || (scriptsCanonical(hit.kind) && (next === 'int')));
    if (useCanon) { newSub = c.sub; newSup = c.sup; }
    if (next === 'lim') newSup = null;
    let text = '\\' + next + (hit.limits ? '\\limits' : '');
    if (newSub != null) text += '_{' + newSub + '}';
    if (newSup != null) text += '^{' + newSup + '}';
    return {
      ok: true, action: 'cycle', from: hit.kind, to: next,
      edits: [{ s: hit.s, e: hit.e, t: text }],
      caret: hit.s + text.length,
    };
  }
  const inMath = !!mathRegionAt(mathRegions(masked), a, b);
  const summand = b > a ? src.slice(a, b).trim() : 'x_i';
  const core = '\\sum_{i=1}^{N} ' + summand;
  const text = inMath ? core : '$' + core + '$';
  const inner = text.indexOf(summand, text.indexOf('^{N}') + 4);
  return {
    ok: true, action: 'insert', inMath, summand, fromSelection: b > a,
    edits: [{ s: a, e: b, t: text }],
    sel: { a: a + inner, b: a + inner + summand.length },
  };
}

// ---- 3. Audit Calculus & Set Notation (read-only) --------------------------------------------------

const SKIP_ARGS = /^(label|tag|ref|eqref|cite[a-zA-Z]*|autoref|cref|Cref|includegraphics|url|href|operatorname|text|mathrm|textrm|textit|textbf|mbox|hbox|mathit|mathsf|mathbf|texttt|textsc)$/;

function topRegions(masked, bStart) {
  const regions = mathRegions(masked).filter((r) => r.e > bStart);
  return regions.filter((r) => !regions.some((t) => t !== r && t.s <= r.s && r.e <= t.e));
}

// Blank arguments of text/roman/label-like commands inside a segment (keeps offsets).
function blankRomanArgs(seg) {
  const chars = seg.split('');
  const cmdRe = /\\([A-Za-z]+\*?)(?![A-Za-z])/g;
  for (let m; (m = cmdRe.exec(seg));) {
    if (!SKIP_ARGS.test(m[1])) continue;
    let k = m.index + m[0].length;
    while (seg[k] === ' ' || seg[k] === '[') {
      if (seg[k] === '[') { const c = seg.indexOf(']', k); if (c < 0) break; k = c + 1; } else k++;
    }
    const g = braceGroup(seg, k);
    if (g) for (let x = g[0]; x < g[1]; x++) if (chars[x] !== '\n') chars[x] = ' ';
  }
  return chars.join('');
}

export function auditCalculusAndSetNotation(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const top = topRegions(masked, bStart);
  const rows = [];
  const counts = { diff: 0, cmp: 0, ops: 0 };
  const snip = (p) => {
    const ls = src.lastIndexOf('\n', p - 1) + 1;
    let le = src.indexOf('\n', p);
    if (le < 0) le = src.length;
    return src.slice(ls, le).trim().slice(0, 110);
  };
  for (const r of top) {
    const seg = masked.slice(r.s, r.e);
    const roman = blankRomanArgs(seg);
    // literal <= >= !=
    const cmpRe = /(<=|>=|!=)/g;
    for (let m; (m = cmpRe.exec(seg));) {
      const p = r.s + m.index;
      const want = m[1] === '<=' ? '\\le' : m[1] === '>=' ? '\\ge' : '\\neq';
      if (m[1] === '!=' && isEscaped(masked, p)) continue;
      counts.cmp++;
      rows.push({ title: 'Line ' + lineOf(src, p) + ' \u00b7 Literal "' + m[1] + '" in math mode', detail: 'Write ' + want + ' instead of ' + m[1] + ': ' + snip(p), pos: p, line: lineOf(src, p) });
    }
    // bare log/exp/sin/cos/ln
    const opRe = /(?<![A-Za-z@\\])(log|exp|sin|cos|ln)(?![A-Za-z])/g;
    for (let m; (m = opRe.exec(roman));) {
      const p = r.s + m.index;
      if (m.index > 0 && roman[m.index - 1] === '\\') continue;
      counts.ops++;
      rows.push({ title: 'Line ' + lineOf(src, p) + ' \u00b7 Bare "' + m[1] + '" in math mode', detail: 'Write \\' + m[1] + ' so the operator is set upright with proper spacing: ' + snip(p), pos: p, line: lineOf(src, p) });
    }
    // bare differentials inside \int
    const intRe = /\\int(?![A-Za-z])/g;
    const ints = [];
    for (let m; (m = intRe.exec(seg));) ints.push(m.index);
    if (ints.length) {
      const dRe = /(?<![A-Za-z@])d([xtysuvrz])(?![A-Za-z])/g;
      for (let m; (m = dRe.exec(roman));) {
        const at = m.index;
        if (!/[xty]/.test(m[1])) continue;
        const prevInt = ints.filter((k) => k < at).pop();
        if (prevInt == null) continue;
        // a differential follows the integrand: skip the d of \int limits etc. only if right at the int
        if (at <= prevInt + 4) continue;
        const before = roman.slice(Math.max(0, at - 14), at);
        if (/\\[,;!: ]\s*$/.test(before)) continue;            // \, dx
        if (/\\mathrm\s*\{\s*$/.test(before)) continue;         // \mathrm{d}x / \mathrm{dx}
        if (/\\mathrm\s*\{\s*d\s*\}\s*$/.test(before)) continue;
        if (/\\text\s*\{\s*d\s*\}\s*$/.test(before)) continue;
        if (/\\operatorname\s*\{\s*d\s*\}\s*$/.test(before)) continue;
        if (/\\mathrm\{d[xtysuvrz]\}$/.test(roman.slice(Math.max(0, at - 12), at + 2))) continue;
        // \diff-style macros: d preceded by a backslash command letter is handled by the lookbehind? no
        const p = r.s + at;
        counts.diff++;
        rows.push({ title: 'Line ' + lineOf(src, p) + ' \u00b7 Bare differential "d' + m[1] + '" after \\int', detail: 'Write \\, \\mathrm{d}' + m[1] + ' (or \\, d' + m[1] + ') so the differential is spaced and upright: ' + snip(p), pos: p, line: lineOf(src, p) });
      }
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { regions: top.length, ...counts, issues: rows.length, rows };
}

export function openCalculusSetAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditCalculusAndSetNotation(src);
  if (!r.issues) {
    if (app.toast) app.toast('Calculus & set notation look clean in ' + f + ' (' + r.regions + ' math region' + (r.regions === 1 ? '' : 's') + ' checked).');
    return true;
  }
  const summary = 'Calculus & set notation: ' + r.diff + ' bare differential' + (r.diff === 1 ? '' : 's')
    + ' \u00b7 ' + r.cmp + ' literal comparison' + (r.cmp === 1 ? '' : 's')
    + ' \u00b7 ' + r.ops + ' bare operator' + (r.ops === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-analysis65-audit', 'Audit Calculus & Set Notation', summary,
    r.rows.map((it) => ({ ...it, f })), 'No calculus or set notation issues found.');
}
