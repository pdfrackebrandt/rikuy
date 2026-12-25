// Power-user UI/UX wave 186 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. apl down arrow box symbol notation ergonomics (src/ui/apldownarrowbox186.js)
// 2. apl right arrow box symbol notation ergonomics (src/ui/aplrightarrowbox186.js)
// 3. var hex star symbol notation ergonomics (src/ui/varhexstar186.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertApldownarrowbox186Edits, cycleApldownarrowbox186Edits, openApldownarrowbox186Audit } from '../ui/apldownarrowbox186.js';
import { insertAplrightarrowbox186Edits, cycleAplrightarrowbox186Edits, openAplrightarrowbox186Audit } from '../ui/aplrightarrowbox186.js';
import { insertVarhexstar186Edits, cycleVarhexstar186Edits, openVarhexstar186Audit } from '../ui/varhexstar186.js';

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
















// ---- 1. APL Down Arrow Box Symbol --------------------

function runInsertApldownarrowbox186(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertApldownarrowbox186Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apl-down-arrow-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLdownarrowbox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleApldownarrowbox186(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleApldownarrowbox186Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a apl down arrow box symbol such as \\APLdownarrowbox or \\APLuparrowbox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apl-down-arrow-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'APL Down Arrow Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditApldownarrowbox186(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openApldownarrowbox186Audit(app, ctx.f);
}


// ---- 2. APL Right Arrow Box Symbol --------------------

function runInsertAplrightarrowbox186(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAplrightarrowbox186Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apl-right-arrow-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLrightarrowbox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAplrightarrowbox186(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAplrightarrowbox186Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a apl right arrow box symbol such as \\APLrightarrowbox or \\APLleftarrowbox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apl-right-arrow-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'APL Right Arrow Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAplrightarrowbox186(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAplrightarrowbox186Audit(app, ctx.f);
}


// ---- 3. Var Hex Star Symbol --------------------

function runInsertVarhexstar186(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVarhexstar186Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-var-hex-star-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varhexstar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVarhexstar186(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVarhexstar186Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an var hex star symbol such as \\varhexstar or \\hexstar.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-var-hex-star-symbol-at-caret', res.pos)) return false;
  toast(app, 'Var Hex Star Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVarhexstar186(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVarhexstar186Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-apl-down-arrow-box-symbol', 'Insert APL Down Arrow Box Symbol',
    'Insert \\APLdownarrowbox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLdownarrowbox Insert', 'APL Down Arrow Box Symbol Insert', 'APLdownarrowbox Insert'], runInsertApldownarrowbox186),
  cmd('cycle-apl-down-arrow-box-symbol-at-caret', 'Cycle APL Down Arrow Box Symbol at Caret',
    'Cycle the apl down arrow box symbol at the caret between \\APLdownarrowbox and \\APLuparrowbox (adds \\usepackage{amssymb} when needed)',
    ['APLdownarrowbox APLuparrowbox Cycle', 'APL Down Arrow Box Symbol Cycle', 'APLdownarrowbox Cycle'], runCycleApldownarrowbox186),
  cmd('audit-apl-down-arrow-box-symbol-notation', 'Audit APL Down Arrow Box Symbol Notation',
    'Check math for pasted Unicode ⍗, and spelled-out "apl down arrow box symbol" / "apl down arrow box", with Jump buttons (read-only)',
    ['Unicode APL Down Arrow Box Symbol Check', 'Spelled APL Down Arrow Box Symbol Check', 'APLdownarrowbox Check'], runAuditApldownarrowbox186),
  cmd('insert-apl-right-arrow-box-symbol', 'Insert APL Right Arrow Box Symbol',
    'Insert \\APLrightarrowbox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLrightarrowbox Insert', 'APL Right Arrow Box Symbol Insert', 'APLrightarrowbox Insert'], runInsertAplrightarrowbox186),
  cmd('cycle-apl-right-arrow-box-symbol-at-caret', 'Cycle APL Right Arrow Box Symbol at Caret',
    'Cycle the apl right arrow box symbol at the caret between \\APLrightarrowbox and \\APLleftarrowbox (adds \\usepackage{amssymb} when needed)',
    ['APLrightarrowbox APLleftarrowbox Cycle', 'APL Right Arrow Box Symbol Cycle', 'APLrightarrowbox Cycle'], runCycleAplrightarrowbox186),
  cmd('audit-apl-right-arrow-box-symbol-notation', 'Audit APL Right Arrow Box Symbol Notation',
    'Check math for pasted Unicode ⍈, and spelled-out "apl right arrow box symbol" / "apl right arrow box", with Jump buttons (read-only)',
    ['Unicode APL Right Arrow Box Symbol Check', 'Spelled APL Right Arrow Box Symbol Check', 'APLrightarrowbox Check'], runAuditAplrightarrowbox186),
  cmd('insert-var-hex-star-symbol', 'Insert Var Hex Star Symbol',
    'Insert \\varhexstar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varhexstar Insert', 'Var Hex Star Symbol Insert', 'varhexstar Insert'], runInsertVarhexstar186),
  cmd('cycle-var-hex-star-symbol-at-caret', 'Cycle Var Hex Star Symbol at Caret',
    'Cycle the var hex star symbol at the caret between \\varhexstar and \\hexstar (adds \\usepackage{amssymb} when needed)',
    ['varhexstar hexstar Cycle', 'Var Hex Star Symbol Cycle', 'varhexstar Cycle'], runCycleVarhexstar186),
  cmd('audit-var-hex-star-symbol-notation', 'Audit Var Hex Star Symbol Notation',
    'Check math for pasted Unicode ✡, and spelled-out "var hex star symbol" / "var hex star", with Jump buttons (read-only)',
    ['Unicode Var Hex Star Symbol Check', 'Spelled Var Hex Star Symbol Check', 'varhexstar Check'], runAuditVarhexstar186),
]);

export const methods = {};
