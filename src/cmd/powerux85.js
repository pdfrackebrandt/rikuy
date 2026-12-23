// Power-user UI/UX wave 85 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Hebrew letter symbol notation ergonomics (src/ui/hebrew85.js)
// 2. Script letter symbol notation (ell, h-bar, Weierstrass p) ergonomics (src/ui/script85.js)
// 3. Card suit symbol notation ergonomics (src/ui/suit85.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertAlephEdits, cycleHebrewLetterEdits, openHebrewLetterAudit } from '../ui/hebrew85.js';
import { insertEllEdits, cycleScriptLetterEdits, openScriptLetterAudit } from '../ui/script85.js';
import { insertHeartSuitEdits, cycleCardSuitEdits, openCardSuitAudit } from '../ui/suit85.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const sameFile = list.filter((e) => e.f === f);
  const pos = explicit != null ? explicit : (cur ? adjustPos(cur.a, sameFile) : null);
  let next = null;
  if (cur && !cur.fromSource) {
    if (sel) next = { f, selA: sel.a, selB: sel.b };
    else if (pos != null) next = { f, p: pos, bias: -1 };
  }
  app.closeGroup();
  app.commit(list, next, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const n = doc.getValue().length;
    if (sel) doc.setSelection(doc.posFromIndex(Math.min(sel.a, n)), doc.posFromIndex(Math.min(sel.b, n)));
    else if (pos != null) doc.setCursor(doc.posFromIndex(Math.min(pos, n)));
    app.cm.focus();
  }
  return true;
}

function ctxOf(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return null;
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  return { f: cur.f, cur, src };
}


// ---- 1. Hebrew letter symbols --------------------------------------------------------------------

function runInsertAleph(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAlephEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-aleph-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\aleph.');
  return true;
}

function runCycleHebrew(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHebrewLetterEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a Hebrew letter symbol such as \\aleph, \\beth, \\gimel or \\daleth.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-hebrew-letter-at-caret', res.pos)) return false;
  toast(app, 'Hebrew letter symbol: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHebrew(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHebrewLetterAudit(app, ctx.f);
}

// ---- 2. Script letter symbols --------------------------------------------------------------------

function runInsertEll(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEllEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-script-ell', null, res.sel)) return false;
  toast(app, 'Inserted \\ell.');
  return true;
}

function runCycleScript(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleScriptLetterEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a script letter symbol such as \\ell, \\hbar or \\wp.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-script-letter-at-caret', res.pos)) return false;
  toast(app, 'Script letter symbol: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runAuditScript(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openScriptLetterAudit(app, ctx.f);
}

// ---- 3. Card suit symbols ------------------------------------------------------------------------

function runInsertHeart(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHeartSuitEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-heart-suit', null, res.sel)) return false;
  toast(app, 'Inserted \\heartsuit.');
  return true;
}

function runCycleSuit(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCardSuitEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a card suit such as \\heartsuit, \\spadesuit, \\clubsuit or \\diamondsuit.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-card-suit-at-caret', res.pos)) return false;
  toast(app, 'Card suit: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runAuditSuit(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCardSuitAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-aleph-symbol', 'Insert Aleph Symbol',
    'Insert \\aleph at the caret (replacing the selection; in $...$ outside math)',
    ['Aleph Symbol Insert', 'Hebrew Aleph Insert', 'Cardinality Aleph Insert'], runInsertAleph),
  cmd('cycle-hebrew-letter-at-caret', 'Cycle Hebrew Letter Symbol at Caret',
    'Cycle the Hebrew letter symbol at the caret through \\aleph, \\beth, \\gimel and \\daleth (adds \\usepackage{amssymb} when needed)',
    ['Aleph Beth Gimel Cycle', 'Hebrew Letter Cycle', 'Aleph Symbol Cycle'], runCycleHebrew),
  cmd('audit-hebrew-letter-notation', 'Audit Hebrew Letter Notation',
    'Check math for pasted Unicode \u2135 \u2136 \u2137 \u2138, and spelled-out "aleph" / "beth" / "gimel" / "daleth", with Jump buttons (read-only)',
    ['Unicode Aleph Check', 'Spelled Aleph Check', 'Hebrew Letter Symbol Check'], runAuditHebrew),
  cmd('insert-script-ell', 'Insert Script Ell',
    'Insert \\ell at the caret (replacing the selection; in $...$ outside math)',
    ['Script Ell Insert', 'Ell Symbol Insert', 'Cursive Ell Insert'], runInsertEll),
  cmd('cycle-script-letter-at-caret', 'Cycle Script Letter Symbol at Caret',
    'Cycle the script letter symbol at the caret through \\ell, \\hbar and \\wp',
    ['Ell Hbar Cycle', 'Script Ell Cycle', 'H-Bar Weierstrass Cycle'], runCycleScript),
  cmd('audit-script-letter-notation', 'Audit Script Letter Notation',
    'Check math for pasted Unicode \u2113 \u210e \u210f \u2118, and spelled-out "script ell" / "script l" / "h bar" / "hbar" / "weierstrass p", with Jump buttons (read-only)',
    ['Unicode Script Ell Check', 'Unicode H-Bar Check', 'Spelled Script Letter Check'], runAuditScript),
  cmd('insert-heart-suit', 'Insert Heart Suit',
    'Insert \\heartsuit at the caret (replacing the selection; in $...$ outside math)',
    ['Heart Suit Insert', 'Heart Symbol Insert', 'Card Heart Insert'], runInsertHeart),
  cmd('cycle-card-suit-at-caret', 'Cycle Card Suit at Caret',
    'Cycle the card suit symbol at the caret through \\heartsuit, \\spadesuit, \\clubsuit and \\diamondsuit',
    ['Card Suit Cycle', 'Hearts Spades Clubs Diamonds Cycle', 'Suit Symbol Cycle'], runCycleSuit),
  cmd('audit-card-suit-notation', 'Audit Card Suit Notation',
    'Check math for pasted Unicode \u2665 \u2660 \u2663 \u2666, spelled-out "heart suit" / "spade suit" / "club suit" / "diamond suit", and suit words right after a card rank, with Jump buttons (read-only)',
    ['Unicode Card Suit Check', 'Spelled Suit Check', 'Card Rank Suit Word Check'], runAuditSuit),
]);

export const methods = {};
