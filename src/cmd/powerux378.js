// Power-user UI/UX wave 378 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts big square cap plus symbol notation ergonomics (src/ui/txbigsqcapplus378.js)
// 2. txfonts big square cup plus symbol notation ergonomics (src/ui/txbigsqcupplus378.js)
// 3. txfonts double colon equals symbol notation ergonomics (src/ui/txColoneqq378.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxbigsqcapplus378Edits, cycletxbigsqcapplus378Edits, opentxbigsqcapplus378Audit } from '../ui/txbigsqcapplus378.js';
import { inserttxbigsqcupplus378Edits, cycletxbigsqcupplus378Edits, opentxbigsqcupplus378Audit } from '../ui/txbigsqcupplus378.js';
import { insertTxColoneqq378Edits, cycleTxColoneqq378Edits, openTxColoneqq378Audit } from '../ui/txColoneqq378.js';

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
















// ---- 1. Txfonts Big Square Cap Plus Symbol --------------------

function runInserttxbigsqcapplus378(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxbigsqcapplus378Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-big-square-cap-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bigsqcapplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxbigsqcapplus378(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxbigsqcapplus378Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts big square cap plus symbol such as \\bigsqcapplus or \\bigsqcap.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-big-square-cap-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Big Square Cap Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxbigsqcapplus378(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxbigsqcapplus378Audit(app, ctx.f);
}


// ---- 2. Txfonts Big Square Cup Plus Symbol --------------------

function runInserttxbigsqcupplus378(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxbigsqcupplus378Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-big-square-cup-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bigsqcupplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxbigsqcupplus378(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxbigsqcupplus378Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts big square cup plus symbol such as \\bigsqcupplus or \\bigsqcup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-big-square-cup-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Big Square Cup Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxbigsqcupplus378(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxbigsqcupplus378Audit(app, ctx.f);
}


// ---- 3. Txfonts Double Colon Equals Symbol --------------------

function runInsertTxColoneqq378(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxColoneqq378Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-double-colon-equals-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Coloneqq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxColoneqq378(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxColoneqq378Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts double colon equals symbol such as \\Coloneqq or \\coloneqq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-double-colon-equals-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Double Colon Equals Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxColoneqq378(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxColoneqq378Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-big-square-cap-plus-symbol', 'Insert Txfonts Big Square Cap Plus Symbol',
    'Insert \\bigsqcapplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bigsqcapplus Insert', 'Txfonts Big Square Cap Plus Symbol Insert', 'bigsqcapplus Insert'], runInserttxbigsqcapplus378),
  cmd('cycle-txfonts-big-square-cap-plus-symbol-at-caret', 'Cycle Txfonts Big Square Cap Plus Symbol at Caret',
    'Cycle the txfonts big square cap plus symbol at the caret between \\bigsqcapplus and \\bigsqcap (adds \\usepackage{amssymb} when needed)',
    ['bigsqcapplus bigsqcap Cycle', 'Txfonts Big Square Cap Plus Symbol Cycle', 'bigsqcapplus Cycle'], runCycletxbigsqcapplus378),
  cmd('audit-txfonts-big-square-cap-plus-symbol-notation', 'Audit Txfonts Big Square Cap Plus Symbol Notation',
    'Check math for pasted Unicode ⨅+, and spelled-out "txfonts big square cap plus symbol" / "txfonts big square cap plus", with Jump buttons (read-only)',
    ['Unicode Txfonts Big Square Cap Plus Symbol Check', 'Spelled Txfonts Big Square Cap Plus Symbol Check', 'bigsqcapplus Check'], runAudittxbigsqcapplus378),
  cmd('insert-txfonts-big-square-cup-plus-symbol', 'Insert Txfonts Big Square Cup Plus Symbol',
    'Insert \\bigsqcupplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bigsqcupplus Insert', 'Txfonts Big Square Cup Plus Symbol Insert', 'bigsqcupplus Insert'], runInserttxbigsqcupplus378),
  cmd('cycle-txfonts-big-square-cup-plus-symbol-at-caret', 'Cycle Txfonts Big Square Cup Plus Symbol at Caret',
    'Cycle the txfonts big square cup plus symbol at the caret between \\bigsqcupplus and \\bigsqcup (adds \\usepackage{amssymb} when needed)',
    ['bigsqcupplus bigsqcup Cycle', 'Txfonts Big Square Cup Plus Symbol Cycle', 'bigsqcupplus Cycle'], runCycletxbigsqcupplus378),
  cmd('audit-txfonts-big-square-cup-plus-symbol-notation', 'Audit Txfonts Big Square Cup Plus Symbol Notation',
    'Check math for pasted Unicode ⨆+, and spelled-out "txfonts big square cup plus symbol" / "txfonts big square cup plus", with Jump buttons (read-only)',
    ['Unicode Txfonts Big Square Cup Plus Symbol Check', 'Spelled Txfonts Big Square Cup Plus Symbol Check', 'bigsqcupplus Check'], runAudittxbigsqcupplus378),
  cmd('insert-txfonts-double-colon-equals-symbol', 'Insert Txfonts Double Colon Equals Symbol',
    'Insert \\Coloneqq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Coloneqq Insert', 'Txfonts Double Colon Equals Symbol Insert', 'Coloneqq Insert'], runInsertTxColoneqq378),
  cmd('cycle-txfonts-double-colon-equals-symbol-at-caret', 'Cycle Txfonts Double Colon Equals Symbol at Caret',
    'Cycle the txfonts double colon equals symbol at the caret between \\Coloneqq and \\coloneqq (adds \\usepackage{amssymb} when needed)',
    ['Coloneqq coloneqq Cycle', 'Txfonts Double Colon Equals Symbol Cycle', 'Coloneqq Cycle'], runCycleTxColoneqq378),
  cmd('audit-txfonts-double-colon-equals-symbol-notation', 'Audit Txfonts Double Colon Equals Symbol Notation',
    'Check math for pasted Unicode ∷=, and spelled-out "txfonts double colon equals symbol" / "txfonts double colon equals", with Jump buttons (read-only)',
    ['Unicode Txfonts Double Colon Equals Symbol Check', 'Spelled Txfonts Double Colon Equals Symbol Check', 'Coloneqq Check'], runAuditTxColoneqq378),
]);

export const methods = {};
