// Power-user UI/UX wave 73: Infinity Notation Ergonomics (Tell Me only).
//   - Insert Infinity (\infty, in $...$ outside math)
//   - Toggle Sign of Infinity at Caret (\infty -> -\infty -> +\infty -> \infty)
//   - Audit Infinity Notation (read-only): spelled-out "infinity" / "infty" in math, "oo" used for infinity,
//     \infty as an upper limit written without braces (n=1^\infty)
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const INF_RE = /\\infty(?![A-Za-z])/g;

// Infinities: { s, e, sign: {s, ch} | null } (sign is a + or - directly before, ignoring spaces)
export function findInfs(masked) {
  const out = [];
  INF_RE.lastIndex = 0;
  for (let m; (m = INF_RE.exec(masked));) {
    let k = m.index - 1;
    while (k >= 0 && masked[k] === ' ') k--;
    const sign = k >= 0 && (masked[k] === '-' || masked[k] === '+') ? { s: k, ch: masked[k] } : null;
    out.push({ s: m.index, e: m.index + 6, sign });
  }
  return out;
}

// ---- 1. Insert Infinity --------------------------------------------------------------------------

export function insertInftyEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\infty';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Toggle Sign of Infinity at Caret ---------------------------------------------------------

export function toggleInftySignEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findInfs(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const cur = hit.sign ? hit.sign.ch : '';
  const next = cur === '' ? '-' : cur === '-' ? '+' : '';
  const s = hit.sign ? hit.sign.s : hit.s;
  const e = hit.sign ? hit.s : hit.s; // replace only the sign (and spaces before \infty collapse to none)
  const t = next;
  return { ok: true, from: cur + '\\infty', to: next + '\\infty', edits: [{ s, e, t }], pos: s + t.length + 6 };
}

// ---- 3. Audit Infinity Notation (read-only) ------------------------------------------------------

export function auditInfty(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { word: 0, oo: 0, unbraced: 0 };
  const regions = topRegions(masked, bStart);
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    const reW = /(?<![A-Za-z\\@])(infinity|infty)(?![A-Za-z])/gi;
    for (let m; (m = reW.exec(seg));) {
      counts.word++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write infinity as \\infty'));
    }
    const reO = /(?<![A-Za-z\\@0-9])oo(?![A-Za-z0-9])/g;
    for (let m; (m = reO.exec(seg));) {
      counts.oo++;
      rows.push(row(src, r.s + m.index, '"oo" used for infinity', 'Write infinity as \\infty'));
    }
  }
  const reS = /\^\s*(\\[A-Za-z]+|[A-Za-z0-9])\s*(\\infty)(?![A-Za-z])/g;
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    reS.lastIndex = 0;
    for (let m; (m = reS.exec(seg));) {
      counts.unbraced++;
      rows.push(row(src, r.s + m.index, 'Unbraced "' + m[1] + '\\infty" superscript', 'Only ' + m[1] + ' is the superscript; brace it as ^{' + m[1] + ' \\infty}'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openInftyAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditInfty(src);
  if (!r.issues) { if (app.toast) app.toast('Infinity notation looks clean in ' + f + '.'); return true; }
  const summary = 'Infinity notation: ' + r.word + ' spelled out · ' + r.oo + ' "oo" · ' + r.unbraced + ' unbraced superscript';
  return openAuditPop(app, f, 'pop-infty73-audit', 'Audit Infinity Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No infinity notation issues found.');
}
