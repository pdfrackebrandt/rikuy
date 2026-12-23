// Power-user UI/UX wave 84: Star & Heavy-Dot Operator Notation Ergonomics (Tell Me only).
//   - Insert Star Operator (\star, in $...$ outside math)
//   - Cycle Star / Heavy-Dot Operator at Caret (\star <-> \bullet)
//   - Audit Star & Heavy-Dot Notation (read-only): pasted Unicode ⋆ •, spelled-out "star operator" /
//     "star symbol" / "bullet operator" in math, and a literal "*" right after a letter or ")" used as
//     a star operator ("R*", "f*", "(X)*"). Significance stars such as $^{***}$ and \ast are left alone.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const ST_RE = /\\(star|bullet)(?![A-Za-z])/g;
const RING = ['star', 'bullet'];

export function findStarOps(masked) {
  const out = [];
  ST_RE.lastIndex = 0;
  for (let m; (m = ST_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Star Operator ---------------------------------------------------------------------

export function insertStarEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\star';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Star / Heavy-Dot Operator at Caret -------------------------------------------------

export function cycleStarOpEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findStarOps(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Star & Heavy-Dot Notation (read-only) ----------------------------------------------

export function auditStarOps(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0, literal: 0 };
  const uniFix = { '\u22c6': '\\star', '\u2022': '\\bullet' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u22c6\u2022]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the operator as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(star operator|star symbol|bullet operator)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the operator as ' + (m[1] === 'bullet operator' ? '\\bullet' : '\\star')));
    }
    // A single "*" glued to a letter, digit or ")" ("R*", "f*", "(X)*"); superscript significance
    // stars ("^{*}") and "**" runs are left alone.
    const reL = /[A-Za-z0-9)}\]]\*(?!\*)/g;
    for (let m; (m = reL.exec(seg));) {
      if (m.index > 0 && seg[m.index - 1] === '^') continue;
      counts.literal++;
      rows.push(row(src, r.s + m.index + 1, 'Literal "*" after an operand in math', 'Write the star operator as ^{\\star} (or \\ast for a product)'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openStarOpAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditStarOps(src);
  if (!r.issues) { if (app.toast) app.toast('Star and heavy-dot operator notation looks clean in ' + f + '.'); return true; }
  const summary = 'Star & heavy-dot notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out \u00b7 ' + r.literal + ' literal "*"';
  return openAuditPop(app, f, 'pop-star84-audit', 'Audit Star & Heavy-Dot Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No star or heavy-dot operator notation issues found.');
}
