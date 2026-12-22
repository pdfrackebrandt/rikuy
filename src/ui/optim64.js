// Power-user UI/UX wave 64: Optimization, Lagrangian & Math-Script Ergonomics (Tell Me only).
//   - Insert Constrained Optimization Scaffold (\max_x f(x) s.t. g(x) \le b in align*)
//   - Insert Lagrangian & First-Order Condition Scaffold (\mathcal{L}(x, \lambda), \partial\mathcal{L}/\partial x = 0)
//   - Audit Math Scripts & Fractions (read-only)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { mathRegions, bodyStartOf } from './statnot62.js';

function padLines(src, a, b, lines, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  return (needLead ? eol : '') + lines.join(eol) + (needTrail ? eol : '');
}

// ---- 1. Insert Constrained Optimization Scaffold --------------------------------------------------

export function insertConstrainedOptimizationEdits(src, selA, selB) {
  src = String(src || '');
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  let objective = b > a ? src.slice(a, b).trim().replace(/\s+/g, ' ') : '';
  const fromSelection = !!objective;
  if (!objective) objective = 'f(x)';
  const lines = [
    '\\begin{align*}',
    '  \\max_{x} \\quad & ' + objective + ' \\\\',
    '  \\text{s.t.} \\quad & g(x) \\le b',
    '\\end{align*}',
  ];
  const text = padLines(src, a, b, lines, eol);
  const k = text.indexOf('& ' + objective) + 2;
  return {
    ok: true,
    objective,
    fromSelection,
    edits: [{ s: a, e: b, t: text }],
    sel: { a: a + k, b: a + k + objective.length },
  };
}

// ---- 2. Insert Lagrangian & First-Order Condition Scaffold ---------------------------------------

export function insertLagrangianFocEdits(src, selA, selB) {
  src = String(src || '');
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const lines = [
    '\\begin{align*}',
    '  \\mathcal{L}(x, \\lambda) &= f(x) - \\lambda (g(x) - b) \\\\',
    '  \\frac{\\partial \\mathcal{L}}{\\partial x} &= 0',
    '\\end{align*}',
  ];
  const text = padLines(src, a, b, lines, eol);
  const k = text.indexOf('f(x)');
  return { ok: true, edits: [{ s: a, e: b, t: text }], sel: { a: a + k, b: a + k + 4 } };
}

// ---- 3. Audit Math Scripts & Fractions (read-only) -----------------------------------------------

const LIMIT_OPS = new Set([
  'sum', 'prod', 'coprod', 'int', 'oint', 'iint', 'iiint', 'iiiint', 'idotsint', 'lim', 'limsup', 'liminf',
  'max', 'min', 'sup', 'inf', 'det', 'gcd', 'Pr', 'bigcup', 'bigcap', 'bigoplus', 'bigotimes', 'bigodot',
  'bigvee', 'bigwedge', 'biguplus', 'bigsqcup', 'varlimsup', 'varliminf', 'injlim', 'projlim', 'argmax',
  'argmin', 'DeclareMathOperator',
]);

