// Power-user UI/UX wave 362 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts multimap dot inverse symbol notation ergonomics (src/ui/txmultimapdotinv362.js)
// 2. txfonts box dot left symbol notation ergonomics (src/ui/txboxdotleft362.js)
// 3. txfonts box dot right symbol notation ergonomics (src/ui/txboxdotright362.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxmultimapdotinv362Edits, cycletxmultimapdotinv362Edits, opentxmultimapdotinv362Audit } from '../ui/txmultimapdotinv362.js';
import { inserttxboxdotleft362Edits, cycletxboxdotleft362Edits, opentxboxdotleft362Audit } from '../ui/txboxdotleft362.js';
import { insertTxboxdotright362Edits, cycleTxboxdotright362Edits, openTxboxdotright362Audit } from '../ui/txboxdotright362.js';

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
















// ---- 1. Txfonts Multimap Dot Inverse Symbol --------------------

function runInserttxmultimapdotinv362(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxmultimapdotinv362Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-multimap-dot-inverse-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\multimapdotinv' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxmultimapdotinv362(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxmultimapdotinv362Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts multimap dot inverse symbol such as \\multimapdotinv or \\multimapdot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-multimap-dot-inverse-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Multimap Dot Inverse Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxmultimapdotinv362(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxmultimapdotinv362Audit(app, ctx.f);
}


// ---- 2. Txfonts Box Dot Left Symbol --------------------

function runInserttxboxdotleft362(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxboxdotleft362Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-box-dot-left-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxdotLeft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxboxdotleft362(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxboxdotleft362Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts box dot left symbol such as \\boxdotLeft or \\boxdotRight.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-box-dot-left-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Box Dot Left Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxboxdotleft362(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxboxdotleft362Audit(app, ctx.f);
}


// ---- 3. Txfonts Box Dot Right Symbol --------------------

function runInsertTxboxdotright362(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxboxdotright362Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-box-dot-right-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\boxdotRight' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxboxdotright362(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxboxdotright362Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts box dot right symbol such as \\boxdotRight or \\boxdotLeft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-box-dot-right-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Box Dot Right Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxboxdotright362(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxboxdotright362Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-multimap-dot-inverse-symbol', 'Insert Txfonts Multimap Dot Inverse Symbol',
    'Insert \\multimapdotinv at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['multimapdotinv Insert', 'Txfonts Multimap Dot Inverse Symbol Insert', 'multimapdotinv Insert'], runInserttxmultimapdotinv362),
  cmd('cycle-txfonts-multimap-dot-inverse-symbol-at-caret', 'Cycle Txfonts Multimap Dot Inverse Symbol at Caret',
    'Cycle the txfonts multimap dot inverse symbol at the caret between \\multimapdotinv and \\multimapdot (adds \\usepackage{amssymb} when needed)',
    ['multimapdotinv multimapdot Cycle', 'Txfonts Multimap Dot Inverse Symbol Cycle', 'multimapdotinv Cycle'], runCycletxmultimapdotinv362),
  cmd('audit-txfonts-multimap-dot-inverse-symbol-notation', 'Audit Txfonts Multimap Dot Inverse Symbol Notation',
    'Check math for pasted Unicode ⟜, and spelled-out "txfonts multimap dot inverse symbol" / "txfonts multimap dot inverse", with Jump buttons (read-only)',
    ['Unicode Txfonts Multimap Dot Inverse Symbol Check', 'Spelled Txfonts Multimap Dot Inverse Symbol Check', 'multimapdotinv Check'], runAudittxmultimapdotinv362),
  cmd('insert-txfonts-box-dot-left-symbol', 'Insert Txfonts Box Dot Left Symbol',
    'Insert \\boxdotLeft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxdotLeft Insert', 'Txfonts Box Dot Left Symbol Insert', 'boxdotLeft Insert'], runInserttxboxdotleft362),
  cmd('cycle-txfonts-box-dot-left-symbol-at-caret', 'Cycle Txfonts Box Dot Left Symbol at Caret',
    'Cycle the txfonts box dot left symbol at the caret between \\boxdotLeft and \\boxdotRight (adds \\usepackage{amssymb} when needed)',
    ['boxdotLeft boxdotRight Cycle', 'Txfonts Box Dot Left Symbol Cycle', 'boxdotLeft Cycle'], runCycletxboxdotleft362),
  cmd('audit-txfonts-box-dot-left-symbol-notation', 'Audit Txfonts Box Dot Left Symbol Notation',
    'Check math for pasted Unicode ⍇, and spelled-out "txfonts box dot left symbol" / "txfonts box dot left", with Jump buttons (read-only)',
    ['Unicode Txfonts Box Dot Left Symbol Check', 'Spelled Txfonts Box Dot Left Symbol Check', 'boxdotLeft Check'], runAudittxboxdotleft362),
  cmd('insert-txfonts-box-dot-right-symbol', 'Insert Txfonts Box Dot Right Symbol',
    'Insert \\boxdotRight at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['boxdotRight Insert', 'Txfonts Box Dot Right Symbol Insert', 'boxdotRight Insert'], runInsertTxboxdotright362),
  cmd('cycle-txfonts-box-dot-right-symbol-at-caret', 'Cycle Txfonts Box Dot Right Symbol at Caret',
    'Cycle the txfonts box dot right symbol at the caret between \\boxdotRight and \\boxdotLeft (adds \\usepackage{amssymb} when needed)',
    ['boxdotRight boxdotLeft Cycle', 'Txfonts Box Dot Right Symbol Cycle', 'boxdotRight Cycle'], runCycleTxboxdotright362),
  cmd('audit-txfonts-box-dot-right-symbol-notation', 'Audit Txfonts Box Dot Right Symbol Notation',
    'Check math for pasted Unicode ⍈, and spelled-out "txfonts box dot right symbol" / "txfonts box dot right", with Jump buttons (read-only)',
    ['Unicode Txfonts Box Dot Right Symbol Check', 'Spelled Txfonts Box Dot Right Symbol Check', 'boxdotRight Check'], runAuditTxboxdotright362),
]);

export const methods = {};
