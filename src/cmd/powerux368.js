// Power-user UI/UX wave 368 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts diamond black symbol notation ergonomics (src/ui/txDiamondblack368.js)
// 2. txfonts square cap plus symbol notation ergonomics (src/ui/txsqcapplus368.js)
// 3. txfonts square cup plus symbol notation ergonomics (src/ui/txsqcupplus368.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxDiamondblack368Edits, cycletxDiamondblack368Edits, opentxDiamondblack368Audit } from '../ui/txDiamondblack368.js';
import { inserttxsqcapplus368Edits, cycletxsqcapplus368Edits, opentxsqcapplus368Audit } from '../ui/txsqcapplus368.js';
import { insertTxsqcupplus368Edits, cycleTxsqcupplus368Edits, openTxsqcupplus368Audit } from '../ui/txsqcupplus368.js';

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
















// ---- 1. Txfonts Diamond Black Symbol --------------------

function runInserttxDiamondblack368(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxDiamondblack368Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-diamond-black-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Diamondblack' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxDiamondblack368(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxDiamondblack368Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts diamond black symbol such as \\Diamondblack or \\Diamonddot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-diamond-black-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Diamond Black Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxDiamondblack368(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxDiamondblack368Audit(app, ctx.f);
}


// ---- 2. Txfonts Square Cap Plus Symbol --------------------

function runInserttxsqcapplus368(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxsqcapplus368Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-square-cap-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\sqcapplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxsqcapplus368(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxsqcapplus368Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts square cap plus symbol such as \\sqcapplus or \\sqcupplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-square-cap-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Square Cap Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxsqcapplus368(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxsqcapplus368Audit(app, ctx.f);
}


// ---- 3. Txfonts Square Cup Plus Symbol --------------------

function runInsertTxsqcupplus368(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxsqcupplus368Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-square-cup-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\sqcupplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxsqcupplus368(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxsqcupplus368Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts square cup plus symbol such as \\sqcupplus or \\sqcapplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-square-cup-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Square Cup Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxsqcupplus368(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxsqcupplus368Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-diamond-black-symbol', 'Insert Txfonts Diamond Black Symbol',
    'Insert \\Diamondblack at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Diamondblack Insert', 'Txfonts Diamond Black Symbol Insert', 'Diamondblack Insert'], runInserttxDiamondblack368),
  cmd('cycle-txfonts-diamond-black-symbol-at-caret', 'Cycle Txfonts Diamond Black Symbol at Caret',
    'Cycle the txfonts diamond black symbol at the caret between \\Diamondblack and \\Diamonddot (adds \\usepackage{amssymb} when needed)',
    ['Diamondblack Diamonddot Cycle', 'Txfonts Diamond Black Symbol Cycle', 'Diamondblack Cycle'], runCycletxDiamondblack368),
  cmd('audit-txfonts-diamond-black-symbol-notation', 'Audit Txfonts Diamond Black Symbol Notation',
    'Check math for pasted Unicode ♦, and spelled-out "txfonts diamond black symbol" / "txfonts diamond black", with Jump buttons (read-only)',
    ['Unicode Txfonts Diamond Black Symbol Check', 'Spelled Txfonts Diamond Black Symbol Check', 'Diamondblack Check'], runAudittxDiamondblack368),
  cmd('insert-txfonts-square-cap-plus-symbol', 'Insert Txfonts Square Cap Plus Symbol',
    'Insert \\sqcapplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['sqcapplus Insert', 'Txfonts Square Cap Plus Symbol Insert', 'sqcapplus Insert'], runInserttxsqcapplus368),
  cmd('cycle-txfonts-square-cap-plus-symbol-at-caret', 'Cycle Txfonts Square Cap Plus Symbol at Caret',
    'Cycle the txfonts square cap plus symbol at the caret between \\sqcapplus and \\sqcupplus (adds \\usepackage{amssymb} when needed)',
    ['sqcapplus sqcupplus Cycle', 'Txfonts Square Cap Plus Symbol Cycle', 'sqcapplus Cycle'], runCycletxsqcapplus368),
  cmd('audit-txfonts-square-cap-plus-symbol-notation', 'Audit Txfonts Square Cap Plus Symbol Notation',
    'Check math for pasted Unicode ⊓, and spelled-out "txfonts square cap plus symbol" / "txfonts square cap plus", with Jump buttons (read-only)',
    ['Unicode Txfonts Square Cap Plus Symbol Check', 'Spelled Txfonts Square Cap Plus Symbol Check', 'sqcapplus Check'], runAudittxsqcapplus368),
  cmd('insert-txfonts-square-cup-plus-symbol', 'Insert Txfonts Square Cup Plus Symbol',
    'Insert \\sqcupplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['sqcupplus Insert', 'Txfonts Square Cup Plus Symbol Insert', 'sqcupplus Insert'], runInsertTxsqcupplus368),
  cmd('cycle-txfonts-square-cup-plus-symbol-at-caret', 'Cycle Txfonts Square Cup Plus Symbol at Caret',
    'Cycle the txfonts square cup plus symbol at the caret between \\sqcupplus and \\sqcapplus (adds \\usepackage{amssymb} when needed)',
    ['sqcupplus sqcapplus Cycle', 'Txfonts Square Cup Plus Symbol Cycle', 'sqcupplus Cycle'], runCycleTxsqcupplus368),
  cmd('audit-txfonts-square-cup-plus-symbol-notation', 'Audit Txfonts Square Cup Plus Symbol Notation',
    'Check math for pasted Unicode ⊔, and spelled-out "txfonts square cup plus symbol" / "txfonts square cup plus", with Jump buttons (read-only)',
    ['Unicode Txfonts Square Cup Plus Symbol Check', 'Spelled Txfonts Square Cup Plus Symbol Check', 'sqcupplus Check'], runAuditTxsqcupplus368),
]);

export const methods = {};
