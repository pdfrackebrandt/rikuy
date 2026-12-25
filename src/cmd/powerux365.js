// Power-user UI/UX wave 365 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts diamond dot symbol notation ergonomics (src/ui/txDiamonddot365.js)
// 2. txfonts diamond dot left symbol notation ergonomics (src/ui/txDiamonddotLeft365.js)
// 3. txfonts diamond dot right symbol notation ergonomics (src/ui/txDiamonddotRight365.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxDiamonddot365Edits, cycletxDiamonddot365Edits, opentxDiamonddot365Audit } from '../ui/txDiamonddot365.js';
import { inserttxDiamonddotLeft365Edits, cycletxDiamonddotLeft365Edits, opentxDiamonddotLeft365Audit } from '../ui/txDiamonddotLeft365.js';
import { insertTxDiamonddotRight365Edits, cycleTxDiamonddotRight365Edits, openTxDiamonddotRight365Audit } from '../ui/txDiamonddotRight365.js';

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
















// ---- 1. Txfonts Diamond Dot Symbol --------------------

function runInserttxDiamonddot365(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxDiamonddot365Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-diamond-dot-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Diamonddot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxDiamonddot365(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxDiamonddot365Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts diamond dot symbol such as \\Diamonddot or \\Diamondblack.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-diamond-dot-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Diamond Dot Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxDiamonddot365(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxDiamonddot365Audit(app, ctx.f);
}


// ---- 2. Txfonts Diamond Dot Left Symbol --------------------

function runInserttxDiamonddotLeft365(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxDiamonddotLeft365Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-diamond-dot-left-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\DiamonddotLeft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxDiamonddotLeft365(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxDiamonddotLeft365Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts diamond dot left symbol such as \\DiamonddotLeft or \\DiamonddotRight.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-diamond-dot-left-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Diamond Dot Left Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxDiamonddotLeft365(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxDiamonddotLeft365Audit(app, ctx.f);
}


// ---- 3. Txfonts Diamond Dot Right Symbol --------------------

function runInsertTxDiamonddotRight365(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxDiamonddotRight365Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-diamond-dot-right-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\DiamonddotRight' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxDiamonddotRight365(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxDiamonddotRight365Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts diamond dot right symbol such as \\DiamonddotRight or \\DiamonddotLeft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-diamond-dot-right-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Diamond Dot Right Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxDiamonddotRight365(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxDiamonddotRight365Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-diamond-dot-symbol', 'Insert Txfonts Diamond Dot Symbol',
    'Insert \\Diamonddot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Diamonddot Insert', 'Txfonts Diamond Dot Symbol Insert', 'Diamonddot Insert'], runInserttxDiamonddot365),
  cmd('cycle-txfonts-diamond-dot-symbol-at-caret', 'Cycle Txfonts Diamond Dot Symbol at Caret',
    'Cycle the txfonts diamond dot symbol at the caret between \\Diamonddot and \\Diamondblack (adds \\usepackage{amssymb} when needed)',
    ['Diamonddot Diamondblack Cycle', 'Txfonts Diamond Dot Symbol Cycle', 'Diamonddot Cycle'], runCycletxDiamonddot365),
  cmd('audit-txfonts-diamond-dot-symbol-notation', 'Audit Txfonts Diamond Dot Symbol Notation',
    'Check math for pasted Unicode ◈, and spelled-out "txfonts diamond dot symbol" / "txfonts diamond dot", with Jump buttons (read-only)',
    ['Unicode Txfonts Diamond Dot Symbol Check', 'Spelled Txfonts Diamond Dot Symbol Check', 'Diamonddot Check'], runAudittxDiamonddot365),
  cmd('insert-txfonts-diamond-dot-left-symbol', 'Insert Txfonts Diamond Dot Left Symbol',
    'Insert \\DiamonddotLeft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['DiamonddotLeft Insert', 'Txfonts Diamond Dot Left Symbol Insert', 'DiamonddotLeft Insert'], runInserttxDiamonddotLeft365),
  cmd('cycle-txfonts-diamond-dot-left-symbol-at-caret', 'Cycle Txfonts Diamond Dot Left Symbol at Caret',
    'Cycle the txfonts diamond dot left symbol at the caret between \\DiamonddotLeft and \\DiamonddotRight (adds \\usepackage{amssymb} when needed)',
    ['DiamonddotLeft DiamonddotRight Cycle', 'Txfonts Diamond Dot Left Symbol Cycle', 'DiamonddotLeft Cycle'], runCycletxDiamonddotLeft365),
  cmd('audit-txfonts-diamond-dot-left-symbol-notation', 'Audit Txfonts Diamond Dot Left Symbol Notation',
    'Check math for pasted Unicode ⤝, and spelled-out "txfonts diamond dot left symbol" / "txfonts diamond dot left", with Jump buttons (read-only)',
    ['Unicode Txfonts Diamond Dot Left Symbol Check', 'Spelled Txfonts Diamond Dot Left Symbol Check', 'DiamonddotLeft Check'], runAudittxDiamonddotLeft365),
  cmd('insert-txfonts-diamond-dot-right-symbol', 'Insert Txfonts Diamond Dot Right Symbol',
    'Insert \\DiamonddotRight at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['DiamonddotRight Insert', 'Txfonts Diamond Dot Right Symbol Insert', 'DiamonddotRight Insert'], runInsertTxDiamonddotRight365),
  cmd('cycle-txfonts-diamond-dot-right-symbol-at-caret', 'Cycle Txfonts Diamond Dot Right Symbol at Caret',
    'Cycle the txfonts diamond dot right symbol at the caret between \\DiamonddotRight and \\DiamonddotLeft (adds \\usepackage{amssymb} when needed)',
    ['DiamonddotRight DiamonddotLeft Cycle', 'Txfonts Diamond Dot Right Symbol Cycle', 'DiamonddotRight Cycle'], runCycleTxDiamonddotRight365),
  cmd('audit-txfonts-diamond-dot-right-symbol-notation', 'Audit Txfonts Diamond Dot Right Symbol Notation',
    'Check math for pasted Unicode ⤞, and spelled-out "txfonts diamond dot right symbol" / "txfonts diamond dot right", with Jump buttons (read-only)',
    ['Unicode Txfonts Diamond Dot Right Symbol Check', 'Spelled Txfonts Diamond Dot Right Symbol Check', 'DiamonddotRight Check'], runAuditTxDiamonddotRight365),
]);

export const methods = {};
