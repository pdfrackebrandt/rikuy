// Power-user UI/UX wave 77: Circled & Direct-Sum Operator Notation Ergonomics (Tell Me only).
//   - Insert Direct Sum (\oplus, in $...$ outside math)
//   - Cycle Circled Operator at Caret (\oplus -> \otimes -> \ominus -> \odot -> \oslash -> \oplus)
//   - Audit Circled Operator Notation (read-only): ASCII "(+)" / "(x)" used as circled operators in math,
//     pasted Unicode ⊕ ⊗ ⊖ ⊙ ⊘, and spelled-out "oplus" / "otimes" / "direct sum" / "tensor product" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const CIRC_RE = /(?<!big)\\(oplus|otimes|ominus|odot|oslash)(?![A-Za-z])/g;
const RING = ['oplus', 'otimes', 'ominus', 'odot', 'oslash'];

export function findCircled(masked) {
  const out = [];
  CIRC_RE.lastIndex = 0;
  for (let m; (m = CIRC_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Direct Sum ------------------------------------------------------------------------

export function insertOplusEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\oplus';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Circled Operator at Caret ----------------------------------------------------------

export function cycleCircledEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findCircled(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Circled Operator Notation (read-only) ----------------------------------------------

export function auditCircled(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  const uniFix = { '⊕': '\\oplus', '⊗': '\\otimes', '⊖': '\\ominus', '⊙': '\\odot', '⊘': '\\oslash' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // "(+)" / "(x)" standing between two operands, e.g. a (+) b or V (x) W.
    const reA = /([A-Za-z0-9)}\]]\s*)(\(\+\)|\([xX]\))\s*(?=[A-Za-z0-9({\\])/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index + m[1].length, 'ASCII "' + m[2] + '" used as a circled operator in math', 'Write it as ' + (m[2] === '(+)' ? '\\oplus' : '\\otimes')));
    }
    const reU = /[⊕⊗⊖⊙⊘]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the operator as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(oplus|otimes|direct sum|tensor product)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the operator as ' + (/otimes|tensor/.test(m[1]) ? '\\otimes' : '\\oplus')));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openCircledAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditCircled(src);
  if (!r.issues) { if (app.toast) app.toast('Circled operator notation looks clean in ' + f + '.'); return true; }
  const summary = 'Circled operator notation: ' + r.ascii + ' ASCII operator' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-circled77-audit', 'Audit Circled Operator Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No circled operator notation issues found.');
}
