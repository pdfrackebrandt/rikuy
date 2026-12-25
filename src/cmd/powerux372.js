// Power-user UI/UX wave 372 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. txfonts left join symbol notation ergonomics (src/ui/txlJoin372.js)
// 2. txfonts right join symbol notation ergonomics (src/ui/txrJoin372.js)
// 3. txfonts open join symbol notation ergonomics (src/ui/txopenJoin372.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserttxlJoin372Edits, cycletxlJoin372Edits, opentxlJoin372Audit } from '../ui/txlJoin372.js';
import { inserttxrJoin372Edits, cycletxrJoin372Edits, opentxrJoin372Audit } from '../ui/txrJoin372.js';
import { insertTxopenJoin372Edits, cycleTxopenJoin372Edits, openTxopenJoin372Audit } from '../ui/txopenJoin372.js';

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
















// ---- 1. Txfonts Left Join Symbol --------------------

function runInserttxlJoin372(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxlJoin372Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-left-join-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\lJoin' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxlJoin372(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxlJoin372Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts left join symbol such as \\lJoin or \\rJoin.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-left-join-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Left Join Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxlJoin372(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxlJoin372Audit(app, ctx.f);
}


// ---- 2. Txfonts Right Join Symbol --------------------

function runInserttxrJoin372(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserttxrJoin372Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-right-join-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\rJoin' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycletxrJoin372(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycletxrJoin372Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts right join symbol such as \\rJoin or \\lJoin.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-right-join-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Right Join Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudittxrJoin372(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opentxrJoin372Audit(app, ctx.f);
}


// ---- 3. Txfonts Open Join Symbol --------------------

function runInsertTxopenJoin372(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTxopenJoin372Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-txfonts-open-join-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\openJoin' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTxopenJoin372(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTxopenJoin372Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a txfonts open join symbol such as \\openJoin or \\bowtie.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-txfonts-open-join-symbol-at-caret', res.pos)) return false;
  toast(app, 'Txfonts Open Join Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTxopenJoin372(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTxopenJoin372Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-txfonts-left-join-symbol', 'Insert Txfonts Left Join Symbol',
    'Insert \\lJoin at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['lJoin Insert', 'Txfonts Left Join Symbol Insert', 'lJoin Insert'], runInserttxlJoin372),
  cmd('cycle-txfonts-left-join-symbol-at-caret', 'Cycle Txfonts Left Join Symbol at Caret',
    'Cycle the txfonts left join symbol at the caret between \\lJoin and \\rJoin (adds \\usepackage{amssymb} when needed)',
    ['lJoin rJoin Cycle', 'Txfonts Left Join Symbol Cycle', 'lJoin Cycle'], runCycletxlJoin372),
  cmd('audit-txfonts-left-join-symbol-notation', 'Audit Txfonts Left Join Symbol Notation',
    'Check math for pasted Unicode ⧏, and spelled-out "txfonts left join symbol" / "txfonts left join", with Jump buttons (read-only)',
    ['Unicode Txfonts Left Join Symbol Check', 'Spelled Txfonts Left Join Symbol Check', 'lJoin Check'], runAudittxlJoin372),
  cmd('insert-txfonts-right-join-symbol', 'Insert Txfonts Right Join Symbol',
    'Insert \\rJoin at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['rJoin Insert', 'Txfonts Right Join Symbol Insert', 'rJoin Insert'], runInserttxrJoin372),
  cmd('cycle-txfonts-right-join-symbol-at-caret', 'Cycle Txfonts Right Join Symbol at Caret',
    'Cycle the txfonts right join symbol at the caret between \\rJoin and \\lJoin (adds \\usepackage{amssymb} when needed)',
    ['rJoin lJoin Cycle', 'Txfonts Right Join Symbol Cycle', 'rJoin Cycle'], runCycletxrJoin372),
  cmd('audit-txfonts-right-join-symbol-notation', 'Audit Txfonts Right Join Symbol Notation',
    'Check math for pasted Unicode ⧐, and spelled-out "txfonts right join symbol" / "txfonts right join", with Jump buttons (read-only)',
    ['Unicode Txfonts Right Join Symbol Check', 'Spelled Txfonts Right Join Symbol Check', 'rJoin Check'], runAudittxrJoin372),
  cmd('insert-txfonts-open-join-symbol', 'Insert Txfonts Open Join Symbol',
    'Insert \\openJoin at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['openJoin Insert', 'Txfonts Open Join Symbol Insert', 'openJoin Insert'], runInsertTxopenJoin372),
  cmd('cycle-txfonts-open-join-symbol-at-caret', 'Cycle Txfonts Open Join Symbol at Caret',
    'Cycle the txfonts open join symbol at the caret between \\openJoin and \\bowtie (adds \\usepackage{amssymb} when needed)',
    ['openJoin bowtie Cycle', 'Txfonts Open Join Symbol Cycle', 'openJoin Cycle'], runCycleTxopenJoin372),
  cmd('audit-txfonts-open-join-symbol-notation', 'Audit Txfonts Open Join Symbol Notation',
    'Check math for pasted Unicode ✖, and spelled-out "txfonts open join symbol" / "txfonts open join", with Jump buttons (read-only)',
    ['Unicode Txfonts Open Join Symbol Check', 'Spelled Txfonts Open Join Symbol Check', 'openJoin Check'], runAuditTxopenJoin372),
]);

export const methods = {};
