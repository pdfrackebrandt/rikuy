// Power-user UI/UX wave 67: Causal-Inference & Econometric Notation Ergonomics (Tell Me only).
//   - Insert Difference-in-Differences / Event-Study Equation
//   - Insert Potential-Outcomes / ATE Identity (auto-wrapped in $...$ outside math mode)
//   - Audit Econometric Subscripts & Error Terms (read-only)
// Every document mutation is one atomic Undo step.

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { mathRegions, mathRegionAt, bodyStartOf } from './statnot62.js';
import { findEnvironments } from './eqalign60.js';

function padBlock(src, a, b, block, eol) {
  const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
  const post = b < src.length && src[b] !== '\n' ? eol : '';
  return pre + block + post;
}

// ---- 1. Insert Difference-in-Differences / Event-Study Equation --------------------------------

export const EVENT_STUDY_BODY = String.raw`Y_{it} = \alpha_i + \gamma_t + \sum_{k \neq -1} \beta_k \mathbf{1}[t - E_i = k] + X'_{it}\delta + \varepsilon_{it}`;

// A unique eq:event-study label (eq:event-study, eq:event-study-2, ...).
function freeLabel(masked) {
  const used = new Set();
  const re = /\\label\s*\{([^{}]+)\}/g;
  for (let m; (m = re.exec(masked));) used.add(m[1].trim());
  if (!used.has('eq:event-study')) return 'eq:event-study';
  let n = 2;
  while (used.has('eq:event-study-' + n)) n++;
  return 'eq:event-study-' + n;
}

export function insertDidEventStudyEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const label = freeLabel(masked);
  const env = findEnvironments(src, ['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'displaymath'])
    .some((e) => a >= e.bodyStart && b <= e.bodyEnd);
  const inMath = env || !!mathRegionAt(mathRegions(masked), a, b);
  let block;
  if (inMath) block = EVENT_STUDY_BODY;
  else block = '\\begin{equation}\\label{' + label + '}' + eol + '  ' + EVENT_STUDY_BODY + eol + '\\end{equation}';
  const text = inMath ? block : padBlock(src, a, b, block, eol);
  const at = a + text.indexOf(EVENT_STUDY_BODY) + EVENT_STUDY_BODY.length;
  return { edits: [{ s: a, e: b, t: text }], caret: at, inMath, label };
}

// ---- 2. Insert Potential-Outcomes / ATE Identity ------------------------------------------------

export const ATE_IDENTITY = String.raw`\tau_{\text{ATE}} = \mathbb{E}[Y_i(1) - Y_i(0)]`;

export function insertPotentialOutcomesEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const inMath = !!mathRegionAt(mathRegions(masked), a, b);
  const text = inMath ? ATE_IDENTITY : '$' + ATE_IDENTITY + '$';
  return { edits: [{ s: a, e: b, t: text }], caret: a + text.length, inMath };
}

// ---- 3. Audit Econometric Subscripts & Error Terms (read-only) ----------------------------------

function snip(src, p) {
  const ls = src.lastIndexOf('\n', p - 1) + 1;
  let le = src.indexOf('\n', p);
  if (le < 0) le = src.length;
  return src.slice(ls, le).trim().slice(0, 110);
}

// Top-level math regions (drop regions nested inside another).
function topRegions(masked, bStart) {
  const regs = mathRegions(masked).filter((r) => r.s >= bStart);
  return regs.filter((r) => !regs.some((o) => o !== r && o.s <= r.s && r.e <= o.e && (o.e - o.s) > (r.e - r.s)));
}

export function auditEconometricSubscriptsErrors(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { mixed: 0, subs: 0, iid: 0 };
  const body = masked.slice(bStart);

  // mixed \epsilon / \varepsilon and \phi / \varphi variants
  for (const [plain, variant] of [['epsilon', 'varepsilon'], ['phi', 'varphi']]) {
    const reA = new RegExp('\\\\' + plain + '(?![A-Za-z])', 'g');
    const reB = new RegExp('\\\\' + variant + '(?![A-Za-z])', 'g');
    const a = [...body.matchAll(reA)].map((m) => bStart + m.index);
    const v = [...body.matchAll(reB)].map((m) => bStart + m.index);
    if (a.length && v.length) {
      const minor = a.length <= v.length ? { name: plain, other: variant, at: a } : { name: variant, other: plain, at: v };
      for (const p of minor.at) {
        counts.mixed++;
        rows.push({
          title: 'Line ' + lineOf(src, p) + ' \u00b7 Mixed \\' + plain + ' / \\' + variant + ' variants',
          detail: '\\' + minor.name + ' here, but \\' + minor.other + ' is used elsewhere (' + a.length + ' \\' + plain + ', ' + v.length + ' \\' + variant + '). Pick one variant throughout: ' + snip(src, p),
          pos: p, line: lineOf(src, p),
        });
      }
    }
  }

  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // unbraced multi-character subscripts: Y_it, X_jt, \beta_it (not _{it}, not _i, not _1)
    const subRe = /_(\s*)([A-Za-z0-9]{2,})/g;
    for (let m; (m = subRe.exec(seg));) {
      const p = r.s + m.index;
      const tok = m[2];
      if (/^[0-9]+$/.test(tok)) continue;
      counts.subs++;
      rows.push({
        title: 'Line ' + lineOf(src, p) + ' \u00b7 Unbraced multi-index subscript "_' + tok + '"',
        detail: 'Only the first character is subscripted; write _{' + tok + '} instead of _' + tok + ': ' + snip(src, p),
        pos: p, line: lineOf(src, p),
      });
    }
    // bare i.i.d. inside math
    const iidRe = /(?<![A-Za-z\\])i\.\s?i\.\s?d\./gi;
    for (let m; (m = iidRe.exec(seg));) {
      const before = seg.slice(Math.max(0, m.index - 24), m.index);
      if (/\\(text|mathrm|textrm|operatorname|mbox|textit)\s*\{\s*$/.test(before)) continue;
      const p = r.s + m.index;
      counts.iid++;
      rows.push({
        title: 'Line ' + lineOf(src, p) + ' \u00b7 Bare "i.i.d." in math mode',
        detail: 'Write \\text{i.i.d.} so it is set upright with word spacing: ' + snip(src, p),
        pos: p, line: lineOf(src, p),
      });
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openEconometricAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditEconometricSubscriptsErrors(src);
  if (!r.issues) {
    if (app.toast) app.toast('Econometric subscripts & error terms look clean in ' + f + '.');
    return true;
  }
  const summary = 'Econometric subscripts & errors: ' + r.mixed + ' mixed variant' + (r.mixed === 1 ? '' : 's')
    + ' \u00b7 ' + r.subs + ' unbraced subscript' + (r.subs === 1 ? '' : 's')
    + ' \u00b7 ' + r.iid + ' bare i.i.d.';
  return openAuditPop(app, f, 'pop-causal67-audit', 'Audit Econometric Subscripts & Error Terms', summary,
    r.rows.map((it) => ({ ...it, f })), 'No econometric notation issues found.');
}
