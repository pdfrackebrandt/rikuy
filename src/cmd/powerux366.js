// Power-user UI/UX wave 366 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts diamond dot left arrow symbol notation ergonomics (src/ui/txDiamonddotleftlc366.js)
// 2. txfonts diamond dot right arrow symbol notation ergonomics (src/ui/txDiamonddotrightlc366.js)
// 3. txfonts diamond left symbol notation ergonomics (src/ui/txDiamondLeft366.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxDiamonddotleftlc366Edits, cycletxDiamonddotleftlc366Edits, opentxDiamonddotleftlc366Audit } from '../ui/txDiamonddotleftlc366.js';
import { inserttxDiamonddotrightlc366Edits, cycletxDiamonddotrightlc366Edits, opentxDiamonddotrightlc366Audit } from '../ui/txDiamonddotrightlc366.js';
import { insertTxDiamondLeft366Edits, cycleTxDiamondLeft366Edits, openTxDiamondLeft366Audit } from '../ui/txDiamondLeft366.js';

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
















// ---- 1. Txfonts Diamond Dot Left Arrow Symbol --------------------

function runInserttxDiamonddotleftlc366(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxDiamonddotleftlc366Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-diamond-dot-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Diamonddotleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxDiamonddotleftlc366(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxDiamonddotleftlc366Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts diamond dot left arrow symbol such as \\Diamonddotleft or \\Diamonddotright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-diamond-dot-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Diamond Dot Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxDiamonddotleftlc366(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxDiamonddotleftlc366Audit(app, ctx.f);
}


// ---- 2. Txfonts Diamond Dot Right Arrow Symbol --------------------

function runInserttxDiamonddotrightlc366(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxDiamonddotrightlc366Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-diamond-dot-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Diamonddotright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxDiamonddotrightlc366(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxDiamonddotrightlc366Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts diamond dot right arrow symbol such as \\Diamonddotright or \\Diamonddotleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-diamond-dot-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Diamond Dot Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxDiamonddotrightlc366(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxDiamonddotrightlc366Audit(app, ctx.f);
}


// ---- 3. Txfonts Diamond Left Symbol --------------------

function runInsertTxDiamondLeft366(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxDiamondLeft366Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-diamond-left-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\DiamondLeft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxDiamondLeft366(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxDiamondLeft366Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts diamond left symbol such as \\DiamondLeft or \\DiamondRight.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-diamond-left-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Diamond Left Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxDiamondLeft366(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxDiamondLeft366Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-diamond-dot-left-arrow-symbol', 'Insert Txfonts Diamond Dot Left Arrow Symbol',
    'Insert \\Diamonddotleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Diamonddotleft Insert', 'Txfonts Diamond Dot Left Arrow Symbol Insert', 'Diamonddotleft Insert'], runInserttxDiamonddotleftlc366),
  cmd('cycle-txfonts-diamond-dot-left-arrow-symbol-at-caret', 'Cycle Txfonts Diamond Dot Left Arrow Symbol at Caret',
    'Cycle the txfonts diamond dot left arrow symbol at the caret between \\Diamonddotleft and \\Diamonddotright (adds \\usepackage{amssymb} when needed)',
    ['Diamonddotleft Diamonddotright Cycle', 'Txfonts Diamond Dot Left Arrow Symbol Cycle', 'Diamonddotleft Cycle'], runCycletxDiamonddotleftlc366),
  cmd('audit-txfonts-diamond-dot-left-arrow-symbol-notation', 'Audit Txfonts Diamond Dot Left Arrow Symbol Notation',
    'Check math for pasted Unicode ⤝, and spelled-out "txfonts diamond dot left arrow symbol" / "txfonts diamond dot left arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Diamond Dot Left Arrow Symbol Check', 'Spelled Txfonts Diamond Dot Left Arrow Symbol Check', 'Diamonddotleft Check'], runAudittxDiamonddotleftlc366),
  cmd('insert-txfonts-diamond-dot-right-arrow-symbol', 'Insert Txfonts Diamond Dot Right Arrow Symbol',
    'Insert \\Diamonddotright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Diamonddotright Insert', 'Txfonts Diamond Dot Right Arrow Symbol Insert', 'Diamonddotright Insert'], runInserttxDiamonddotrightlc366),
  cmd('cycle-txfonts-diamond-dot-right-arrow-symbol-at-caret', 'Cycle Txfonts Diamond Dot Right Arrow Symbol at Caret',
    'Cycle the txfonts diamond dot right arrow symbol at the caret between \\Diamonddotright and \\Diamonddotleft (adds \\usepackage{amssymb} when needed)',
    ['Diamonddotright Diamonddotleft Cycle', 'Txfonts Diamond Dot Right Arrow Symbol Cycle', 'Diamonddotright Cycle'], runCycletxDiamonddotrightlc366),
  cmd('audit-txfonts-diamond-dot-right-arrow-symbol-notation', 'Audit Txfonts Diamond Dot Right Arrow Symbol Notation',
    'Check math for pasted Unicode ⤞, and spelled-out "txfonts diamond dot right arrow symbol" / "txfonts diamond dot right arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Diamond Dot Right Arrow Symbol Check', 'Spelled Txfonts Diamond Dot Right Arrow Symbol Check', 'Diamonddotright Check'], runAudittxDiamonddotrightlc366),
  cmd('insert-txfonts-diamond-left-symbol', 'Insert Txfonts Diamond Left Symbol',
    'Insert \\DiamondLeft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['DiamondLeft Insert', 'Txfonts Diamond Left Symbol Insert', 'DiamondLeft Insert'], runInsertTxDiamondLeft366),
  cmd('cycle-txfonts-diamond-left-symbol-at-caret', 'Cycle Txfonts Diamond Left Symbol at Caret',
    'Cycle the txfonts diamond left symbol at the caret between \\DiamondLeft and \\DiamondRight (adds \\usepackage{amssymb} when needed)',
    ['DiamondLeft DiamondRight Cycle', 'Txfonts Diamond Left Symbol Cycle', 'DiamondLeft Cycle'], runCycleTxDiamondLeft366),
  cmd('audit-txfonts-diamond-left-symbol-notation', 'Audit Txfonts Diamond Left Symbol Notation',
    'Check math for pasted Unicode ⤟, and spelled-out "txfonts diamond left symbol" / "txfonts diamond left", with Jump buttons (read-only)',
    ['Unicode Txfonts Diamond Left Symbol Check', 'Spelled Txfonts Diamond Left Symbol Check', 'DiamondLeft Check'], runAuditTxDiamondLeft366),
]);

export const methods = {};
