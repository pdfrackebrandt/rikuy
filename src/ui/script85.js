// Power-user UI/UX wave 85: Script Letter Symbol Notation (ell, h-bar, Weierstrass p) Ergonomics (Tell Me only).
//   - Insert Script Ell (\ell, in $...$ outside math)
//   - Cycle Script Letter Symbol at Caret (\ell -> \hbar -> \wp -> \ell)
//   - Audit Script Letter Notation (read-only): pasted Unicode ℓ ℎ ℏ ℘, spelled-out
//     "script ell" / "script l" / "h bar" / "hbar" / "weierstrass p" in math.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const SYM_RE = /\\(ell|hbar|wp)(?![A-Za-z])/g;
const RING = ['ell', 'hbar', 'wp'];

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Script Ell ---------------------------------------------------------------------

export function insertEllEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\ell';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Script Letter Symbol at Caret ----------------------------------------------------------------

export function cycleScriptLetterEdits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSymbols(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = '\\' + nk;
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0, pk = null;

  return { ok: true, from: '\\' + hit.kind, to: t, edits, pos: hit.s + shift + t.length };
}

// ---- 3. Audit Script Letter Notation (read-only) ----------------------------------------------------

export function auditScriptLetters(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  const uniFix = { '\u2113': '\\ell', '\u210f': '\\hbar', '\u210e': '\\hbar', '\u2118': '\\wp' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u2113\u210e\u210f\u2118]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(script ell|script l|h bar|hbar|weierstrass p)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the symbol as ' + ((m[1] === 'hbar' || m[1] === 'h bar') ? '\\hbar' : (m[1] === 'weierstrass p' ? '\\wp' : '\\ell'))));
    }

  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openScriptLetterAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditScriptLetters(src);
  if (!r.issues) { if (app.toast) app.toast('Script letter symbol notation looks clean in ' + f + '.'); return true; }
  const summary = 'Script letter notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-script85-audit', 'Audit Script Letter Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No script letter symbol notation issues found.');
}
