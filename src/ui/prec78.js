// Power-user UI/UX wave 78: Precedence (Partial-Order) Relation Ergonomics (Tell Me only).
//   - Insert Precedes (\prec, in $...$ outside math)
//   - Cycle Precedence Relation at Caret (\prec -> \preceq -> \succ -> \succeq -> \prec)
//   - Audit Precedence Relation Notation (read-only): ASCII "<~" / ">~" used as precedes / succeeds in math,
//   -     pasted Unicode ≺ ≼ ≻ ≽, and spelled-out "prec" / "preceq" / "succ" / "succeq" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const PREC_RE = /\\(prec|preceq|succ|succeq)(?![A-Za-z])/g;
const RING = ['prec', 'preceq', 'succ', 'succeq'];

export function findPrec(masked) {
  const out = [];
  PREC_RE.lastIndex = 0;
  for (let m; (m = PREC_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Precedes --------------------------------------------------------------------------

export function insertPrecEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\prec';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Precedence Relation at Caret -------------------------------------------------------

export function cyclePrecEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findPrec(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Precedence Relation Notation (read-only) -------------------------------------------

export function auditPrec(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  const uniFix = { '≺': '\\prec', '≼': '\\preceq', '≻': '\\succ', '≽': '\\succeq' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reA = /(?<![<>])(<~|>~)(?![~])/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[0] + '" used as a precedence relation in math', 'Write it as ' + (m[0] === '<~' ? '\\prec' : '\\succ')));
    }
    const reU = /[≺≼≻≽]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the relation as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(preceq|prec|succeq|succ)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the relation as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openPrecAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditPrec(src);
  if (!r.issues) { if (app.toast) app.toast('Precedence relation notation looks clean in ' + f + '.'); return true; }
  const summary = 'Precedence relation notation: ' + r.ascii + ' ASCII relation' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-prec78-audit', 'Audit Precedence Relation Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No precedence relation notation issues found.');
}
