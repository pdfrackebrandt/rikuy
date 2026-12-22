// Power-user UI/UX wave 79: Vertical Arrow Notation Ergonomics (Tell Me only).
//   - Insert Up Arrow (\uparrow, in $...$ outside math)
//   - Cycle Vertical Arrow at Caret (\uparrow -> \downarrow -> \updownarrow -> \uparrow; the sized
//   -     \big/\Big/\bigg/\Bigg forms and the double \Uparrow/\Downarrow/\Updownarrow forms keep their style)
//   - Audit Vertical Arrow Notation (read-only): ASCII "^" / "^^" standing alone between operands in math,
//   -     pasted Unicode ↑ ↓ ↕, and spelled-out "uparrow" / "downarrow" / "updownarrow" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const VA_RE = /\\(big|Big|bigg|Bigg)?(updownarrow|downarrow|uparrow|Updownarrow|Downarrow|Uparrow)(?![A-Za-z])/g;
const LOWER = ['uparrow', 'downarrow', 'updownarrow'];
const UPPER = ['Uparrow', 'Downarrow', 'Updownarrow'];

function ringOf(kind) {
  const base = kind.replace(/^(big|Big|bigg|Bigg)/, '');
  const pre = kind.slice(0, kind.length - base.length);
  const fam = UPPER.includes(base) ? UPPER : LOWER;
  return { pre, base, fam };
}

export function findVarrow(masked) {
  const out = [];
  VA_RE.lastIndex = 0;
  for (let m; (m = VA_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: (m[1] || '') + m[2] });
  return out;
}

// ---- 1. Insert Up Arrow --------------------------------------------------------------------------

export function insertVarrowEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\uparrow';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Vertical Arrow at Caret ------------------------------------------------------------

export function cycleVarrowEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findVarrow(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const { pre, base, fam } = ringOf(hit.kind);
  const t = '\\' + pre + fam[(fam.indexOf(base) + 1) % fam.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Vertical Arrow Notation (read-only) ------------------------------------------------

export function auditVarrow(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  const uniFix = { '↑': '\\uparrow', '↓': '\\downarrow', '↕': '\\updownarrow' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // "^" is a superscript marker; it only reads as an arrow when it stands alone, spaced, between
    // two operands ("x ^ y"), never right after an operand ("x^2", "x ^2") or before a group.
    const reA = /(?<=[\w)}\]]\s)\^\^?(?=\s[\w\\(])/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[0] + '" used as a vertical arrow in math', 'Write it as ' + (m[0] === '^^' ? '\\uparrow\\uparrow' : '\\uparrow')));
    }
    const reU = /[↑↓↕]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the arrow as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])((?:big|Big|bigg|Bigg)?(?:updownarrow|downarrow|uparrow|Updownarrow|Downarrow|Uparrow))(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the arrow as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openVarrowAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditVarrow(src);
  if (!r.issues) { if (app.toast) app.toast('Vertical arrow notation looks clean in ' + f + '.'); return true; }
  const summary = 'Vertical arrow notation: ' + r.ascii + ' ASCII arrow' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-varrow79-audit', 'Audit Vertical Arrow Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No vertical arrow notation issues found.');
}
