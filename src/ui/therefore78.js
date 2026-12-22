// Power-user UI/UX wave 78: Therefore & Because Notation Ergonomics (Tell Me only).
//   - Insert Therefore (\therefore, in $...$ outside math)
//   - Cycle Therefore / Because at Caret (\therefore <-> \because)
//   - Audit Therefore & Because Notation (read-only): ASCII ".:" / ":." used as therefore / because in math,
//   -     pasted Unicode ∴ ∵, and spelled-out "therefore" / "because" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const THERE_RE = /\\(therefore|because)(?![A-Za-z])/g;
const RING = ['therefore', 'because'];

export function findTherefore(masked) {
  const out = [];
  THERE_RE.lastIndex = 0;
  for (let m; (m = THERE_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Therefore -------------------------------------------------------------------------

export function insertThereforeEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\therefore';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Therefore / Because at Caret -------------------------------------------------------

export function cycleThereforeEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findTherefore(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const t = '\\' + RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  return { ok: true, from: '\\' + hit.kind, to: t, edits: [{ s: hit.s, e: hit.e, t }], pos: hit.s + t.length };
}

// ---- 3. Audit Therefore & Because Notation (read-only) -------------------------------------------

export function auditTherefore(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { ascii: 0, unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    // "..." is an ellipsis and ":=" a definition, so require a dot-colon pair that is not part of
    // ".." and whose colon is not followed by "=".
    const reA = /(?<!\.)\.:(?!=)|(?<!:):\.(?!\.)/g;
    for (let m; (m = reA.exec(seg));) {
      counts.ascii++;
      rows.push(row(src, r.s + m.index, 'ASCII "' + m[0] + '" used as ' + (m[0] === '.:' ? 'therefore' : 'because') + ' in math', 'Write it as ' + (m[0] === '.:' ? '\\therefore' : '\\because')));
    }
    const reU = /[∴∵]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write it as ' + (m[0] === '∴' ? '\\therefore' : '\\because')));
    }
    const reS = /(?<![\\A-Za-z])(therefore|because)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write it as \\' + m[1]));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openThereforeAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTherefore(src);
  if (!r.issues) { if (app.toast) app.toast('Therefore & because notation looks clean in ' + f + '.'); return true; }
  const summary = 'Therefore & because notation: ' + r.ascii + ' ASCII sign' + (r.ascii === 1 ? '' : 's') + ' · ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' · ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-therefore78-audit', 'Audit Therefore & Because Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No therefore & because notation issues found.');
}
