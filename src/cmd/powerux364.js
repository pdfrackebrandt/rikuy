// Power-user UI/UX wave 364 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts box right symbol notation ergonomics (src/ui/txboxRight364.js)
// 2. txfonts box left arrow symbol notation ergonomics (src/ui/txboxleftlc364.js)
// 3. txfonts box right arrow symbol notation ergonomics (src/ui/txboxrightlc364.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxboxRight364Edits, cycletxboxRight364Edits, opentxboxRight364Audit } from '../ui/txboxRight364.js';
import { inserttxboxleftlc364Edits, cycletxboxleftlc364Edits, opentxboxleftlc364Audit } from '../ui/txboxleftlc364.js';
import { insertTxboxrightlc364Edits, cycleTxboxrightlc364Edits, openTxboxrightlc364Audit } from '../ui/txboxrightlc364.js';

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
















// ---- 1. Txfonts Box Right Symbol --------------------

function runInserttxboxRight364(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxboxRight364Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-box-right-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxRight' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxboxRight364(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxboxRight364Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts box right symbol such as \\boxRight or \\boxLeft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-box-right-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Box Right Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxboxRight364(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxboxRight364Audit(app, ctx.f);
}


// ---- 2. Txfonts Box Left Arrow Symbol --------------------

function runInserttxboxleftlc364(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxboxleftlc364Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-box-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxboxleftlc364(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxboxleftlc364Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts box left arrow symbol such as \\boxleft or \\boxright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-box-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Box Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxboxleftlc364(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxboxleftlc364Audit(app, ctx.f);
}


// ---- 3. Txfonts Box Right Arrow Symbol --------------------

function runInsertTxboxrightlc364(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxboxrightlc364Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-box-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxboxrightlc364(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxboxrightlc364Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts box right arrow symbol such as \\boxright or \\boxleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-box-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Box Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxboxrightlc364(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxboxrightlc364Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-box-right-symbol', 'Insert Txfonts Box Right Symbol',
    'Insert \\boxRight at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxRight Insert', 'Txfonts Box Right Symbol Insert', 'boxRight Insert'], runInserttxboxRight364),
  cmd('cycle-txfonts-box-right-symbol-at-caret', 'Cycle Txfonts Box Right Symbol at Caret',
    'Cycle the txfonts box right symbol at the caret between \\boxRight and \\boxLeft (adds \\usepackage{amssymb} when needed)',
    ['boxRight boxLeft Cycle', 'Txfonts Box Right Symbol Cycle', 'boxRight Cycle'], runCycletxboxRight364),
  cmd('audit-txfonts-box-right-symbol-notation', 'Audit Txfonts Box Right Symbol Notation',
    'Check math for pasted Unicode ⇨, and spelled-out "txfonts box right symbol" / "txfonts box right", with Jump buttons (read-only)',
    ['Unicode Txfonts Box Right Symbol Check', 'Spelled Txfonts Box Right Symbol Check', 'boxRight Check'], runAudittxboxRight364),
  cmd('insert-txfonts-box-left-arrow-symbol', 'Insert Txfonts Box Left Arrow Symbol',
    'Insert \\boxleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxleft Insert', 'Txfonts Box Left Arrow Symbol Insert', 'boxleft Insert'], runInserttxboxleftlc364),
  cmd('cycle-txfonts-box-left-arrow-symbol-at-caret', 'Cycle Txfonts Box Left Arrow Symbol at Caret',
    'Cycle the txfonts box left arrow symbol at the caret between \\boxleft and \\boxright (adds \\usepackage{amssymb} when needed)',
    ['boxleft boxright Cycle', 'Txfonts Box Left Arrow Symbol Cycle', 'boxleft Cycle'], runCycletxboxleftlc364),
  cmd('audit-txfonts-box-left-arrow-symbol-notation', 'Audit Txfonts Box Left Arrow Symbol Notation',
    'Check math for pasted Unicode ⇤, and spelled-out "txfonts box left arrow symbol" / "txfonts box left arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Box Left Arrow Symbol Check', 'Spelled Txfonts Box Left Arrow Symbol Check', 'boxleft Check'], runAudittxboxleftlc364),
  cmd('insert-txfonts-box-right-arrow-symbol', 'Insert Txfonts Box Right Arrow Symbol',
    'Insert \\boxright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxright Insert', 'Txfonts Box Right Arrow Symbol Insert', 'boxright Insert'], runInsertTxboxrightlc364),
  cmd('cycle-txfonts-box-right-arrow-symbol-at-caret', 'Cycle Txfonts Box Right Arrow Symbol at Caret',
    'Cycle the txfonts box right arrow symbol at the caret between \\boxright and \\boxleft (adds \\usepackage{amssymb} when needed)',
    ['boxright boxleft Cycle', 'Txfonts Box Right Arrow Symbol Cycle', 'boxright Cycle'], runCycleTxboxrightlc364),
  cmd('audit-txfonts-box-right-arrow-symbol-notation', 'Audit Txfonts Box Right Arrow Symbol Notation',
    'Check math for pasted Unicode ⮕, and spelled-out "txfonts box right arrow symbol" / "txfonts box right arrow", with Jump buttons (read-only)',
    ['Unicode Txfonts Box Right Arrow Symbol Check', 'Spelled Txfonts Box Right Arrow Symbol Check', 'boxright Check'], runAuditTxboxrightlc364),
]);

export const methods = {};
