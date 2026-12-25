// Power-user UI/UX wave 299 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. stmaryrd supset plus symbol notation ergonomics (src/ui/stmarysupsetplus299.js)
// 2. stmaryrd subset plus eq symbol notation ergonomics (src/ui/stmarysubsetpluseq299.js)
// 3. stmaryrd supset plus eq symbol notation ergonomics (src/ui/stmarysupsetpluseq299.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertstmarysupsetplus299Edits, cyclestmarysupsetplus299Edits, openstmarysupsetplus299Audit } from '../ui/stmarysupsetplus299.js';
import { insertstmarysubsetpluseq299Edits, cyclestmarysubsetpluseq299Edits, openstmarysubsetpluseq299Audit } from '../ui/stmarysubsetpluseq299.js';
import { insertStmarysupsetpluseq299Edits, cycleStmarysupsetpluseq299Edits, openStmarysupsetpluseq299Audit } from '../ui/stmarysupsetpluseq299.js';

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
















// ---- 1. Stmaryrd Supset Plus Symbol --------------------

function runInsertstmarysupsetplus299(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarysupsetplus299Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-supset-plus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\supsetplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarysupsetplus299(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarysupsetplus299Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd supset plus symbol such as \\supsetplus or \\subsetplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-supset-plus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Supset Plus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarysupsetplus299(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarysupsetplus299Audit(app, ctx.f);
}


// ---- 2. Stmaryrd Subset Plus Eq Symbol --------------------

function runInsertstmarysubsetpluseq299(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertstmarysubsetpluseq299Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-subset-plus-eq-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\subsetpluseq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclestmarysubsetpluseq299(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclestmarysubsetpluseq299Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd subset plus eq symbol such as \\subsetpluseq or \\supsetpluseq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-subset-plus-eq-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Subset Plus Eq Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditstmarysubsetpluseq299(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openstmarysubsetpluseq299Audit(app, ctx.f);
}


// ---- 3. Stmaryrd Supset Plus Eq Symbol --------------------

function runInsertStmarysupsetpluseq299(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStmarysupsetpluseq299Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stmaryrd-supset-plus-eq-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\supsetpluseq' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStmarysupsetpluseq299(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStmarysupsetpluseq299Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stmaryrd supset plus eq symbol such as \\supsetpluseq or \\subsetpluseq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stmaryrd-supset-plus-eq-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stmaryrd Supset Plus Eq Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStmarysupsetpluseq299(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStmarysupsetpluseq299Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stmaryrd-supset-plus-symbol', 'Insert Stmaryrd Supset Plus Symbol',
    'Insert \\supsetplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['supsetplus Insert', 'Stmaryrd Supset Plus Symbol Insert', 'supsetplus Insert'], runInsertstmarysupsetplus299),
  cmd('cycle-stmaryrd-supset-plus-symbol-at-caret', 'Cycle Stmaryrd Supset Plus Symbol at Caret',
    'Cycle the stmaryrd supset plus symbol at the caret between \\supsetplus and \\subsetplus (adds \\usepackage{amssymb} when needed)',
    ['supsetplus subsetplus Cycle', 'Stmaryrd Supset Plus Symbol Cycle', 'supsetplus Cycle'], runCyclestmarysupsetplus299),
  cmd('audit-stmaryrd-supset-plus-symbol-notation', 'Audit Stmaryrd Supset Plus Symbol Notation',
    'Check math for pasted Unicode ⫀, and spelled-out "stmaryrd supset plus symbol" / "stmaryrd supset plus", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Supset Plus Symbol Check', 'Spelled Stmaryrd Supset Plus Symbol Check', 'supsetplus Check'], runAuditstmarysupsetplus299),
  cmd('insert-stmaryrd-subset-plus-eq-symbol', 'Insert Stmaryrd Subset Plus Eq Symbol',
    'Insert \\subsetpluseq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['subsetpluseq Insert', 'Stmaryrd Subset Plus Eq Symbol Insert', 'subsetpluseq Insert'], runInsertstmarysubsetpluseq299),
  cmd('cycle-stmaryrd-subset-plus-eq-symbol-at-caret', 'Cycle Stmaryrd Subset Plus Eq Symbol at Caret',
    'Cycle the stmaryrd subset plus eq symbol at the caret between \\subsetpluseq and \\supsetpluseq (adds \\usepackage{amssymb} when needed)',
    ['subsetpluseq supsetpluseq Cycle', 'Stmaryrd Subset Plus Eq Symbol Cycle', 'subsetpluseq Cycle'], runCyclestmarysubsetpluseq299),
  cmd('audit-stmaryrd-subset-plus-eq-symbol-notation', 'Audit Stmaryrd Subset Plus Eq Symbol Notation',
    'Check math for pasted Unicode ⫅, and spelled-out "stmaryrd subset plus eq symbol" / "stmaryrd subset plus eq", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Subset Plus Eq Symbol Check', 'Spelled Stmaryrd Subset Plus Eq Symbol Check', 'subsetpluseq Check'], runAuditstmarysubsetpluseq299),
  cmd('insert-stmaryrd-supset-plus-eq-symbol', 'Insert Stmaryrd Supset Plus Eq Symbol',
    'Insert \\supsetpluseq at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['supsetpluseq Insert', 'Stmaryrd Supset Plus Eq Symbol Insert', 'supsetpluseq Insert'], runInsertStmarysupsetpluseq299),
  cmd('cycle-stmaryrd-supset-plus-eq-symbol-at-caret', 'Cycle Stmaryrd Supset Plus Eq Symbol at Caret',
    'Cycle the stmaryrd supset plus eq symbol at the caret between \\supsetpluseq and \\subsetpluseq (adds \\usepackage{amssymb} when needed)',
    ['supsetpluseq subsetpluseq Cycle', 'Stmaryrd Supset Plus Eq Symbol Cycle', 'supsetpluseq Cycle'], runCycleStmarysupsetpluseq299),
  cmd('audit-stmaryrd-supset-plus-eq-symbol-notation', 'Audit Stmaryrd Supset Plus Eq Symbol Notation',
    'Check math for pasted Unicode ⫆, and spelled-out "stmaryrd supset plus eq symbol" / "stmaryrd supset plus eq", with Jump buttons (read-only)',
    ['Unicode Stmaryrd Supset Plus Eq Symbol Check', 'Spelled Stmaryrd Supset Plus Eq Symbol Check', 'supsetpluseq Check'], runAuditStmarysupsetpluseq299),
]);

export const methods = {};
