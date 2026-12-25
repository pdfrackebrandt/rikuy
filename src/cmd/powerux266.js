// Power-user UI/UX wave 266 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym nine symbol notation ergonomics (src/ui/mvnine266.js)
// 2. marvosym at symbol notation ergonomics (src/ui/mvat266.js)
// 3. marvosym comma symbol notation ergonomics (src/ui/mvcomma266.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvnine266Edits, cycleMvnine266Edits, openMvnine266Audit } from '../ui/mvnine266.js';
import { insertMvat266Edits, cycleMvat266Edits, openMvat266Audit } from '../ui/mvat266.js';
import { insertMvcomma266Edits, cycleMvcomma266Edits, openMvcomma266Audit } from '../ui/mvcomma266.js';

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
















// ---- 1. Marvosym Nine Symbol --------------------

function runInsertMvnine266(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvnine266Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-nine-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVNine' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvnine266(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvnine266Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym nine symbol such as \\MVNine or \\MVZero.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-nine-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Nine Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvnine266(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvnine266Audit(app, ctx.f);
}


// ---- 2. Marvosym At Symbol --------------------

function runInsertMvat266(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvat266Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-at-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVAt' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvat266(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvat266Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym at symbol such as \\MVAt or \\MVComma.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-at-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym At Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvat266(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvat266Audit(app, ctx.f);
}


// ---- 3. Marvosym Comma Symbol --------------------

function runInsertMvcomma266(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvcomma266Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-comma-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVComma' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvcomma266(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvcomma266Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym comma symbol such as \\MVComma or \\MVPeriod.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-comma-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Comma Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvcomma266(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvcomma266Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-nine-symbol', 'Insert Marvosym Nine Symbol',
    'Insert \\MVNine at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVNine Insert', 'Marvosym Nine Symbol Insert', 'MVNine Insert'], runInsertMvnine266),
  cmd('cycle-marvosym-nine-symbol-at-caret', 'Cycle Marvosym Nine Symbol at Caret',
    'Cycle the marvosym nine symbol at the caret between \\MVNine and \\MVZero (adds \\usepackage{amssymb} when needed)',
    ['MVNine MVZero Cycle', 'Marvosym Nine Symbol Cycle', 'MVNine Cycle'], runCycleMvnine266),
  cmd('audit-marvosym-nine-symbol-notation', 'Audit Marvosym Nine Symbol Notation',
    'Check math for pasted Unicode 9, and spelled-out "marvosym nine symbol" / "marvosym nine", with Jump buttons (read-only)',
    ['Unicode Marvosym Nine Symbol Check', 'Spelled Marvosym Nine Symbol Check', 'MVNine Check'], runAuditMvnine266),
  cmd('insert-marvosym-at-symbol', 'Insert Marvosym At Symbol',
    'Insert \\MVAt at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVAt Insert', 'Marvosym At Symbol Insert', 'MVAt Insert'], runInsertMvat266),
  cmd('cycle-marvosym-at-symbol-at-caret', 'Cycle Marvosym At Symbol at Caret',
    'Cycle the marvosym at symbol at the caret between \\MVAt and \\MVComma (adds \\usepackage{amssymb} when needed)',
    ['MVAt MVComma Cycle', 'Marvosym At Symbol Cycle', 'MVAt Cycle'], runCycleMvat266),
  cmd('audit-marvosym-at-symbol-notation', 'Audit Marvosym At Symbol Notation',
    'Check math for pasted Unicode @, and spelled-out "marvosym at symbol" / "marvosym at", with Jump buttons (read-only)',
    ['Unicode Marvosym At Symbol Check', 'Spelled Marvosym At Symbol Check', 'MVAt Check'], runAuditMvat266),
  cmd('insert-marvosym-comma-symbol', 'Insert Marvosym Comma Symbol',
    'Insert \\MVComma at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVComma Insert', 'Marvosym Comma Symbol Insert', 'MVComma Insert'], runInsertMvcomma266),
  cmd('cycle-marvosym-comma-symbol-at-caret', 'Cycle Marvosym Comma Symbol at Caret',
    'Cycle the marvosym comma symbol at the caret between \\MVComma and \\MVPeriod (adds \\usepackage{amssymb} when needed)',
    ['MVComma MVPeriod Cycle', 'Marvosym Comma Symbol Cycle', 'MVComma Cycle'], runCycleMvcomma266),
  cmd('audit-marvosym-comma-symbol-notation', 'Audit Marvosym Comma Symbol Notation',
    'Check math for pasted Unicode ,, and spelled-out "marvosym comma symbol" / "marvosym comma", with Jump buttons (read-only)',
    ['Unicode Marvosym Comma Symbol Check', 'Spelled Marvosym Comma Symbol Check', 'MVComma Check'], runAuditMvcomma266),
]);

export const methods = {};
