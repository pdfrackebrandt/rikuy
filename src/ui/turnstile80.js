// Power-user UI/UX wave 80: Turnstile (Provability) Relation Ergonomics (Tell Me only).
//   - Insert Turnstile (\vdash, in $...$ outside math)
//   - Cycle Turnstile Relation at Caret (\vdash -> \dashv -> \models -> \vdash)
//   - Audit Turnstile Notation (read-only): ASCII "|-" / "-|" / "|=" used as a turnstile in math,
//     pasted Unicode ⊢ ⊣ ⊨, and spelled-out "vdash" / "dashv" / "models" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const TS_RE = /\\(vdash|dashv|models)(?![A-Za-z])/g;
const RING = ['vdash', 'dashv', 'models'];

export function findTurnstile(masked) {
  const out = [];
  TS_RE.lastIndex = 0;
  for (let m; (m = TS_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Turnstile -------------------------------------------------------------------------

export function insertTurnstileEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\vdash';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Turnstile Relation at Caret --------------------------------------------------------

export function cycleTurnstileEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findTurnstile(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Turnstile Notation (read-only) -----------------------------------------------------

export function auditTurnstile(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  const asciiFix = { '|-': '\\vdash', '-|': '\\dashv', '|=': '\\models' };
  const uniFix = { '⊢': '\\vdash', '⊣': '\\dashv', '⊨': '\\models' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // "|-" / "-|" / "|=" standing as a relation between operands; "|-|" (a norm-like bar) and
    // "||" are left alone, as is a "|" that belongs to \left| or \right|.
    const reA = /(?<![|\\\-=<>:])(\|-|-\||\|=)(?![|=\-])/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[1] + '" used as a turnstile in math', 'Write it as ' + asciiFix[m[1]]));
    }
    const reU = /[⊢⊣⊨]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the relation as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(vdash|dashv|models)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the relation as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openTurnstileAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTurnstile(src);
  if (!r.issues) { if (app.toast) app.toast('Turnstile notation looks clean in ' + f + '.'); return true; }
  const summary = 'Turnstile notation: ' + r.ascii + ' ASCII turnstile' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-turnstile80-audit', 'Audit Turnstile Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No turnstile notation issues found.');
}
