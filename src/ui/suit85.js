// Power-user UI/UX wave 85: Card Suit Symbol Notation Ergonomics (Tell Me only).
//   - Insert Heart Suit (\heartsuit, in $...$ outside math)
//   - Cycle Card Suit at Caret (\heartsuit -> \spadesuit -> \clubsuit -> \diamondsuit -> \heartsuit)
//   - Audit Card Suit Notation (read-only): pasted Unicode ♥ ♠ ♣ ♦ (and the text-style
//     ♡ ♤ ♧), spelled-out "heart suit" / "spade suit" / "club suit" / "diamond suit" in math, and
//     the words hearts / spades / clubs / diamonds used as a suit right after a card rank ("A hearts").
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';

const SYM_RE = /\\(heartsuit|spadesuit|clubsuit|diamondsuit)(?![A-Za-z])/g;
const RING = ['heartsuit', 'spadesuit', 'clubsuit', 'diamondsuit'];

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] });
  return out;
}

// ---- 1. Insert Heart Suit ---------------------------------------------------------------------

export function insertHeartSuitEdits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\heartsuit';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  return { ...r, sel: { a: r.sel.a, b: r.sel.a } };
}

// ---- 2. Cycle Card Suit at Caret ----------------------------------------------------------------

export function cycleCardSuitEdits(src, selA, selB) {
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

// ---- 3. Audit Card Suit Notation (read-only) ----------------------------------------------------

export function auditCardSuits(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0, rank: 0 };
  const uniFix = { '\u2665': '\\heartsuit', '\u2661': '\\heartsuit', '\u2660': '\\spadesuit', '\u2664': '\\spadesuit', '\u2663': '\\clubsuit', '\u2667': '\\clubsuit', '\u2666': '\\diamondsuit' };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[\u2661\u2664\u2665\u2660\u2663\u2666\u2667]/g;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as ' + uniFix[m[0]]));
    }
    const reS = /(?<![\\A-Za-z])(heart suit|spade suit|club suit|diamond suit)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + m[1] + '" in math', 'Write the symbol as ' + ('\\' + m[1].split(' ')[0] + 'suit')));
    }
    // A suit word right after a card rank ("A hearts", "10 spades", "K clubs"); the plain words
    // elsewhere in math are left alone.
    const reR = /(?:10|[2-9AJQKajqk])\s+(hearts|spades|clubs|diamonds)(?![A-Za-z])/g;
    for (let m; (m = reR.exec(seg));) {
      counts.rank++;
      rows.push(row(src, r.s + m.index, 'Suit word "' + m[1] + '" after a card rank in math', 'Write the suit as \\' + m[1].slice(0, -1) + 'suit'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openCardSuitAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditCardSuits(src);
  if (!r.issues) { if (app.toast) app.toast('Card suit symbol notation looks clean in ' + f + '.'); return true; }
  const summary = 'Card suit notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.rank + ' suit word' + (r.rank === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-suit85-audit', 'Audit Card Suit Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No card suit symbol notation issues found.');
}
