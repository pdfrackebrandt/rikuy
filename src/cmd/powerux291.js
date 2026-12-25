// Power-user UI/UX wave 291 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd bindnasrepma symbol notation ergonomics (src/ui/stmarybindnasrepma291.js)
// 2. stmaryrd oblong symbol notation ergonomics (src/ui/stmaryoblong291.js)
// 3. stmaryrd sslash symbol notation ergonomics (src/ui/stmarysslash291.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmarybindnasrepma291Edits, cyclestmarybindnasrepma291Edits, openstmarybindnasrepma291Audit } from '../ui/stmarybindnasrepma291.js';
import { insertstmaryoblong291Edits, cyclestmaryoblong291Edits, openstmaryoblong291Audit } from '../ui/stmaryoblong291.js';
import { insertStmarysslash291Edits, cycleStmarysslash291Edits, openStmarysslash291Audit } from '../ui/stmarysslash291.js';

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
















// ---- 1. Stmaryrd Bindnasrepma Symbol --------------------

function runInsertstmarybindnasrepma291(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarybindnasrepma291Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-bindnasrepma-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bindnasrepma' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarybindnasrepma291(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarybindnasrepma291Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd bindnasrepma symbol such as \\bindnasrepma or \\binampersand.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-bindnasrepma-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Bindnasrepma Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarybindnasrepma291(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarybindnasrepma291Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Oblong Symbol --------------------

function runInsertstmaryoblong291(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmaryoblong291Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-oblong-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\oblong' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmaryoblong291(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmaryoblong291Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd oblong symbol such as \\oblong or \\talloblong.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-oblong-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Oblong Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmaryoblong291(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmaryoblong291Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Sslash Symbol --------------------

function runInsertStmarysslash291(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmarysslash291Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-sslash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\sslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmarysslash291(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmarysslash291Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd sslash symbol such as \\sslash or \\bbslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-sslash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Sslash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmarysslash291(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmarysslash291Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-bindnasrepma-symbol', 'Insert Stmaryrd Bindnasrepma Symbol',
    'Insert \\bindnasrepma at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bindnasrepma Insert', 'Stmaryrd Bindnasrepma Symbol Insert', 'bindnasrepma Insert'], runInsertstmarybindnasrepma291),
  cmd('cycle-stmaryrd-bindnasrepma-symbol-at-caret', 'Cycle Stmaryrd Bindnasrepma Symbol at Caret',
    'Cycle the stmaryrd bindnasrepma symbol at the caret between \\bindnasrepma and \\binampersand (adds \\usepackage{amssymb} when needed)',
    ['bindnasrepma binampersand Cycle', 'Stmaryrd Bindnasrepma Symbol Cycle', 'bindnasrepma Cycle'], runCyclestmarybindnasrepma291),
  cmd('audit-stmaryrd-bindnasrepma-symbol-notation', 'Audit Stmaryrd Bindnasrepma Symbol Notation',
    'Check math for pasted Unicode ⅋, and spelled-out "stmaryrd bindnasrepma symbol" / "stmaryrd bindnasrepma", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Bindnasrepma Symbol Check', 'Spelled Stmaryrd Bindnasrepma Symbol Check', 'bindnasrepma Check'], runAuditstmarybindnasrepma291),
  cmd('insert-stmaryrd-oblong-symbol', 'Insert Stmaryrd Oblong Symbol',
    'Insert \\oblong at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['oblong Insert', 'Stmaryrd Oblong Symbol Insert', 'oblong Insert'], runInsertstmaryoblong291),
  cmd('cycle-stmaryrd-oblong-symbol-at-caret', 'Cycle Stmaryrd Oblong Symbol at Caret',
    'Cycle the stmaryrd oblong symbol at the caret between \\oblong and \\talloblong (adds \\usepackage{amssymb} when needed)',
    ['oblong talloblong Cycle', 'Stmaryrd Oblong Symbol Cycle', 'oblong Cycle'], runCyclestmaryoblong291),
  cmd('audit-stmaryrd-oblong-symbol-notation', 'Audit Stmaryrd Oblong Symbol Notation',
    'Check math for pasted Unicode ▭, and spelled-out "stmaryrd oblong symbol" / "stmaryrd oblong", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Oblong Symbol Check', 'Spelled Stmaryrd Oblong Symbol Check', 'oblong Check'], runAuditstmaryoblong291),
  cmd('insert-stmaryrd-sslash-symbol', 'Insert Stmaryrd Sslash Symbol',
    'Insert \\sslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['sslash Insert', 'Stmaryrd Sslash Symbol Insert', 'sslash Insert'], runInsertStmarysslash291),
  cmd('cycle-stmaryrd-sslash-symbol-at-caret', 'Cycle Stmaryrd Sslash Symbol at Caret',
    'Cycle the stmaryrd sslash symbol at the caret between \\sslash and \\bbslash (adds \\usepackage{amssymb} when needed)',
    ['sslash bbslash Cycle', 'Stmaryrd Sslash Symbol Cycle', 'sslash Cycle'], runCycleStmarysslash291),
  cmd('audit-stmaryrd-sslash-symbol-notation', 'Audit Stmaryrd Sslash Symbol Notation',
    'Check math for pasted Unicode ⫽, and spelled-out "stmaryrd sslash symbol" / "stmaryrd sslash", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Sslash Symbol Check', 'Spelled Stmaryrd Sslash Symbol Check', 'sslash Check'], runAuditStmarysslash291),
]);

export const methods = {};
