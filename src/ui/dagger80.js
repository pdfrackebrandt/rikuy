// Power-user UI/UX wave 80: Dagger (Footnote-Mark) Symbol Ergonomics (Tell Me only).
//   - Insert Dagger (\dagger, in $...$ outside math)
//   - Cycle Dagger Symbol at Caret (\dagger <-> \ddagger; the short \dag / \ddag forms keep their spelling)
//   - Audit Dagger Notation (read-only): ASCII "+" / "++" raised as a superscript mark ("x^{+}") in math,
//     pasted Unicode † ‡, and spelled-out "dagger" / "ddagger" / "dag" / "ddag" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const DG_RE = /\\(ddagger|dagger|ddag|dag)(?![A-Za-z])/g;

function nextOf(kind) {
  return { dagger: 'ddagger', ddagger: 'dagger', dag: 'ddag', ddag: 'dag' }[kind];
}

export function findDagger(masked) {
  const out = [];
  DG_RE.lastIndex = 0;
  for (let m; (m = DG_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Dagger ----------------------------------------------------------------------------

export function insertDaggerEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\dagger';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Dagger Symbol at Caret -------------------------------------------------------------

export function cycleDaggerEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findDagger(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + nextOf(hit.kind);
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Dagger Notation (read-only) --------------------------------------------------------

export function auditDagger(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // A raised "+" / "++" right after a symbol ("x^{+}", "x^+", "\beta_1^{+}") is the dagger
    // footnote mark of regression tables; a plain superscript plus such as "x^{+1}" is left alone.
    const reA = /\^\s*(?:\{\s*(\+\+?)\s*\}|(\+\+?))(?![+\d\w])/g;
    for (let m; (m = reA.exec(seg));) {
      const plus = m[1] || m[2];
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'Raised ASCII "' + plus + '" used as a dagger mark in math', 'Write the mark as ' + (plus === '++' ? '^{\\ddagger}' : '^{\\dagger}')));
    }
    const reU = /[†‡]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the mark as ' + (m[0] === '‡' ? '\\ddagger' : '\\dagger')));
    }
    const reS = /(?<![\\A-Za-z])(ddagger|dagger|ddag|dag)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the mark as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openDaggerAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditDagger(src);
  if (!r.issues) { if (app.toast) app.toast('Dagger notation looks clean in ' + f + '.'); return true; }
  const summary = 'Dagger notation: ' + r.ascii + ' raised ASCII plus mark' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-dagger80-audit', 'Audit Dagger Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No dagger notation issues found.');
}
