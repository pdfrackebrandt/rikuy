// Power-user UI/UX wave 185 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. apl input symbol notation ergonomics (src/ui/aplinput185.js)
// 2. apl up arrow box symbol notation ergonomics (src/ui/apluparrowbox185.js)
// 3. apl left arrow box symbol notation ergonomics (src/ui/aplleftarrowbox185.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertAplinput185Edits, cycleAplinput185Edits, openAplinput185Audit } from '../ui/aplinput185.js';
import { insertApluparrowbox185Edits, cycleApluparrowbox185Edits, openApluparrowbox185Audit } from '../ui/apluparrowbox185.js';
import { insertAplleftarrowbox185Edits, cycleAplleftarrowbox185Edits, openAplleftarrowbox185Audit } from '../ui/aplleftarrowbox185.js';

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
















// ---- 1. APL Input Symbol --------------------

function runInsertAplinput185(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAplinput185Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apl-input-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLinput' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAplinput185(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAplinput185Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a apl input symbol such as \\APLinput or \\APLcomment.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apl-input-symbol-at-caret', res.pos)) return false;
  toast(app, 'APL Input Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAplinput185(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAplinput185Audit(app, ctx.f);
}


// ---- 2. APL Up Arrow Box Symbol --------------------

function runInsertApluparrowbox185(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertApluparrowbox185Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apl-up-arrow-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLuparrowbox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleApluparrowbox185(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleApluparrowbox185Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a apl up arrow box symbol such as \\APLuparrowbox or \\APLdownarrowbox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apl-up-arrow-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'APL Up Arrow Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditApluparrowbox185(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openApluparrowbox185Audit(app, ctx.f);
}


// ---- 3. APL Left Arrow Box Symbol --------------------

function runInsertAplleftarrowbox185(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAplleftarrowbox185Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apl-left-arrow-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\APLleftarrowbox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAplleftarrowbox185(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAplleftarrowbox185Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an apl left arrow box symbol such as \\APLleftarrowbox or \\APLrightarrowbox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apl-left-arrow-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'APL Left Arrow Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAplleftarrowbox185(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAplleftarrowbox185Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-apl-input-symbol', 'Insert APL Input Symbol',
    'Insert \\APLinput at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLinput Insert', 'APL Input Symbol Insert', 'APLinput Insert'], runInsertAplinput185),
  cmd('cycle-apl-input-symbol-at-caret', 'Cycle APL Input Symbol at Caret',
    'Cycle the apl input symbol at the caret between \\APLinput and \\APLcomment (adds \\usepackage{amssymb} when needed)',
    ['APLinput APLcomment Cycle', 'APL Input Symbol Cycle', 'APLinput Cycle'], runCycleAplinput185),
  cmd('audit-apl-input-symbol-notation', 'Audit APL Input Symbol Notation',
    'Check math for pasted Unicode ⍞, and spelled-out "apl input symbol" / "apl input", with Jump buttons (read-only)',
    ['Unicode APL Input Symbol Check', 'Spelled APL Input Symbol Check', 'APLinput Check'], runAuditAplinput185),
  cmd('insert-apl-up-arrow-box-symbol', 'Insert APL Up Arrow Box Symbol',
    'Insert \\APLuparrowbox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLuparrowbox Insert', 'APL Up Arrow Box Symbol Insert', 'APLuparrowbox Insert'], runInsertApluparrowbox185),
  cmd('cycle-apl-up-arrow-box-symbol-at-caret', 'Cycle APL Up Arrow Box Symbol at Caret',
    'Cycle the apl up arrow box symbol at the caret between \\APLuparrowbox and \\APLdownarrowbox (adds \\usepackage{amssymb} when needed)',
    ['APLuparrowbox APLdownarrowbox Cycle', 'APL Up Arrow Box Symbol Cycle', 'APLuparrowbox Cycle'], runCycleApluparrowbox185),
  cmd('audit-apl-up-arrow-box-symbol-notation', 'Audit APL Up Arrow Box Symbol Notation',
    'Check math for pasted Unicode ⍐, and spelled-out "apl up arrow box symbol" / "apl up arrow box", with Jump buttons (read-only)',
    ['Unicode APL Up Arrow Box Symbol Check', 'Spelled APL Up Arrow Box Symbol Check', 'APLuparrowbox Check'], runAuditApluparrowbox185),
  cmd('insert-apl-left-arrow-box-symbol', 'Insert APL Left Arrow Box Symbol',
    'Insert \\APLleftarrowbox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['APLleftarrowbox Insert', 'APL Left Arrow Box Symbol Insert', 'APLleftarrowbox Insert'], runInsertAplleftarrowbox185),
  cmd('cycle-apl-left-arrow-box-symbol-at-caret', 'Cycle APL Left Arrow Box Symbol at Caret',
    'Cycle the apl left arrow box symbol at the caret between \\APLleftarrowbox and \\APLrightarrowbox (adds \\usepackage{amssymb} when needed)',
    ['APLleftarrowbox APLrightarrowbox Cycle', 'APL Left Arrow Box Symbol Cycle', 'APLleftarrowbox Cycle'], runCycleAplleftarrowbox185),
  cmd('audit-apl-left-arrow-box-symbol-notation', 'Audit APL Left Arrow Box Symbol Notation',
    'Check math for pasted Unicode ⍇, and spelled-out "apl left arrow box symbol" / "apl left arrow box", with Jump buttons (read-only)',
    ['Unicode APL Left Arrow Box Symbol Check', 'Spelled APL Left Arrow Box Symbol Check', 'APLleftarrowbox Check'], runAuditAplleftarrowbox185),
]);

export const methods = {};
