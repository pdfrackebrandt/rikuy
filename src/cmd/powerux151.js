// Power-user UI/UX wave 151 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Bouquet symbol notation ergonomics (src/ui/bouquet151.js)
// 2. Gents room symbol notation ergonomics (src/ui/gentsroom151.js)
// 3. Hollow box symbol notation ergonomics (src/ui/hollowbox151.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertBouquet151Edits, cycleBouquet151Edits, openBouquet151Audit } from '../ui/bouquet151.js';
import { insertGentsroom151Edits, cycleGentsroom151Edits, openGentsroom151Audit } from '../ui/gentsroom151.js';
import { insertHollowbox151Edits, cycleHollowbox151Edits, openHollowbox151Audit } from '../ui/hollowbox151.js';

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
















// ---- 1. Bouquet Symbol --------------------

function runInsertBouquet151(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBouquet151Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-bouquet-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Bouquet' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBouquet151(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBouquet151Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a bouquet symbol such as \\Bouquet or \\Heart.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-bouquet-symbol-at-caret', res.pos)) return false;
  toast(app, 'Bouquet Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBouquet151(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBouquet151Audit(app, ctx.f);
}


// ---- 2. Gents Room Symbol --------------------

function runInsertGentsroom151(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGentsroom151Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-gents-room-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Gentsroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleGentsroom151(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGentsroom151Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a gents room symbol such as \\Gentsroom or \\Ladiesroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-gents-room-symbol-at-caret', res.pos)) return false;
  toast(app, 'Gents Room Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditGentsroom151(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGentsroom151Audit(app, ctx.f);
}


// ---- 3. Hollow Box Symbol --------------------

function runInsertHollowbox151(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHollowbox151Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-hollow-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\HollowBox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHollowbox151(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHollowbox151Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a hollow box symbol such as \\HollowBox or \\CrossedBox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-hollow-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'Hollow Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHollowbox151(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHollowbox151Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-bouquet-symbol', 'Insert Bouquet Symbol',
    'Insert \\Bouquet at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bouquet Insert', 'Bouquet Symbol Insert', 'Marvosym Bouquet Insert'], runInsertBouquet151),
  cmd('cycle-bouquet-symbol-at-caret', 'Cycle Bouquet Symbol at Caret',
    'Cycle the bouquet symbol at the caret between \\Bouquet and \\Heart (adds \\usepackage{amssymb} when needed)',
    ['Bouquet Heart Cycle', 'Bouquet Symbol Cycle', 'Marvosym Bouquet Cycle'], runCycleBouquet151),
  cmd('audit-bouquet-symbol-notation', 'Audit Bouquet Symbol Notation',
    'Check math for pasted Unicode 💐, and spelled-out "bouquet symbol" / "bouquet" / "Bouquet", with Jump buttons (read-only)',
    ['Unicode Bouquet Symbol Check', 'Spelled Bouquet Symbol Check', 'Bouquet Check'], runAuditBouquet151),
  cmd('insert-gents-room-symbol', 'Insert Gents Room Symbol',
    'Insert \\Gentsroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Gentsroom Insert', 'Gents Room Symbol Insert', 'Gents Room Insert'], runInsertGentsroom151),
  cmd('cycle-gents-room-symbol-at-caret', 'Cycle Gents Room Symbol at Caret',
    'Cycle the gents room symbol at the caret between \\Gentsroom and \\Ladiesroom (adds \\usepackage{amssymb} when needed)',
    ['Gentsroom Ladiesroom Cycle', 'Gents Room Symbol Cycle', 'Gents Room Cycle'], runCycleGentsroom151),
  cmd('audit-gents-room-symbol-notation', 'Audit Gents Room Symbol Notation',
    'Check math for pasted Unicode 🚹, and spelled-out "gents room symbol" / "gents room" / "gentsroom", with Jump buttons (read-only)',
    ['Unicode Gents Room Symbol Check', 'Spelled Gents Room Symbol Check', 'Gentsroom Check'], runAuditGentsroom151),
  cmd('insert-hollow-box-symbol', 'Insert Hollow Box Symbol',
    'Insert \\HollowBox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['HollowBox Insert', 'Hollow Box Symbol Insert', 'Hollow Box Insert'], runInsertHollowbox151),
  cmd('cycle-hollow-box-symbol-at-caret', 'Cycle Hollow Box Symbol at Caret',
    'Cycle the hollow box symbol at the caret between \\HollowBox and \\CrossedBox (adds \\usepackage{amssymb} when needed)',
    ['HollowBox CrossedBox Cycle', 'Hollow Box Symbol Cycle', 'Hollow Box Cycle'], runCycleHollowbox151),
  cmd('audit-hollow-box-symbol-notation', 'Audit Hollow Box Symbol Notation',
    'Check math for pasted Unicode ☐, and spelled-out "hollow box symbol" / "hollow box" / "hollowbox", with Jump buttons (read-only)',
    ['Unicode Hollow Box Symbol Check', 'Spelled Hollow Box Symbol Check', 'HollowBox Check'], runAuditHollowbox151),
]);

export const methods = {};
