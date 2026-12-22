// Power-user UI/UX wave 72: Ellipsis & Dots in Math Ergonomics (Tell Me only).
//   - Insert Centered Dots (\cdots, in $...$ outside math)
//   - Cycle Dots at Caret (\ldots -> \cdots -> \dots -> \dotsb -> \dotsc -> \ldots)
//   - Audit Ellipsis & Dots in Math (read-only): literal "..." in math, \ldots between operators
//     (a + \ldots + z, conventionally \cdots), mixed \ldots / \dots / \cdots styles for the same use
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const DOTS = ['ldots', 'cdots', 'dots', 'dotsb', 'dotsc'];
const DOTS_RE = /\\(ldots|cdots|dotsb|dotsc|dotsm|dotsi|dots)(?![A-Za-z])/g;

export function findDots(masked) {
  const out = [];
  DOTS_RE.lastIndex = 0;
  for (let m; (m = DOTS_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Centered Dots ---------------------------------------------------------------------

export function insertCdotsEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\cdots';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Dots at Caret ----------------------------------------------------------------------

export function cycleDotsEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findDots(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const cur = DOTS.includes(hit.kind) ? hit.kind : 'dots';
  const next = DOTS[(DOTS.indexOf(cur) + 1) % DOTS.length];
  const t = '\\' + next;
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Ellipsis & Dots in Math (read-only) ------------------------------------------------

const OP_BEFORE = /(?:[+\-=]|\\(?:cdot|times|pm|mp)(?![A-Za-z]))\s*$/;
const OP_AFTER = /^\s*(?:[+\-=]|\\(?:cdot|times|pm|mp)(?![A-Za-z]))/;

export function auditDots(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { literal: 0, between: 0, mixed: 0 };
  const regions = topRegions(masked, bStart);
  const dots = [];
  for (const r of regions) {
    const seg = masked.slice(r.s, r.e);
    const reL = /(?<!\.)\.\.\.(?!\.)|…/g;
    for (let m; (m = reL.exec(seg));) {
      counts.literal++;
      rows.push(row(src, r.s + m.index, 'Literal "' + m[0] + '" in math', 'Use \\dots, \\ldots or \\cdots in math'));
    }
  }
  for (const d of findDots(masked)) {
    const r = regions.find((q) => q.s <= d.s && d.e <= q.e);
    if (!r || d.s < bStart) continue;
    const between = OP_BEFORE.test(masked.slice(r.s, d.s)) && OP_AFTER.test(masked.slice(d.e, r.e));
    dots.push({ ...d, between });
    if (between && (d.kind === 'ldots' || d.kind === 'dotsc')) {
      counts.between++;
      rows.push(row(src, d.s, '"\\' + d.kind + '" between operators', 'Between + - or = the centered \\cdots is conventional'));
    }
  }
  // mixed styles among dots used the same way (between operators, or in lists)
  for (const between of [true, false]) {
    const grp = dots.filter((d) => d.between === between && ['ldots', 'cdots', 'dots'].includes(d.kind));
    const kinds = new Set(grp.map((d) => d.kind));
    if (kinds.size > 1) {
      const main = [...kinds].sort((x, y) => grp.filter((d) => d.kind === y).length - grp.filter((d) => d.kind === x).length)[0];
      for (const d of grp.filter((q) => q.kind !== main)) {
        if (between && (d.kind === 'ldots')) continue; // already reported above
        counts.mixed++;
        rows.push(row(src, d.s, 'Dots "\\' + d.kind + '" differ from "\\' + main + '"', 'The document mixes dots styles ' + (between ? 'between operators' : 'in lists') + '; pick one'));
      }
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openDotsAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditDots(src);
  if (!r.issues) { if (app.toast) app.toast('Ellipsis and dots in math look clean in ' + f + '.'); return true; }
  const summary = 'Ellipsis & dots in math: ' + r.literal + ' literal · ' + r.between + ' \\ldots between operators · ' + r.mixed + ' mixed style';
  return openAuditPop(app, f, 'pop-dots72-audit', 'Audit Ellipsis & Dots in Math', summary, r.rows.map((it) => ({ ...it, f })), 'No ellipsis or dots issues found.');
}
