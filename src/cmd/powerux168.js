// Power-user UI/UX wave 168 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. no wash symbol notation ergonomics (src/ui/nowash168.js)
// 2. fax symbol notation ergonomics (src/ui/faxsymbol168.js)
// 3. deleatur symbol notation ergonomics (src/ui/deleatur168.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNowash168Edits, cycleNowash168Edits, openNowash168Audit } from '../ui/nowash168.js';
import { insertFaxsymbol168Edits, cycleFaxsymbol168Edits, openFaxsymbol168Audit } from '../ui/faxsymbol168.js';
import { insertDeleatur168Edits, cycleDeleatur168Edits, openDeleatur168Audit } from '../ui/deleatur168.js';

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
















// ---- 1. No Wash Symbol --------------------

function runInsertNowash168(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNowash168Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-no-wash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\NoWash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNowash168(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNowash168Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a no wash symbol such as \\NoWash or \\Dontwash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-no-wash-symbol-at-caret', res.pos)) return false;
  toast(app, 'No Wash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNowash168(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNowash168Audit(app, ctx.f);
}


// ---- 2. Fax Symbol --------------------

function runInsertFaxsymbol168(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFaxsymbol168Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-fax-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Fax' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFaxsymbol168(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFaxsymbol168Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a fax symbol such as \\Fax or \\Faxmachine.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-fax-symbol-at-caret', res.pos)) return false;
  toast(app, 'Fax Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFaxsymbol168(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFaxsymbol168Audit(app, ctx.f);
}


// ---- 3. Deleatur Symbol --------------------

function runInsertDeleatur168(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDeleatur168Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-deleatur-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Deleatur' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDeleatur168(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDeleatur168Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an deleatur symbol such as \\Deleatur or \\Denarius.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-deleatur-symbol-at-caret', res.pos)) return false;
  toast(app, 'Deleatur Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDeleatur168(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDeleatur168Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-no-wash-symbol', 'Insert No Wash Symbol',
    'Insert \\NoWash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['NoWash Insert', 'No Wash Symbol Insert', 'NoWash Insert'], runInsertNowash168),
  cmd('cycle-no-wash-symbol-at-caret', 'Cycle No Wash Symbol at Caret',
    'Cycle the no wash symbol at the caret between \\NoWash and \\Dontwash (adds \\usepackage{amssymb} when needed)',
    ['NoWash Dontwash Cycle', 'No Wash Symbol Cycle', 'NoWash Cycle'], runCycleNowash168),
  cmd('audit-no-wash-symbol-notation', 'Audit No Wash Symbol Notation',
    'Check math for pasted Unicode 🚿, and spelled-out "no wash symbol" / "no wash", with Jump buttons (read-only)',
    ['Unicode No Wash Symbol Check', 'Spelled No Wash Symbol Check', 'NoWash Check'], runAuditNowash168),
  cmd('insert-fax-symbol', 'Insert Fax Symbol',
    'Insert \\Fax at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Fax Insert', 'Fax Symbol Insert', 'Fax Insert'], runInsertFaxsymbol168),
  cmd('cycle-fax-symbol-at-caret', 'Cycle Fax Symbol at Caret',
    'Cycle the fax symbol at the caret between \\Fax and \\Faxmachine (adds \\usepackage{amssymb} when needed)',
    ['Fax Faxmachine Cycle', 'Fax Symbol Cycle', 'Fax Cycle'], runCycleFaxsymbol168),
  cmd('audit-fax-symbol-notation', 'Audit Fax Symbol Notation',
    'Check math for pasted Unicode 📠, and spelled-out "fax symbol" / "fax machine symbol", with Jump buttons (read-only)',
    ['Unicode Fax Symbol Check', 'Spelled Fax Symbol Check', 'Fax Check'], runAuditFaxsymbol168),
  cmd('insert-deleatur-symbol', 'Insert Deleatur Symbol',
    'Insert \\Deleatur at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Deleatur Insert', 'Deleatur Symbol Insert', 'Deleatur Insert'], runInsertDeleatur168),
  cmd('cycle-deleatur-symbol-at-caret', 'Cycle Deleatur Symbol at Caret',
    'Cycle the deleatur symbol at the caret between \\Deleatur and \\Denarius (adds \\usepackage{amssymb} when needed)',
    ['Deleatur Denarius Cycle', 'Deleatur Symbol Cycle', 'Deleatur Cycle'], runCycleDeleatur168),
  cmd('audit-deleatur-symbol-notation', 'Audit Deleatur Symbol Notation',
    'Check math for pasted Unicode ð, and spelled-out "deleatur symbol" / "deleatur", with Jump buttons (read-only)',
    ['Unicode Deleatur Symbol Check', 'Spelled Deleatur Symbol Check', 'Deleatur Check'], runAuditDeleatur168),
]);

export const methods = {};