function isEscaped(s, idx) {
  let bs = 0;
  for (let k = idx - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

// Start of the balanced group ending just before i (i points after the closing brace).
function groupStartBefore(s, closeIdx) {
  let depth = 0;
  for (let j = closeIdx; j >= 0; j--) {
    if (isEscaped(s, j)) continue;
    if (s[j] === '}') depth++;
    else if (s[j] === '{') { depth--; if (depth === 0) return j; }
  }
  return -1;
}

// The token that \limits at position i applies to, skipping scripts and their arguments.
function limitsBase(seg, i) {
  let k = i - 1;
  for (let guard = 0; guard < 20; guard++) {
    while (k >= 0 && /\s/.test(seg[k])) k--;
    if (k < 0) return null;
    const c = seg[k];
    if (c === '}') {
      const gs = groupStartBefore(seg, k);
      if (gs < 0) return { text: '}', kind: 'other' };
      // a script argument {..} or a braced group
      let p = gs - 1;
      while (p >= 0 && /\s/.test(seg[p])) p--;
      if (p >= 0 && (seg[p] === '_' || seg[p] === '^') && !isEscaped(seg, p)) { k = p - 1; continue; }
      const inner = seg.slice(gs + 1, k).trim();
      const m = /^\\([A-Za-z]+)/.exec(inner);
      return m ? { text: m[0], kind: 'cmd', name: m[1] } : { text: '{' + inner + '}', kind: 'other' };
    }
    if (c === ']' ) {
      // end of an optional argument such as \sum\nolimits? not a base; step over
      const o = seg.lastIndexOf('[', k);
      if (o >= 0) { k = o - 1; continue; }
    }
    if (/[A-Za-z0-9]/.test(c)) {
      let s = k;
      while (s > 0 && /[A-Za-z]/.test(seg[s - 1])) s--;
      if (s > 0 && seg[s - 1] === '\\' && !isEscaped(seg, s - 1) && /[A-Za-z]/.test(c)) {
        let e = k;
        while (e + 1 < seg.length && /[A-Za-z]/.test(seg[e + 1])) e++;
        const name = seg.slice(s, e + 1);
        if (name === 'nolimits' || name === 'limits') { k = s - 2; continue; }
        return { text: '\\' + name, kind: 'cmd', name };
      }
      return { text: c, kind: 'char' };
    }
    // control symbol like \, or a lone backslash-char
    if (k > 0 && seg[k - 1] === '\\' && !isEscaped(seg, k - 1)) return { text: '\\' + c, kind: 'other' };
    return { text: c, kind: 'other' };
  }
  return null;
}

export function auditMathScriptsAndFractions(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const regions = mathRegions(masked).filter((r) => r.e > bStart);
  const top = regions.filter((r) => !regions.some((t) => t !== r && t.s <= r.s && r.e <= t.e));
  const rows = [];
  let scripts = 0, fracs = 0, limits = 0;

  for (const r of top) {
    const seg = masked.slice(r.s, r.e);
    const inline = r.kind === 'dollar' || r.kind === 'paren';

    // multi-character unbraced sub/superscripts
    const sRe = /[_^]/g;
    for (let m; (m = sRe.exec(seg));) {
      if (isEscaped(seg, m.index)) continue;
      let k = m.index + 1;
      while (seg[k] === ' ' || seg[k] === '\t') k++;
      const run = /^[A-Za-z0-9]+/.exec(seg.slice(k, k + 40));
      if (!run || run[0].length < 2) continue;
      scripts++;
      const pos = r.s + m.index;
      const tok = seg[m.index] + run[0];
      rows.push({
        title: 'WARN · Unbraced multi-character ' + (seg[m.index] === '_' ? 'subscript' : 'superscript') + ' "' + tok + '"',
        detail: 'line ' + lineOf(src, pos) + ' · only the first character is ' + (seg[m.index] === '_' ? 'sub' : 'super') + 'scripted: write ' + seg[m.index] + '{' + run[0] + '}',
        pos,
        line: lineOf(src, pos),
      });
    }

    // \frac inside inline math
    if (inline) {
      const fRe = /\\frac(?![A-Za-z@])/g;
      for (let m; (m = fRe.exec(seg));) {
        fracs++;
        const pos = r.s + m.index;
        rows.push({
          title: 'WARN · \\frac in inline math',
          detail: 'line ' + lineOf(src, pos) + ' · \\tfrac{...}{...} or a slash (a/b) keeps the line height even',
          pos,
          line: lineOf(src, pos),
        });
      }
    }

    // \limits on non-operator tokens
    const lRe = /\\limits(?![A-Za-z@])/g;
    for (let m; (m = lRe.exec(seg));) {
      const base = limitsBase(seg, m.index);
      const ok = base && base.kind === 'cmd' && LIMIT_OPS.has(base.name);
      if (ok) continue;
      limits++;
      const pos = r.s + m.index;
      rows.push({
        title: 'WARN · \\limits on a non-operator token' + (base ? ' "' + base.text + '"' : ''),
        detail: 'line ' + lineOf(src, pos) + ' · \\limits only changes placement on operators like \\sum, \\prod, \\lim, \\max',
        pos,
        line: lineOf(src, pos),
      });
    }
  }

  rows.sort((a, b) => a.pos - b.pos);
  const issues = rows.length;
  if (!issues) {
    rows.push({
      title: 'PASS · Math scripts, fractions & limits look clean',
      detail: 'Checked ' + top.length + ' math region' + (top.length === 1 ? '' : 's') + ': no unbraced multi-character scripts, inline \\frac or misplaced \\limits.',
      pos: bStart,
      line: lineOf(src, bStart),
    });
  }
  return { regions: top.length, scripts, fracs, limits, issues, rows };
}

export function openMathScriptsAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditMathScriptsAndFractions(src);
  const summary = 'Math scripts & fractions audit: ' + r.issues + ' issue' + (r.issues === 1 ? '' : 's')
    + ' (' + r.scripts + ' unbraced script' + (r.scripts === 1 ? '' : 's') + ', ' + r.fracs + ' inline \\frac, ' + r.limits + ' \\limits) in '
    + r.regions + ' math region' + (r.regions === 1 ? '' : 's');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-optim64-audit', 'Audit Math Scripts & Fractions', summary, rows, 'Math scripts audit complete.');
}
