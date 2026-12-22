// Power-user UI/UX wave 70: Logic, Quantifier & Implication Notation Ergonomics (Tell Me only).
//   - Insert Quantified Statement (\forall x \in X \colon ..., wrapping the selection; in $...$ outside math)
//   - Cycle Implication Arrow at Caret (\Rightarrow -> \implies -> \to -> \Leftrightarrow -> \iff -> \Rightarrow)
//   - Audit Logic & Implication Notation (read-only): ASCII arrows (->, =>, <-, <=>) in math,
//     spelled-out quantifiers (forall, exists) in math, bare "=>" used for implication in math
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { mathRegions, mathRegionAt, bodyStartOf } from './statnot62.js';

function topRegions(masked, bStart) {
  const regions = mathRegions(masked).filter((r) => r.e > bStart);
  return regions.filter((r) => !regions.some((t) => t !== r && t.s <= r.s && r.e <= t.e));
}

function snipOf(src, p) {
  const ls = src.lastIndexOf('\n', p - 1) + 1;
  let le = src.indexOf('\n', p);
  if (le < 0) le = src.length;
  return src.slice(ls, le).trim().slice(0, 110);
}

// ---- 1. Insert Quantified Statement --------------------------------------------------------------

export function insertQuantifiedStatementEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const inMath = !!mathRegionAt(mathRegions(masked), a, b);
  const sel = b > a ? src.slice(a, b).trim() : '';
  const core = sel ? '\\forall ' + sel + ' \\in X \\colon ' : '\\forall x \\in X \\colon P(x)';
  const text = inMath ? core : '$' + core + '$';
  const edits = [{ s: a, e: b, t: text }];
  let target;
  if (sel) target = { i: text.indexOf(sel, text.indexOf('\\forall') + 7), n: sel.length };
  else target = { i: text.indexOf('x', text.indexOf('\\forall') + 7), n: 1 };
  const s0 = a + target.i;
  return { ok: true, inMath, edits, sel: { a: s0, b: s0 + target.n } };
}

// ---- 2. Cycle Implication Arrow at Caret ---------------------------------------------------------

export const ARROW_CYCLE = ['\\Rightarrow', '\\implies', '\\to', '\\Leftrightarrow', '\\iff'];
const ARROW_ALIASES = {
  '\\Rightarrow': '\\Rightarrow', '\\implies': '\\implies', '\\Longrightarrow': '\\Rightarrow',
  '\\to': '\\to', '\\rightarrow': '\\to', '\\longrightarrow': '\\to',
  '\\Leftrightarrow': '\\Leftrightarrow', '\\iff': '\\iff', '\\Longleftrightarrow': '\\Leftrightarrow',
};

export function cycleImplicationArrowEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const regions = mathRegions(masked);
  const re = /\\(Rightarrow|implies|Longrightarrow|to|rightarrow|longrightarrow|Leftrightarrow|iff|Longleftrightarrow)(?![A-Za-z])/g;
  const hits = [];
  for (let m; (m = re.exec(masked));) {
    const s = m.index, e = s + m[0].length;
    if (!(b > a ? s < b && a < e : s <= a && a <= e)) continue;
    if (!regions.some((r) => r.s < s && e <= r.e + 0 && s >= r.s)) continue;
    hits.push({ s, e, cmd: m[0] });
  }
  if (!hits.length) return { error: 'none' };
  hits.sort((x, y) => Math.abs((x.s + x.e) / 2 - a) - Math.abs((y.s + y.e) / 2 - a));
  const hit = hits[0];
  const cur = ARROW_ALIASES[hit.cmd];
  const next = ARROW_CYCLE[(ARROW_CYCLE.indexOf(cur) + 1) % ARROW_CYCLE.length];
  let t = next;
  const after = src[hit.e];
  if (after && /[A-Za-z]/.test(after)) t += ' ';
  return { ok: true, from: hit.cmd, to: next, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Logic & Implication Notation (read-only) -------------------------------------------

export function auditLogicNotation(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { arrow: 0, quant: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // ASCII arrows: <=>, <->, <=, =>, ->, <- ; skip <= / >= comparisons? "<=" is a comparison, not an arrow.
    const reA = /(<=>|<->|=>|<-(?!>)|->)/g;
    for (let m; (m = reA.exec(seg));) {
      const p = r.s + m.index;
      const tok = m[1];
      if (tok === '<-' && seg[m.index - 1] === '<') continue;
      const fix = { '<=>': '\\iff', '<->': '\\leftrightarrow', '=>': '\\Rightarrow', '<-': '\\leftarrow', '->': '\\to' }[tok];
      counts.arrow++;
      rows.push({ title: 'Line ' + lineOf(src, p) + ' · ASCII arrow "' + tok + '" in math', detail: 'Write ' + fix + ' instead of "' + tok + '": ' + snipOf(src, p), pos: p, line: lineOf(src, p) });
    }
    const reQ = /(?<![A-Za-z\\])(forall|exists)(?![A-Za-z])/g;
    for (let m; (m = reQ.exec(seg));) {
      const p = r.s + m.index;
      counts.quant++;
      rows.push({ title: 'Line ' + lineOf(src, p) + ' · Spelled-out "' + m[1] + '" in math', detail: 'Write \\' + m[1] + ' instead of the word "' + m[1] + '": ' + snipOf(src, p), pos: p, line: lineOf(src, p) });
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openLogicNotationAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditLogicNotation(src);
  if (!r.issues) {
    if (app.toast) app.toast('Logic and implication notation look clean in ' + f + '.');
    return true;
  }
  const summary = 'Logic notation: ' + r.arrow + ' ASCII arrow' + (r.arrow === 1 ? '' : 's') + ' · ' + r.quant + ' spelled-out quantifier' + (r.quant === 1 ? '' : 's');
  return openAuditPop(app, f, 'pop-logic70-audit', 'Audit Logic & Implication Notation', summary,
    r.rows.map((it) => ({ ...it, f })), 'No logic or implication notation issues found.');
}
