// Power-user UI/UX wave 367 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts diamond right symbol notation ergonomics (src/ui/txDiamondRight367.js)
// 2. txfonts diamond left arrow symbol notation ergonomics (src/ui/txDiamondleftlc367.js)
// 3. txfonts diamond right arrow symbol notation ergonomics (src/ui/txDiamondrightlc367.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxDiamondRight367Edits, cycletxDiamondRight367Edits, opentxDiamondRight367Audit } from '../ui/txDiamondRight367.js';
import { inserttxDiamondleftlc367Edits, cycletxDiamondleftlc367Edits, opentxDiamondleftlc367Audit } from '../ui/txDiamondleftlc367.js';
import { insertTxDiamondrightlc367Edits, cycleTxDiamondrightlc367Edits, openTxDiamondrightlc367Audit } from '../ui/txDiamondrightlc367.js';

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
















// ---- 1. Txfonts Diamond Right Symbol --------------------

function runInserttxDiamondRight367(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxDiamondRight367Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-diamond-right-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\DiamondRight' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxDiamondRight367(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxDiamondRight367Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts diamond right symbol such as \\DiamondRight or \\DiamondLeft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-diamond-right-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Diamond Right Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxDiamondRight367(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxDiamondRight367Audit(app, ctx.f);
}


// ---- 2. Txfonts Diamond Left Arrow Symbol --------------------

function runInserttxDiamondleftlc367(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxDiamondleftlc367Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-diamond-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Diamondleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxDiamondleftlc367(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxDiamondleftlc367Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts diamond left arrow symbol such as \\Diamondleft or \\Diamondright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-diamond-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Diamond Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxDiamondleftlc367(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxDiamondleftlc367Audit(app, ctx.f);
}


// ---- 3. Txfonts Diamond Right Arrow Symbol --------------------

function runInsertTxDiamondrightlc367(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxDiamondrightlc367Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-diamond-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Diamondright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxDiamondrightlc367(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxDiamondrightlc367Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts diamond right arrow symbol such as \\Diamondright or \\Diamondleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-diamond-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Diamond Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxDiamondrightlc367(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxDiamondrightlc367Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-diamond-right-symbol', 'Insert Txfonts Diamond Right Symbol',
    'Insert \\DiamondRight at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['DiamondRight Insert', 'Txfonts Diamond Right Symbol Insert', 'DiamondRight Insert'], runInserttxDiamondRight367),
  cmd('cycle-txfonts-diamond-right-symbol-at-caret', 'Cycle Txfonts Diamond Right Symbol at Caret',
    'Cycle the txfonts diamond right symbol at the caret between \\DiamondRight and \\DiamondLeft (adds \\usepackage{amssymb} when needed)',
    ['DiamondRight DiamondLeft Cycle', 'Txfonts Diamond Right Symbol Cycle', 'DiamondRight Cycle'], runCycletxDiamondRight367),
  cmd('audit-txfonts-diamond-right-symbol-notation', 'Audit Txfonts Diamond Right Symbol Notation',
    'Check math for pasted Unicode ⤠, and spelled-out "txfonts diamond right symbol" / "txfonts diamond right", with Jump buttons (read-only)',
    ['Unicode Txfonts Diamond Right Symbol Check', 'Spelled Txfonts Diamond Right Symbol Check', 'DiamondRight Check'], runAudittxDiamondRight367),
  cmd('insert-txfonts-diamond-left-arrow-symbol', 'Insert Txfonts Diamond Left Arrow Symbol',
    'Insert \\Diamondleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Diamondleft Insert', 'Txfonts Diamond Left Arrow Symbol Insert', 'Diamondleft Insert'], runInserttxDiamondleftlc367),
  cmd('cycle-txfonts-diamond-left-arrow-symbol-at-caret', 'Cycle Txfonts Diamond Left Arrow Symbol at Caret',
    'Cycle the txfonts diamond left arrow symbol at the caret between \\Diamondleft and \\Diamondright (adds \\usepackage{amssymb} when needed)',
    ['Diamondleft Diamondright Cycle', 'Txfonts Diamond Left Arrow Symbol Cycle', 'Diamondleft Cycle'], runCycletxDiamondleftlc367),
  cmd('audit-txfonts-diamond-left-arrow-symbol-notation', 'Audit Txfonts Diamond Left Arrow Symbol Notation',
    'Check math for pasted Unicode ⤝, and spelled-out "txfonts diamond left arrow symbol" / "txfonts diamond left arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Diamond Left Arrow Symbol Check', 'Spelled Txfonts Diamond Left Arrow Symbol Check', 'Diamondleft Check'], runAudittxDiamondleftlc367),
  cmd('insert-txfonts-diamond-right-arrow-symbol', 'Insert Txfonts Diamond Right Arrow Symbol',
    'Insert \\Diamondright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Diamondright Insert', 'Txfonts Diamond Right Arrow Symbol Insert', 'Diamondright Insert'], runInsertTxDiamondrightlc367),
  cmd('cycle-txfonts-diamond-right-arrow-symbol-at-caret', 'Cycle Txfonts Diamond Right Arrow Symbol at Caret',
    'Cycle the txfonts diamond right arrow symbol at the caret between \\Diamondright and \\Diamondleft (adds \\usepackage{amssymb} when needed)',
    ['Diamondright Diamondleft Cycle', 'Txfonts Diamond Right Arrow Symbol Cycle', 'Diamondright Cycle'], runCycleTxDiamondrightlc367),
  cmd('audit-txfonts-diamond-right-arrow-symbol-notation', 'Audit Txfonts Diamond Right Arrow Symbol Notation',
    'Check math for pasted Unicode ⤞, and spelled-out "txfonts diamond right arrow symbol" / "txfonts diamond right arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Diamond Right Arrow Symbol Check', 'Spelled Txfonts Diamond Right Arrow Symbol Check', 'Diamondright Check'], runAuditTxDiamondrightlc367),
]);

export const methods = {};
